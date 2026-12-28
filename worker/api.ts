import { normalizeChecklistItem, normalizeKind } from "../src/checklist";
import { normalizeMemoText } from "../src/heading";
import { applySubsetOrder } from "../src/order";
import type { ChecklistItem, MemoKind } from "../src/types";
import type { Env } from "./env";
import { HttpError, json, newId, nowIso, readJson, toInt } from "./http";
import {
  mapMemo,
  mapTab,
  normalizeColor,
  parseChecklist,
  type MemoRow,
  type TabRow,
} from "./mapper";
import { SCHEMA_SQL } from "./schema";
import { bootstrapStore } from "./seed";

interface TabPatch {
  name?: string;
}

interface MemoInput {
  tabId?: string | null;
  title?: string;
  body?: string;
  color?: string;
  kind?: string;
  pinned?: boolean;
  archived?: boolean;
  trashed?: boolean;
  checklist?: ChecklistItem[];
}

interface OrderBody {
  ids?: string[];
}

function requireName(value: unknown, label: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw new HttpError(`${label}を入力してください`, 400);
  }
  return value.trim();
}

function sanitizeChecklist(value: unknown): ChecklistItem[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new HttpError("チェックリストの形式が不正です", 400);
  }
  return value.map((item) => {
    if (typeof item !== "object" || item === null) {
      throw new HttpError("チェックリストの形式が不正です", 400);
    }
    return normalizeChecklistItem(item as Partial<ChecklistItem>, newId());
  });
}

function sanitizeKind(value: unknown, checklist: ChecklistItem[]): MemoKind {
  if (value === undefined) {
    return checklist.some((item) => item.text.trim() !== "") ? "checklist" : "note";
  }
  return normalizeKind(value);
}

async function snapshot(env: Env) {
  const [tabs, memos] = await Promise.all([
    env.DB.prepare("SELECT * FROM tabs ORDER BY sort_order ASC, created_at ASC").all<TabRow>(),
    env.DB.prepare(
      "SELECT * FROM memos ORDER BY pinned DESC, sort_order ASC, updated_at DESC",
    ).all<MemoRow>(),
  ]);
  return {
    tabs: (tabs.results ?? []).map(mapTab),
    memos: (memos.results ?? []).map(mapMemo),
  };
}

async function nextTabSort(env: Env): Promise<number> {
  const row = await env.DB.prepare(
    "SELECT COALESCE(MAX(sort_order), -1) AS max_sort FROM tabs",
  ).first<{ max_sort: number }>();
  return (row?.max_sort ?? -1) + 1;
}

async function resolveTabId(env: Env, tabId: string | null | undefined): Promise<string | null> {
  if (tabId) {
    await getTab(env, tabId);
    return tabId;
  }
  return null;
}

async function getMemo(env: Env, id: string): Promise<MemoRow> {
  const row = await env.DB.prepare("SELECT * FROM memos WHERE id = ?").bind(id).first<MemoRow>();
  if (!row) {
    throw new HttpError("メモが見つかりません", 404);
  }
  return row;
}

async function getTab(env: Env, id: string): Promise<TabRow> {
  const row = await env.DB.prepare("SELECT * FROM tabs WHERE id = ?").bind(id).first<TabRow>();
  if (!row) {
    throw new HttpError("タブが見つかりません", 404);
  }
  return row;
}

