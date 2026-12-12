-- Company branding: logo, signature and stamp images, and whether the
-- signature / stamp are printed on documents.
--
-- Images are stored as data URLs (data:image/png|jpeg;base64,...) so they need
-- no storage bucket and are covered by the normal database backups. The app
-- resizes images before saving them, so each one is small.
--
-- get_public_branding() exposes only the company name, email, website,
-- address and logo (all already printed on every invoice), so the sign-in page,
-- privacy policy, page titles and favicon can show them before sign-in. The
-- signature and stamp are never exposed to anonymous visitors.
--
-- Safe to run more than once.

BEGIN;

CREATE TABLE IF NOT EXISTS public.company_branding (
    company_profile_id uuid PRIMARY KEY
        REFERENCES public.company_profile(id) ON DELETE CASCADE,
    logo_data text,
    signature_data text,
    stamp_data text,
    show_signature boolean NOT NULL DEFAULT false,
    show_stamp boolean NOT NULL DEFAULT false,
    created_at timestamp with time zone NOT NULL DEFAULT now(),
    updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Only PNG / JPEG (the formats the PDF generator can embed), at most ~1 MB each.
ALTER TABLE public.company_branding
    DROP CONSTRAINT IF EXISTS company_branding_images_check;
ALTER TABLE public.company_branding
    ADD CONSTRAINT company_branding_images_check CHECK (
        (logo_data IS NULL OR (logo_data ~ '^data:image/(png|jpeg);base64,' AND length(logo_data) <= 1400000))
        AND (signature_data IS NULL OR (signature_data ~ '^data:image/(png|jpeg);base64,' AND length(signature_data) <= 1400000))
        AND (stamp_data IS NULL OR (stamp_data ~ '^data:image/(png|jpeg);base64,' AND length(stamp_data) <= 1400000))
    );

DROP TRIGGER IF EXISTS company_branding_updated ON public.company_branding;
CREATE TRIGGER company_branding_updated
    BEFORE UPDATE ON public.company_branding
    FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

ALTER TABLE public.company_branding ENABLE ROW LEVEL SECURITY;

-- Same access as company_profile: everyone signed in can read, admins write.
DROP POLICY IF EXISTS "branding readable" ON public.company_branding;
CREATE POLICY "branding readable" ON public.company_branding
    FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "branding writable by admin" ON public.company_branding;
CREATE POLICY "branding writable by admin" ON public.company_branding
    TO authenticated
    USING (public.has_role(auth.uid(), 'super_admin'::public.app_role)
        OR public.has_role(auth.uid(), 'admin'::public.app_role))
    WITH CHECK (public.has_role(auth.uid(), 'super_admin'::public.app_role)
        OR public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE ALL ON TABLE public.company_branding FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.company_branding TO authenticated;
GRANT ALL ON TABLE public.company_branding TO service_role;

-- Public, pre-login branding. Returns NULL when no company profile exists yet.
CREATE OR REPLACE FUNCTION public.get_public_branding(include_logo boolean DEFAULT false)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
    SELECT jsonb_build_object(
        'name', cp.name,
        'email', cp.email,
        'website', cp.website,
        'address', NULLIF(concat_ws(', ',
            NULLIF(btrim(cp.address), ''), NULLIF(btrim(cp.city), ''),
            NULLIF(btrim(cp.state), ''), NULLIF(btrim(cp.pincode), '')), ''),
        'logo', CASE WHEN include_logo THEN b.logo_data END,
        'has_logo', b.logo_data IS NOT NULL
    )
    FROM public.company_profile cp
    LEFT JOIN public.company_branding b ON b.company_profile_id = cp.id
    ORDER BY cp.created_at
    LIMIT 1
$$;

REVOKE ALL ON FUNCTION public.get_public_branding(boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_branding(boolean) TO anon, authenticated, service_role;

COMMIT;
