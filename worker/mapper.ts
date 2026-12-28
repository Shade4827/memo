import { inferKind, parseChecklist, sanitizeQuantity } from "../src/checklist";
import { normalizeMemoText } from "../src/heading";
import {
  MEMO_COLORS,
  type ChecklistItem,
  type Memo,
  type MemoColor,
  type MemoKind,
  type Tab,
} from "../src/types";
import { asBool } from "./http";

interface TabRow {
  id: string;
  group_id?: string | null;
  name: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

interface MemoRow {
  id: string;
  tab_id: string | null;
  title: string;
  body: string;
  color: string;
  kind?: string;
  pinned: number;
  archived: number;
  trashed: number;
  checklist: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export function mapTab(row: TabRow): Tab {
  return {
    id: row.id,
    name: row.name,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export { parseChecklist, sanitizeQuantity };

export function normalizeColor(value: unknown): MemoColor {
  return MEMO_COLORS.includes(value as MemoColor) ? (value as MemoColor) : "default";
}

export function normalizeMemoKind(value: unknown, checklist: ChecklistItem[]): MemoKind {
  return inferKind(value, checklist);
}

export function mapMemo(row: MemoRow): Memo {
  const checklist = parseChecklist(row.checklist);
  const kind = normalizeMemoKind(row.kind, checklist);
  const text = normalizeMemoText(row.title, row.body, kind);
  return {
    id: row.id,
    tabId: row.tab_id,
    title: text.title,
    body: text.body,
    color: normalizeColor(row.color),
    kind,
    pinned: asBool(row.pinned),
    archived: asBool(row.archived),
    trashed: asBool(row.trashed),
    checklist,
    sortOrder: row.sort_order ?? 0,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type { MemoRow, TabRow };