export async function handleApi(request: Request, env: Env): Promise<Response> {
  await env.DB.exec(SCHEMA_SQL);
  await bootstrapStore(env);
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = request.method.toUpperCase();

  if (method === "GET" && path === "/api/snapshot") {
    return json(await snapshot(env));
  }

  if (method === "GET" && path === "/api/search") {
    const query = (url.searchParams.get("q") ?? "").trim().toLowerCase();
    const data = await snapshot(env);
    if (!query) {
      return json(data);
    }
    const memos = data.memos.filter((memo) => {
      if (memo.trashed) {
        return false;
      }
      const haystack = [memo.title, memo.body, ...memo.checklist.map((item) => item.text)]
        .join("\n")
        .toLowerCase();
      return haystack.includes(query);
    });
    return json({ ...data, memos });
  }

  if (method === "POST" && path === "/api/tabs") {
    const body = await readJson<{ name?: string }>(request);
    const name = requireName(body.name, "タブ名");
    const stamp = nowIso();
    await env.DB.prepare(
      "INSERT INTO tabs (id, group_id, name, sort_order, created_at, updated_at) VALUES (?, NULL, ?, ?, ?, ?)",
    )
      .bind(newId(), name, await nextTabSort(env), stamp, stamp)
      .run();
    return json(await snapshot(env), 201);
  }

  if (method === "PUT" && path === "/api/tabs/order") {
    const body = await readJson<OrderBody>(request);
    const ids = body.ids ?? [];
    const stamp = nowIso();
    await env.DB.batch(
      ids.map((id, index) =>
        env.DB.prepare("UPDATE tabs SET sort_order = ?, updated_at = ? WHERE id = ?").bind(
          index,
          stamp,
          id,
        ),
      ),
    );
    return json(await snapshot(env));
  }

  const tabMatch = path.match(/^\/api\/tabs\/([^/]+)$/);
  if (tabMatch) {
    const id = decodeURIComponent(tabMatch[1] ?? "");
    const current = await getTab(env, id);
    if (method === "PATCH") {
      const body = await readJson<TabPatch>(request);
      const name = body.name === undefined ? current.name : requireName(body.name, "タブ名");
      await env.DB.prepare("UPDATE tabs SET name = ?, updated_at = ? WHERE id = ?")
        .bind(name, nowIso(), id)
        .run();
      return json(await snapshot(env));
    }
    if (method === "DELETE") {
      const stamp = nowIso();
      await env.DB.prepare(
        "UPDATE memos SET tab_id = NULL, trashed = 1, archived = 0, updated_at = ? WHERE tab_id = ?",
      )
        .bind(stamp, id)
        .run();
      await env.DB.prepare("DELETE FROM tabs WHERE id = ?").bind(id).run();
      return json(await snapshot(env));
    }
  }

  if (method === "POST" && path === "/api/memos") {
    const body = await readJson<MemoInput>(request);
    const tabId = await resolveTabId(env, body.tabId);
    const stamp = nowIso();
    const pinned = Boolean(body.pinned);
    const checklist = sanitizeChecklist(body.checklist);
    const kind = sanitizeKind(body.kind, checklist);
    const text = normalizeMemoText(body.title?.trim() ?? "", body.body ?? "", kind);
    await env.DB.prepare(
      "UPDATE memos SET sort_order = sort_order + 1 WHERE pinned = ? AND trashed = 0",
    )
      .bind(toInt(pinned))
      .run();
    await env.DB.prepare(
      `INSERT INTO memos (id, tab_id, title, body, color, kind, pinned, archived, trashed, checklist, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0, ?, ?)`,
    )
      .bind(
        newId(),
        tabId,
        text.title,
        text.body,
        normalizeColor(body.color),
        kind,
        toInt(pinned),
        JSON.stringify(checklist),
        stamp,
        stamp,
      )
      .run();
    return json(await snapshot(env), 201);
  }

  if (method === "PUT" && path === "/api/memos/order") {
    const body = await readJson<OrderBody>(request);
    const ids = body.ids ?? [];
    if (ids.length === 0) {
      return json(await snapshot(env));
    }
    const first = await env.DB.prepare("SELECT pinned FROM memos WHERE id = ?")
      .bind(ids[0])
      .first<{ pinned: number }>();
    if (!first) {
      throw new HttpError("メモが見つかりません", 404);
    }
    const rows = await env.DB.prepare(
      "SELECT id FROM memos WHERE pinned = ? ORDER BY sort_order ASC, updated_at DESC",
    )
      .bind(first.pinned)
      .all<{ id: string }>();
    const next = applySubsetOrder(
      (rows.results ?? []).map((row) => row.id),
      ids,
    );
    const stamp = nowIso();
    await env.DB.batch(
      next.map((id, index) =>
        env.DB.prepare("UPDATE memos SET sort_order = ?, updated_at = ? WHERE id = ?").bind(
          index,
          stamp,
          id,
        ),
      ),
    );
    return json(await snapshot(env));
  }

  const memoDuplicate = path.match(/^\/api\/memos\/([^/]+)\/duplicate$/);
  if (memoDuplicate && method === "POST") {
    const id = decodeURIComponent(memoDuplicate[1] ?? "");
    const current = await getMemo(env, id);
    const stamp = nowIso();
    const checklist = parseChecklist(current.checklist).map((item) => ({ ...item, id: newId() }));
    await env.DB.batch([
      env.DB.prepare(
        "UPDATE memos SET sort_order = sort_order + 1 WHERE pinned = ? AND sort_order > ?",
      ).bind(current.pinned, current.sort_order),
      env.DB.prepare(
        `INSERT INTO memos (id, tab_id, title, body, color, kind, pinned, archived, trashed, checklist, sort_order, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      ).bind(
        newId(),
        current.tab_id,
        current.title,
        current.body,
        current.color,
        current.kind ?? "note",
        current.pinned,
        current.archived,
        current.trashed,
        JSON.stringify(checklist),
        current.sort_order + 1,
        stamp,
        stamp,
      ),
    ]);
    return json(await snapshot(env), 201);
  }

  const memoAction = path.match(/^\/api\/memos\/([^/]+)\/(archive|unarchive|trash|restore)$/);
  if (memoAction && method === "POST") {
    const id = decodeURIComponent(memoAction[1] ?? "");
    const action = memoAction[2];
    await getMemo(env, id);
    const stamp = nowIso();
    if (action === "archive") {
      await env.DB.prepare(
        "UPDATE memos SET archived = 1, trashed = 0, pinned = 0, updated_at = ? WHERE id = ?",
      )
        .bind(stamp, id)
        .run();
    } else if (action === "unarchive") {
      await env.DB.prepare("UPDATE memos SET archived = 0, updated_at = ? WHERE id = ?")
        .bind(stamp, id)
        .run();
    } else if (action === "trash") {
      await env.DB.prepare(
        "UPDATE memos SET trashed = 1, archived = 0, pinned = 0, updated_at = ? WHERE id = ?",
      )
        .bind(stamp, id)
        .run();
    } else {
      await env.DB.prepare("UPDATE memos SET trashed = 0, updated_at = ? WHERE id = ?")
        .bind(stamp, id)
        .run();
    }
    return json(await snapshot(env));
  }

  const memoMatch = path.match(/^\/api\/memos\/([^/]+)$/);
  if (memoMatch) {
    const id = decodeURIComponent(memoMatch[1] ?? "");
    const current = mapMemo(await getMemo(env, id));
    if (method === "PATCH") {
      const body = await readJson<MemoInput>(request);
      const tabId = await resolveTabId(env, body.tabId === undefined ? current.tabId : body.tabId);
      const checklist =
        body.checklist === undefined ? current.checklist : sanitizeChecklist(body.checklist);
      const kind = body.kind === undefined ? current.kind : sanitizeKind(body.kind, checklist);
      const text = normalizeMemoText(
        body.title === undefined ? current.title : body.title,
        body.body === undefined ? current.body : body.body,
        kind,
      );
      await env.DB.prepare(
        `UPDATE memos SET tab_id = ?, title = ?, body = ?, color = ?, kind = ?, pinned = ?, archived = ?, trashed = ?, checklist = ?, updated_at = ?
         WHERE id = ?`,
      )
        .bind(
          tabId,
          text.title,
          text.body,
          body.color === undefined ? current.color : normalizeColor(body.color),
          kind,
          toInt(body.pinned === undefined ? current.pinned : Boolean(body.pinned)),
          toInt(body.archived === undefined ? current.archived : Boolean(body.archived)),
          toInt(body.trashed === undefined ? current.trashed : Boolean(body.trashed)),
          JSON.stringify(checklist),
          nowIso(),
          id,
        )
        .run();
      return json(await snapshot(env));
    }
    if (method === "DELETE") {
      await env.DB.prepare("DELETE FROM memos WHERE id = ?").bind(id).run();
      return json(await snapshot(env));
    }
  }

  throw new HttpError("エンドポイントが見つかりません", 404);
}
