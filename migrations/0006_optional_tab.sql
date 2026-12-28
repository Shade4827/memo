CREATE INDEX IF NOT EXISTS idx_memos_unassigned ON memos(tab_id, trashed, archived);
