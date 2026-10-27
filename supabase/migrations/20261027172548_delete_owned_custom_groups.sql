-- Keep creation request tombstones so delayed retries cannot resurrect deleted groups.
ALTER TABLE private.group_creation_requests ALTER COLUMN group_id DROP NOT NULL;
ALTER TABLE private.group_creation_requests DROP CONSTRAINT group_creation_requests_group_id_fkey;
ALTER TABLE private.group_creation_requests ADD CONSTRAINT group_creation_requests_group_id_fkey
  FOREIGN KEY (group_id) REFERENCES public.groups(id) ON DELETE SET NULL;

CREATE FUNCTION private.can_delete_custom_group(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (select auth.uid()) IS NOT NULL AND EXISTS (
    SELECT 1 FROM private.group_creation_requests
    WHERE group_id=p_group_id AND user_id=(select auth.uid())
  )
$$;
REVOKE ALL ON FUNCTION private.can_delete_custom_group(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.can_delete_custom_group(uuid) TO authenticated;
CREATE FUNCTION public.can_delete_custom_group(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.can_delete_custom_group(p_group_id)
$$;
REVOKE ALL ON FUNCTION public.can_delete_custom_group(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_delete_custom_group(uuid) TO authenticated;

CREATE FUNCTION private.delete_custom_group(p_group_id uuid, p_confirmation text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE _uid uuid := (select auth.uid()); _interest_id uuid; _name text;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='AFIN_AUTH_REQUIRED'; END IF;
  SELECT g.interest_id,g.name INTO _interest_id,_name
  FROM public.groups g JOIN private.group_creation_requests r ON r.group_id=g.id
  WHERE g.id=p_group_id AND r.user_id=_uid;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501', MESSAGE='AFIN_GROUP_DELETE_FORBIDDEN'; END IF;
  IF p_confirmation IS NULL OR btrim(p_confirmation) <> _name THEN
    RAISE EXCEPTION 'AFIN_GROUP_CONFIRMATION';
  END IF;
  -- Root deletion cascades to the custom group, memberships, chat and reactions.
  -- No catalog topic remains that could automatically recreate the deleted group.
  DELETE FROM public.interests WHERE id=_interest_id;
  RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.delete_custom_group(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.delete_custom_group(uuid,text) TO authenticated;
CREATE FUNCTION public.delete_custom_group(p_group_id uuid, p_confirmation text)
RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path = '' AS $$
  SELECT private.delete_custom_group(p_group_id,p_confirmation)
$$;
REVOKE ALL ON FUNCTION public.delete_custom_group(uuid,text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_custom_group(uuid,text) TO authenticated;

-- Reusing a creation request for a deleted group is explicitly rejected.
CREATE OR REPLACE FUNCTION private.create_custom_group(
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
    IF _existing.group_id IS NULL THEN RAISE EXCEPTION 'AFIN_GROUP_ALREADY_DELETED'; END IF;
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
