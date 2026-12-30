-- On new databases Hibernate creates messages after Flyway runs.
ALTER TABLE IF EXISTS messages ADD COLUMN IF NOT EXISTS album_id VARCHAR(36);
