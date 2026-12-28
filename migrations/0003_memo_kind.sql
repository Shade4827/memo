ALTER TABLE memos ADD COLUMN kind TEXT NOT NULL DEFAULT 'note';

UPDATE memos
SET kind = 'checklist'
WHERE checklist IS NOT NULL AND checklist != '[]' AND checklist != '';
