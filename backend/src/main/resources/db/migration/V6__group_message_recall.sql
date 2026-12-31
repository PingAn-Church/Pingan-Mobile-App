-- Hibernate creates the messages table after Flyway on fresh installations.
ALTER TABLE IF EXISTS messages ADD COLUMN IF NOT EXISTS recalled_by_admin BOOLEAN;
