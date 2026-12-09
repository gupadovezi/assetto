-- Reverte apenas os grants diretos de anon/authenticated inventariados na auditoria.
BEGIN;
GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER, MAINTAIN ON TABLE
    public.managed_pages, public.media_images, public.site_content
TO anon, authenticated;
COMMIT;
