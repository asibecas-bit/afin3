-- Optional city-level matching. No coordinates, address or public profile location.
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE FUNCTION private.location_key(value text)
RETURNS text LANGUAGE sql IMMUTABLE STRICT SET search_path = '' AS $$
  SELECT translate(lower(regexp_replace(btrim(value), '\s+', ' ', 'g')),
    'áàâäãåéèêëíìîïóòôöõúùûüç', 'aaaaaaeeeeiiiiooooouuuuc')
$$;
REVOKE ALL ON FUNCTION private.location_key(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.location_key(text) TO authenticated;

CREATE TABLE public.location_preferences (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  participation text NOT NULL CHECK (participation IN ('local', 'online', 'both')),
  country_code text,
  region text,
  city text,
  CONSTRAINT location_preferences_valid_place CHECK (
    (participation = 'online' AND country_code IS NULL AND region IS NULL AND city IS NULL)
    OR (participation IN ('local', 'both') AND
      country_code IS NOT NULL AND country_code ~ '^[A-Z]{2}$' AND
      region IS NOT NULL AND length(btrim(region)) BETWEEN 2 AND 80 AND
      city IS NOT NULL AND length(btrim(city)) BETWEEN 2 AND 80)
  )
);
ALTER TABLE public.location_preferences ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.location_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.location_preferences TO authenticated;
CREATE POLICY "Only own location preferences" ON public.location_preferences
  FOR ALL TO authenticated USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
CREATE INDEX location_preferences_local_idx ON public.location_preferences
  (country_code, private.location_key(region), private.location_key(city))
  WHERE participation IN ('local', 'both');

-- Only aggregate counts for the caller's saved preference; never return people or locations.
-- Definer implementation is outside the exposed API schema. The public wrapper is invoker.
CREATE FUNCTION private.location_interest_matches()
RETURNS TABLE(interest_id uuid, local_people integer, online_people integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH me AS (
    SELECT * FROM public.location_preferences WHERE user_id = (select auth.uid())
  ), peers AS (
    SELECT p.user_id,
      (m.participation IN ('local', 'both') AND p.participation IN ('local', 'both')
       AND p.country_code = m.country_code
       AND private.location_key(p.region) = private.location_key(m.region)
       AND private.location_key(p.city) = private.location_key(m.city)) AS is_local,
      (m.participation IN ('online', 'both') AND p.participation IN ('online', 'both')) AS is_online
    FROM me m JOIN public.location_preferences p ON p.user_id <> m.user_id
    WHERE (select auth.uid()) IS NOT NULL
  )
  SELECT ui.interest_id,
    count(*) FILTER (WHERE p.is_local)::integer,
    count(*) FILTER (WHERE p.is_online)::integer
  FROM peers p JOIN public.user_interests ui ON ui.user_id = p.user_id AND ui.reaction = 'like'
  WHERE p.is_local OR p.is_online
  GROUP BY ui.interest_id
$$;
REVOKE ALL ON FUNCTION private.location_interest_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.location_interest_matches() TO authenticated;
CREATE FUNCTION public.location_interest_matches()
RETURNS TABLE(interest_id uuid, local_people integer, online_people integer)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT * FROM private.location_interest_matches()
$$;
REVOKE ALL ON FUNCTION public.location_interest_matches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.location_interest_matches() TO authenticated;
