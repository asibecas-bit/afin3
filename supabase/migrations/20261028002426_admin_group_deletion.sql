-- Existing RPC names are retained for compatibility; global administrators can also remove catalog groups.
CREATE OR REPLACE FUNCTION private.can_delete_custom_group(p_group_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (select auth.uid()) IS NOT NULL AND EXISTS(SELECT 1 FROM public.groups WHERE id=p_group_id) AND (
 EXISTS(SELECT 1 FROM private.group_creation_requests WHERE group_id=p_group_id AND user_id=(select auth.uid())) OR
 EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=(select auth.uid())))
$$;
CREATE OR REPLACE FUNCTION private.delete_custom_group(p_group_id uuid,p_confirmation text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=auth.uid(); _interest uuid; _name text; _admin boolean;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_AUTH_REQUIRED'; END IF;
 IF NOT private.can_delete_custom_group(p_group_id) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_GROUP_DELETE_FORBIDDEN'; END IF;
 SELECT interest_id,name INTO _interest,_name FROM public.groups WHERE id=p_group_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_GROUP_DELETE_FORBIDDEN'; END IF;
 IF p_confirmation IS NULL OR btrim(p_confirmation)<>_name THEN RAISE EXCEPTION 'AFIN_GROUP_CONFIRMATION'; END IF;
 SELECT EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=_uid) INTO _admin;
 -- The group FK becomes NULL after deletion; retain its ID/name in the private audit snapshot.
 INSERT INTO private.moderation_actions(group_id,moderator_id,action,notes)
 VALUES(p_group_id,_uid,'delete_group',jsonb_build_object('deleted_group_id',p_group_id,'group_name',_name,'authority',CASE WHEN _admin THEN 'administrator' ELSE 'creator' END)::text);
 -- Remove the root topic too, preventing reactions from recreating an inappropriate group.
 -- Group content cascades; request tombstones and private report evidence remain.
 DELETE FROM public.interests WHERE id=_interest;
 RETURN true;
END;
$$;
REVOKE ALL ON FUNCTION private.can_delete_custom_group(uuid),private.delete_custom_group(uuid,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.can_delete_custom_group(uuid),private.delete_custom_group(uuid,text) TO authenticated;
