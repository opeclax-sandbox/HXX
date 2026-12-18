CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    COALESCE(auth.jwt() -> 'app_metadata' ->> 'role' = 'admin', false)
    OR COALESCE(auth.jwt() -> 'app_metadata' -> 'roles' ? 'admin', false);
$function$;
