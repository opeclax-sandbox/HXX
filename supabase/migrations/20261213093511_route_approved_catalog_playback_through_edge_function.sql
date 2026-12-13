CREATE OR REPLACE FUNCTION public.hxx_search_catalog(
  p_query text DEFAULT ''::text,
  p_category text DEFAULT ''::text,
  p_limit integer DEFAULT 24,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  id uuid,
  title text,
  description text,
  poster_url text,
  category text,
  release_year integer,
  duration_seconds integer,
  rights_status text,
  playback_url text,
  created_at timestamp with time zone,
  total_count bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT c.id, c.title, c.description, c.poster_url, c.category,
         c.release_year, c.duration_seconds, c.rights_status,
         NULL::text,
         c.created_at, count(*) OVER ()
    FROM public.hxx_source_catalog c
   WHERE c.publication_status = 'published'
     AND c.rights_status IN ('approved_metadata', 'approved_stream')
     AND (c.rights_expires_at IS NULL OR c.rights_expires_at > now())
     AND nullif(trim(c.rights_holder), '') IS NOT NULL
     AND nullif(trim(c.license_reference), '') IS NOT NULL
     AND c.rights_evidence_url ~* '^https://'
     AND c.performer_age_verified = true
     AND c.performer_consent_verified = true
     AND (coalesce(trim(p_category), '') = '' OR lower(c.category) = lower(trim(p_category)))
     AND (coalesce(trim(p_query), '') = '' OR c.search_document @@ websearch_to_tsquery('simple', trim(p_query)))
   ORDER BY c.created_at DESC, c.id
   LIMIT least(greatest(coalesce(p_limit, 24), 1), 100)
   OFFSET least(greatest(coalesce(p_offset, 0), 0), 1000000);
$function$;
