CREATE TABLE private.group_polls (
 id uuid PRIMARY KEY,
 group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
 created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 question text NOT NULL CHECK(length(btrim(question)) BETWEEN 3 AND 160),
 options text[] NOT NULL CHECK(cardinality(options) BETWEEN 2 AND 6 AND array_position(options,NULL) IS NULL),
 created_at timestamptz NOT NULL DEFAULT now(), closed_at timestamptz,
 UNIQUE(id,group_id)
);
CREATE TABLE private.poll_votes (
 poll_id uuid NOT NULL, group_id uuid NOT NULL, user_id uuid NOT NULL,
 option_index integer NOT NULL CHECK(option_index BETWEEN 1 AND 6),
 PRIMARY KEY(poll_id,user_id),
 FOREIGN KEY(poll_id,group_id) REFERENCES private.group_polls(id,group_id) ON DELETE CASCADE,
 FOREIGN KEY(group_id,user_id) REFERENCES public.group_members(group_id,user_id) ON DELETE CASCADE
);
CREATE INDEX group_polls_group_created_idx ON private.group_polls(group_id,created_at DESC,id DESC);
CREATE INDEX group_polls_creator_idx ON private.group_polls(created_by);
CREATE INDEX poll_votes_member_idx ON private.poll_votes(group_id,user_id);
ALTER TABLE private.group_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE private.poll_votes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.group_polls,private.poll_votes FROM PUBLIC,anon,authenticated;

ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check CHECK(kind IN ('group_created','group_ready','message','activity','poll'));

CREATE FUNCTION private.create_group_poll(p_id uuid,p_group uuid,p_question text,p_options text[]) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=auth.uid(); _options text[]; _existing private.group_polls;
BEGIN
 IF _uid IS NULL OR NOT public.is_group_member(p_group,_uid) THEN RAISE EXCEPTION 'AFIN_POLL_FORBIDDEN'; END IF;
 IF p_id IS NULL OR length(btrim(p_question)) NOT BETWEEN 3 AND 160 OR p_question IS NULL
 OR p_options IS NULL OR cardinality(p_options) NOT BETWEEN 2 AND 6 THEN RAISE EXCEPTION 'AFIN_POLL_INVALID'; END IF;
 SELECT array_agg(btrim(o) ORDER BY n) INTO _options FROM unnest(p_options) WITH ORDINALITY t(o,n);
 IF EXISTS(SELECT 1 FROM unnest(_options) o WHERE o IS NULL OR length(o) NOT BETWEEN 1 AND 100)
 OR (SELECT count(DISTINCT lower(o)) FROM unnest(_options) o)<>cardinality(_options) THEN RAISE EXCEPTION 'AFIN_POLL_INVALID'; END IF;
 INSERT INTO private.group_polls(id,group_id,created_by,question,options) VALUES(p_id,p_group,_uid,btrim(p_question),_options) ON CONFLICT(id) DO NOTHING;
 SELECT * INTO _existing FROM private.group_polls WHERE id=p_id;
 IF _existing.created_by IS DISTINCT FROM _uid OR _existing.group_id<>p_group OR _existing.question<>btrim(p_question) OR _existing.options<>_options THEN RAISE EXCEPTION 'AFIN_POLL_INVALID'; END IF;
 INSERT INTO public.notifications(recipient_id,group_id,kind,event_id,actor_id)
 SELECT gm.user_id,p_group,'poll',p_id,_uid FROM public.group_members gm
 WHERE gm.group_id=p_group AND gm.user_id<>_uid AND NOT EXISTS(SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=gm.user_id AND b.blocked_id=_uid) ON CONFLICT DO NOTHING;
 RETURN p_id;
