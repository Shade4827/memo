// D1 exec() splits statements on newlines, so each statement must stay on one line.
export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS groups (id TEXT PRIMARY KEY, name TEXT NOT NULL, sort_order INTEGER NOT NULL, collapsed INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS tabs (id TEXT PRIMARY KEY, group_id TEXT REFERENCES groups(id) ON DELETE SET NULL, name TEXT NOT NULL, sort_order INTEGER NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS memos (id TEXT PRIMARY KEY, tab_id TEXT REFERENCES tabs(id) ON DELETE SET NULL, title TEXT NOT NULL DEFAULT '', body TEXT NOT NULL DEFAULT '', color TEXT NOT NULL DEFAULT 'default', kind TEXT NOT NULL DEFAULT 'note', pinned INTEGER NOT NULL DEFAULT 0, archived INTEGER NOT NULL DEFAULT 0, trashed INTEGER NOT NULL DEFAULT 0, checklist TEXT NOT NULL DEFAULT '[]', sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_tabs_group ON tabs(group_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_memos_tab ON memos(tab_id, pinned, updated_at);
CREATE INDEX IF NOT EXISTS idx_memos_flags ON memos(trashed, archived, pinned);
`.trim();

export const SAMPLE_GROUP_IDS = ["grp-work", "grp-life"] as const;
export const SAMPLE_TAB_IDS = [
  "tab-inbox",
  "tab-project",
  "tab-meeting",
  "tab-shop",
  "tab-idea",
] as const;
export const SAMPLE_MEMO_IDS = [
  "memo-welcome",
  "memo-project",
  "memo-meeting",
  "memo-shop",
  "memo-archived",
] as const;
