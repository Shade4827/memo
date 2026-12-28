DELETE FROM memos WHERE id IN ('memo-welcome', 'memo-project', 'memo-meeting', 'memo-shop', 'memo-archived');

DELETE FROM tabs WHERE id IN ('tab-inbox', 'tab-project', 'tab-meeting', 'tab-shop', 'tab-idea') AND NOT EXISTS (SELECT 1 FROM memos WHERE memos.tab_id = tabs.id);

DELETE FROM groups WHERE id IN ('grp-work', 'grp-life') AND NOT EXISTS (SELECT 1 FROM tabs WHERE tabs.group_id = groups.id);
