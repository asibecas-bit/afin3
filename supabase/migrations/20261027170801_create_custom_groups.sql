-- Existing catalog groups keep their shared/all-locations behavior.
ALTER TABLE public.groups
  ADD COLUMN meeting_mode text NOT NULL DEFAULT 'anywhere',
  ADD COLUMN country_code text,
  ADD COLUMN region text,
  ADD COLUMN city text,
  ADD CONSTRAINT groups_valid_meeting_place CHECK (
    (meeting_mode IN ('anywhere', 'online') AND country_code IS NULL AND region IS NULL AND city IS NULL)
    OR (meeting_mode IN ('local', 'both') AND country_code IS NOT NULL AND country_code ~ '^[A-Z]{2}$'
      AND region IS NOT NULL AND length(btrim(region)) BETWEEN 2 AND 80
      AND city IS NOT NULL AND length(btrim(city)) BETWEEN 2 AND 80)
  );

-- Internal idempotency registry: a network retry must not create another group.
CREATE TABLE private.group_creation_requests (
  request_id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE
);
ALTER TABLE private.group_creation_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.group_creation_requests FROM PUBLIC, anon, authenticated;
CREATE INDEX group_creation_requests_user_idx ON private.group_creation_requests(user_id);

CREATE FUNCTION private.create_custom_group(
  p_request_id uuid, p_name text, p_description text, p_category text,
  p_mode text, p_country_code text, p_region text, p_city text
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  _uid uuid := (select auth.uid());
  _existing private.group_creation_requests%ROWTYPE;
  _interest uuid;
  _name text := btrim(p_name);
  _description text := btrim(p_description);
  _category text := btrim(p_category);
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='AFIN_AUTH_REQUIRED'; END IF;
  -- Same lock as the reaction quota trigger: concurrent creations and likes share the cap.
  PERFORM pg_advisory_xact_lock(187692, hashtext(_uid::text));
  IF p_request_id IS NULL THEN RAISE EXCEPTION 'AFIN_INVALID_GROUP'; END IF;
  SELECT * INTO _existing FROM private.group_creation_requests WHERE request_id=p_request_id;
  IF FOUND THEN
    IF _existing.user_id <> _uid THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='AFIN_INVALID_REQUEST'; END IF;
    RETURN _existing.group_id;
  END IF;
  IF _name IS NULL OR length(_name) NOT BETWEEN 3 AND 80
    OR _description IS NULL OR length(_description) NOT BETWEEN 10 AND 500
    OR _category IS NULL OR length(_category) NOT BETWEEN 2 AND 40
    OR p_mode IS NULL OR p_mode NOT IN ('local','online','both') THEN
    RAISE EXCEPTION 'AFIN_INVALID_GROUP';
  END IF;
  IF p_mode='online' THEN
    IF p_country_code IS NOT NULL OR p_region IS NOT NULL OR p_city IS NOT NULL THEN
      RAISE EXCEPTION 'AFIN_INVALID_GROUP';
    END IF;
  ELSIF p_country_code IS NULL OR p_country_code !~ '^[A-Z]{2}$'
    OR p_region IS NULL OR length(btrim(p_region)) NOT BETWEEN 2 AND 80
    OR p_city IS NULL OR length(btrim(p_city)) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'AFIN_INVALID_GROUP';
  END IF;

  INSERT INTO public.interests(slug,name,description,emoji,category)
    VALUES('grupo-'||p_request_id::text,_name,_description,'💬',_category) RETURNING id INTO _interest;
  INSERT INTO public.groups(id,interest_id,name,description,meeting_mode,country_code,region,city)
    VALUES(p_request_id,_interest,_name,_description,p_mode,p_country_code,btrim(p_region),btrim(p_city));
  -- This uses the existing quota + membership triggers. Any error rolls back all new records.
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(_uid,_interest,'like');
  INSERT INTO private.group_creation_requests(request_id,user_id,group_id) VALUES(p_request_id,_uid,p_request_id);
  RETURN p_request_id;
END;
$$;
REVOKE ALL ON FUNCTION private.create_custom_group(uuid,text,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.create_custom_group(uuid,text,text,text,text,text,text,text) TO authenticated;
CREATE FUNCTION public.create_custom_group(
  p_request_id uuid, p_name text, p_description text, p_category text,
  p_mode text, p_country_code text, p_region text, p_city text
) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.create_custom_group(p_request_id,p_name,p_description,p_category,p_mode,p_country_code,p_region,p_city)
$$;
REVOKE ALL ON FUNCTION public.create_custom_group(uuid,text,text,text,text,text,text,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_custom_group(uuid,text,text,text,text,text,text,text) TO authenticated;
