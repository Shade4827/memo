UPDATE memos
SET
  body = CASE
    WHEN trim(body) = '' THEN '# ' || title
    ELSE '# ' || title || char(10) || char(10) || body
  END
WHERE trim(title) != ''
  AND body NOT LIKE '# %';