END;
$$;
CREATE FUNCTION private.vote_group_poll(p_poll uuid,p_option integer) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _p private.group_polls; _uid uuid:=auth.uid();
BEGIN
 SELECT * INTO _p FROM private.group_polls WHERE id=p_poll FOR UPDATE;
 IF _uid IS NULL OR _p.id IS NULL OR NOT public.is_group_member(_p.group_id,_uid) OR public.has_blocked(_p.created_by) THEN RAISE EXCEPTION 'AFIN_POLL_FORBIDDEN'; END IF;
 IF _p.closed_at IS NOT NULL THEN RAISE EXCEPTION 'AFIN_POLL_CLOSED'; END IF;
 IF p_option IS NULL THEN DELETE FROM private.poll_votes WHERE poll_id=p_poll AND user_id=_uid; RETURN; END IF;
 IF p_option NOT BETWEEN 1 AND cardinality(_p.options) THEN RAISE EXCEPTION 'AFIN_POLL_INVALID'; END IF;
 INSERT INTO private.poll_votes(poll_id,group_id,user_id,option_index) VALUES(p_poll,_p.group_id,_uid,p_option)
 ON CONFLICT(poll_id,user_id) DO UPDATE SET option_index=excluded.option_index;
END;
$$;
CREATE FUNCTION private.close_group_poll(p_poll uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _p private.group_polls; _uid uuid:=auth.uid();
BEGIN
 SELECT * INTO _p FROM private.group_polls WHERE id=p_poll FOR UPDATE;
 IF _uid IS NULL OR _p.id IS NULL OR NOT public.is_group_member(_p.group_id,_uid)
 OR NOT (_p.created_by IS NOT DISTINCT FROM _uid OR private.can_moderate_group(_p.group_id)) THEN RAISE EXCEPTION 'AFIN_POLL_FORBIDDEN'; END IF;
 UPDATE private.group_polls SET closed_at=coalesce(closed_at,now()) WHERE id=p_poll;
END;
$$;
CREATE FUNCTION private.group_polls(p_group uuid,p_offset integer DEFAULT 0) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=auth.uid(); _result jsonb;
BEGIN
 IF _uid IS NULL OR NOT public.is_group_member(p_group,_uid) THEN RAISE EXCEPTION 'AFIN_POLL_FORBIDDEN'; END IF;
 SELECT coalesce(jsonb_agg(row ORDER BY created_at DESC,id DESC),'[]'::jsonb) INTO _result FROM (
 SELECT p.created_at,p.id,jsonb_build_object('id',p.id,'question',p.question,'created_at',p.created_at,'closed_at',p.closed_at,
 'can_close',p.created_by IS NOT DISTINCT FROM _uid OR private.can_moderate_group(p.group_id),
 'my_vote',(SELECT v.option_index FROM private.poll_votes v WHERE v.poll_id=p.id AND v.user_id=_uid),
 'options',(SELECT jsonb_agg(jsonb_build_object('label',t.label,'votes',(SELECT count(*) FROM private.poll_votes v WHERE v.poll_id=p.id AND v.option_index=t.n)) ORDER BY t.n) FROM unnest(p.options) WITH ORDINALITY t(label,n))) AS row
 FROM private.group_polls p WHERE p.group_id=p_group AND NOT public.has_blocked(p.created_by)
 ORDER BY p.created_at DESC,p.id DESC LIMIT 20 OFFSET greatest(coalesce(p_offset,0),0)
 ) rows;
 RETURN _result;
END;
$$;
REVOKE ALL ON FUNCTION private.create_group_poll(uuid,uuid,text,text[]),private.vote_group_poll(uuid,integer),private.close_group_poll(uuid),private.group_polls(uuid,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION private.create_group_poll(uuid,uuid,text,text[]),private.vote_group_poll(uuid,integer),private.close_group_poll(uuid),private.group_polls(uuid,integer) TO authenticated;
CREATE FUNCTION public.create_group_poll(p_id uuid,p_group uuid,p_question text,p_options text[]) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.create_group_poll(p_id,p_group,p_question,p_options) $$;
CREATE FUNCTION public.vote_group_poll(p_poll uuid,p_option integer) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.vote_group_poll(p_poll,p_option) $$;
CREATE FUNCTION public.close_group_poll(p_poll uuid) RETURNS void LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.close_group_poll(p_poll) $$;
CREATE FUNCTION public.group_polls(p_group uuid,p_offset integer DEFAULT 0) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT private.group_polls(p_group,p_offset) $$;
REVOKE ALL ON FUNCTION public.create_group_poll(uuid,uuid,text,text[]),public.vote_group_poll(uuid,integer),public.close_group_poll(uuid),public.group_polls(uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_group_poll(uuid,uuid,text,text[]),public.vote_group_poll(uuid,integer),public.close_group_poll(uuid),public.group_polls(uuid,integer) TO authenticated;
