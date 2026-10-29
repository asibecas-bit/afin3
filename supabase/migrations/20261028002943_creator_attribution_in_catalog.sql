-- Creator display names are catalog attribution for signed-in users, as requested. Profile RLS is unchanged.
-- Return only a creator display name; the private ownership registry stays private.
CREATE OR REPLACE FUNCTION private.group_creator(p_group uuid)
RETURNS TABLE(kind text,display_name text,is_self boolean)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=auth.uid(); _owner uuid; _custom boolean;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION 'AFIN_AUTH_REQUIRED'; END IF;
 SELECT i.slug=('grupo-'||g.id::text) INTO _custom FROM public.groups g JOIN public.interests i ON i.id=g.interest_id WHERE g.id=p_group;
 IF NOT FOUND THEN RETURN; END IF;
 SELECT r.user_id INTO _owner FROM private.group_creation_requests r WHERE r.group_id=p_group LIMIT 1;
 IF _owner IS NULL AND NOT _custom THEN RETURN QUERY SELECT 'automatic'::text,NULL::text,false; RETURN; END IF;
 IF _owner IS NULL THEN RETURN QUERY SELECT 'unavailable'::text,NULL::text,false; RETURN; END IF;
 RETURN QUERY SELECT 'person'::text,p.display_name,_owner=_uid FROM public.profiles p WHERE p.id=_owner;
END;
$$;
REVOKE ALL ON FUNCTION private.group_creator(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.group_creator(uuid) TO authenticated;
CREATE OR REPLACE FUNCTION public.group_creator(p_group uuid)
RETURNS TABLE(kind text,display_name text,is_self boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM private.group_creator(p_group) $$;
REVOKE ALL ON FUNCTION public.group_creator(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.group_creator(uuid) TO authenticated;

CREATE INDEX IF NOT EXISTS group_creation_requests_group_idx ON private.group_creation_requests(group_id) WHERE group_id IS NOT NULL;
