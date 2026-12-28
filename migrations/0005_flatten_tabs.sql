UPDATE tabs
SET sort_order = (
  SELECT ranked.next_order
  FROM (
    SELECT
      t.id AS id,
      ROW_NUMBER() OVER (
        ORDER BY
          CASE WHEN t.group_id IS NULL THEN 0 ELSE 1 END,
          COALESCE(g.sort_order, 0),
          t.sort_order,
          t.created_at
      ) - 1 AS next_order
    FROM tabs t
    LEFT JOIN groups g ON g.id = t.group_id
  ) ranked
  WHERE ranked.id = tabs.id
);

UPDATE tabs SET group_id = NULL;

UPDATE memos
SET tab_id = (SELECT id FROM tabs ORDER BY sort_order ASC, created_at ASC LIMIT 1)
WHERE tab_id IS NULL
  AND EXISTS (SELECT 1 FROM tabs);
