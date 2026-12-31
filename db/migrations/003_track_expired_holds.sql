-- Distinguish automatically expired holds from manually released holds.
ALTER TABLE holds
ADD COLUMN expired INTEGER NOT NULL DEFAULT 0
CHECK (expired IN (0, 1));