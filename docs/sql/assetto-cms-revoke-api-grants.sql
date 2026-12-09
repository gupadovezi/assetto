-- Proposta. Aplicar em produção somente após autorização e conferência da ACL.
BEGIN;
REVOKE ALL PRIVILEGES ON TABLE
    public.managed_pages, public.media_images, public.site_content
FROM anon, authenticated;
COMMIT;
