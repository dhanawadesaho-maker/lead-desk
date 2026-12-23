-- Restore missing content from legacy notes.
-- Preserve existing non-null content.

UPDATE notes
SET content = body
WHERE content IS NULL;