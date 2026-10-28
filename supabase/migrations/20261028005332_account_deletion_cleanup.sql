-- Keep only request IDs after account deletion so old invite/creation IDs cannot be reused.
CREATE TABLE private.retired_group_requests(request_id uuid PRIMARY KEY);
ALTER TABLE private.retired_group_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.retired_group_requests FROM PUBLIC,anon,authenticated;

CREATE FUNCTION private.cleanup_deleted_account() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO private.retired_group_requests(request_id)
 SELECT request_id FROM private.group_creation_requests WHERE user_id=OLD.id ON CONFLICT DO NOTHING;
 -- Groups created by this account are removed for all participants, not transferred silently.
 DELETE FROM public.interests WHERE id IN(
   SELECT g.interest_id FROM public.groups g JOIN private.group_creation_requests r ON r.group_id=g.id WHERE r.user_id=OLD.id
 );
 DELETE FROM public.notifications WHERE actor_id=OLD.id;
 DELETE FROM public.messages WHERE user_id=OLD.id;
 DELETE FROM public.activities WHERE created_by=OLD.id;
 DELETE FROM private.group_polls WHERE created_by=OLD.id;
 UPDATE private.safety_reports SET target_name='Cuenta eliminada' WHERE target_id=OLD.id;
 -- Auth foreign keys cascade profile, preferences, reactions, membership, votes, blocks and role.
 -- Private report evidence/audit snapshots remain for necessary moderation review, detached from the account.
 RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION private.cleanup_deleted_account() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER cleanup_deleted_account BEFORE DELETE ON auth.users
FOR EACH ROW EXECUTE FUNCTION private.cleanup_deleted_account();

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
  IF EXISTS(SELECT 1 FROM private.retired_group_requests WHERE request_id=p_request_id) THEN RAISE EXCEPTION 'AFIN_GROUP_ALREADY_DELETED'; END IF;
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
