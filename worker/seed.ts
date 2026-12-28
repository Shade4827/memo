import { inferKind, parseChecklist } from "../src/checklist";
import { normalizeMemoText } from "../src/heading";
import { flattenTabOrder } from "../src/tabs";
import type { Env } from "./env";
import { nowIso } from "./http";
import { SAMPLE_GROUP_IDS, SAMPLE_MEMO_IDS, SAMPLE_TAB_IDS } from "./schema";

const DEFAULT_TAB_ID = "tab-default";
const DEFAULT_TAB_NAME = "ノート";

async function hasSortOrder(env: Env): Promise<boolean> {
  const info = await env.DB.prepare("PRAGMA table_info(memos)").all<{ name: string }>();
  return (info.results ?? []).some((column) => column.name === "sort_order");
}

export async function ensureSortOrder(env: Env): Promise<void> {
  if (await hasSortOrder(env)) {
    return;
  }
  await env.DB.prepare("ALTER TABLE memos ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0").run();
  await env.DB.prepare(
    "CREATE INDEX IF NOT EXISTS idx_memos_sort ON memos(pinned, sort_order)",
  ).run();
}

async function hasKind(env: Env): Promise<boolean> {
  const info = await env.DB.prepare("PRAGMA table_info(memos)").all<{ name: string }>();
  return (info.results ?? []).some((column) => column.name === "kind");
}

export async function ensureKind(env: Env): Promise<void> {
  if (await hasKind(env)) {
    return;
  }
  await env.DB.prepare("ALTER TABLE memos ADD COLUMN kind TEXT NOT NULL DEFAULT 'note'").run();
  await env.DB.prepare(
    "UPDATE memos SET kind = 'checklist' WHERE checklist IS NOT NULL AND checklist != '[]' AND checklist != ''",
  ).run();
}

export async function clearSampleData(env: Env): Promise<void> {
  const memoPlaceholders = SAMPLE_MEMO_IDS.map(() => "?").join(", ");
  const tabPlaceholders = SAMPLE_TAB_IDS.map(() => "?").join(", ");
  const groupPlaceholders = SAMPLE_GROUP_IDS.map(() => "?").join(", ");

  await env.DB.prepare(`DELETE FROM memos WHERE id IN (${memoPlaceholders})`)
    .bind(...SAMPLE_MEMO_IDS)
    .run();
  await env.DB.prepare(
    `DELETE FROM tabs WHERE id IN (${tabPlaceholders}) AND NOT EXISTS (SELECT 1 FROM memos WHERE memos.tab_id = tabs.id)`,
  )
    .bind(...SAMPLE_TAB_IDS)
    .run();
  await env.DB.prepare(
    `DELETE FROM groups WHERE id IN (${groupPlaceholders}) AND NOT EXISTS (SELECT 1 FROM tabs WHERE tabs.group_id = groups.id)`,
  )
    .bind(...SAMPLE_GROUP_IDS)
    .run();
}

export async function renameDefaultTab(env: Env): Promise<void> {
  await env.DB.prepare("UPDATE tabs SET name = ?, updated_at = ? WHERE id = ? AND name = ?")
    .bind(DEFAULT_TAB_NAME, nowIso(), DEFAULT_TAB_ID, "メモ")
    .run();
}

export async function migrateHeadings(env: Env): Promise<void> {
  const rows = await env.DB.prepare("SELECT id, title, body, kind, checklist FROM memos").all<{
    id: string;
    title: string;
    body: string;
    kind: string | null;
    checklist: string;
  }>();
  const stamp = nowIso();
  for (const row of rows.results ?? []) {
    const kind = inferKind(row.kind, parseChecklist(row.checklist));
    const next = normalizeMemoText(row.title, row.body, kind);
    if (next.title === row.title && next.body === row.body) {
      continue;
    }
    await env.DB.prepare("UPDATE memos SET title = ?, body = ?, updated_at = ? WHERE id = ?")
      .bind(next.title, next.body, stamp, row.id)
      .run();
  }
}

async function hasGroupsTable(env: Env): Promise<boolean> {
  const row = await env.DB.prepare(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'groups'",
  ).first<{ name: string }>();
  return Boolean(row?.name);
}

async function hasTabGroupId(env: Env): Promise<boolean> {
  const info = await env.DB.prepare("PRAGMA table_info(tabs)").all<{ name: string }>();
  return (info.results ?? []).some((column) => column.name === "group_id");
}

export async function flattenTabs(env: Env): Promise<void> {
  if (await hasTabGroupId(env)) {
    const tabs = await env.DB.prepare("SELECT id, group_id, sort_order, created_at FROM tabs").all<{
      id: string;
      group_id: string | null;
      sort_order: number;
      created_at: string;
    }>();
    const rows = tabs.results ?? [];
    if (rows.some((tab) => tab.group_id)) {
      const groups = (await hasGroupsTable(env))
        ? ((
            await env.DB.prepare("SELECT id, sort_order FROM groups").all<{
              id: string;
              sort_order: number;
            }>()
          ).results ?? [])
        : [];
      const order = flattenTabOrder(
        groups.map((group) => ({ id: group.id, sortOrder: group.sort_order })),
        rows.map((tab) => ({
          id: tab.id,
          groupId: tab.group_id,
          sortOrder: tab.sort_order,
          createdAt: tab.created_at,
        })),
      );
      const stamp = nowIso();
      await env.DB.batch(
        order.map((id, index) =>
          env.DB.prepare(
            "UPDATE tabs SET group_id = NULL, sort_order = ?, updated_at = ? WHERE id = ?",
          ).bind(index, stamp, id),
        ),
      );
    }
  }
}

export async function bootstrapStore(env: Env): Promise<void> {
  await ensureSortOrder(env);
  await ensureKind(env);
  await clearSampleData(env);
  await flattenTabs(env);
  await migrateHeadings(env);
  await renameDefaultTab(env);
}
