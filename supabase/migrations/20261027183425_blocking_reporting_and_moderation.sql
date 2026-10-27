CREATE TABLE private.app_moderators(user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE);
ALTER TABLE private.app_moderators ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.app_moderators FROM PUBLIC,anon,authenticated;
CREATE TABLE private.group_bans(
  group_id uuid REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  moderated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(group_id,user_id)
);
ALTER TABLE private.group_bans ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.group_bans FROM PUBLIC,anon,authenticated;
CREATE INDEX group_bans_user_idx ON private.group_bans(user_id);
CREATE INDEX group_bans_moderator_idx ON private.group_bans(moderated_by);

CREATE TABLE public.user_blocks(
  blocker_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  blocked_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(blocker_id,blocked_id),CHECK(blocker_id<>blocked_id)
);
ALTER TABLE public.user_blocks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.user_blocks FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.user_blocks TO authenticated;
CREATE POLICY "Own block list" ON public.user_blocks FOR SELECT TO authenticated USING(blocker_id=(select auth.uid()));
CREATE INDEX user_blocks_target_idx ON public.user_blocks(blocked_id);
CREATE FUNCTION public.has_blocked(p_target uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_blocks WHERE blocker_id=(select auth.uid()) AND blocked_id=p_target)
$$;
REVOKE ALL ON FUNCTION public.has_blocked(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.has_blocked(uuid) TO authenticated;
ALTER TABLE public.messages ADD COLUMN removed_at timestamptz;
ALTER TABLE public.notifications ADD COLUMN actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;
CREATE INDEX notifications_actor_idx ON public.notifications(actor_id);
UPDATE public.notifications n SET actor_id=m.user_id FROM public.messages m WHERE n.kind='message' AND n.event_id=m.id;
UPDATE public.notifications n SET actor_id=a.created_by FROM public.activities a WHERE n.kind='activity' AND n.event_id=a.id;
DROP POLICY "Members read messages" ON public.messages;
CREATE POLICY "Members read visible messages" ON public.messages FOR SELECT TO authenticated
 USING(public.is_group_member(group_id,(select auth.uid())) AND NOT public.has_blocked(user_id));
DROP POLICY "Members read activities" ON public.activities;
CREATE POLICY "Members read activities" ON public.activities FOR SELECT TO authenticated
 USING(public.is_group_member(group_id,(select auth.uid())) AND NOT public.has_blocked(created_by));
DROP POLICY "Own permitted notifications" ON public.notifications;
CREATE POLICY "Own permitted notifications" ON public.notifications FOR SELECT TO authenticated
 USING(recipient_id=(select auth.uid()) AND NOT public.has_blocked(actor_id) AND
 (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))));
DROP POLICY "Mark own notifications read" ON public.notifications;
CREATE POLICY "Mark own notifications read" ON public.notifications FOR UPDATE TO authenticated
 USING(recipient_id=(select auth.uid()) AND NOT public.has_blocked(actor_id) AND
 (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))))
 WITH CHECK(recipient_id=(select auth.uid()) AND NOT public.has_blocked(actor_id) AND
 (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))));

CREATE FUNCTION private.set_user_block(p_target uuid,p_block boolean) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=(select auth.uid()); _name text;
BEGIN
 IF _uid IS NULL OR p_target IS NULL OR p_target=_uid OR p_block IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_INVALID_BLOCK'; END IF;
 IF NOT p_block THEN DELETE FROM public.user_blocks WHERE blocker_id=_uid AND blocked_id=p_target; RETURN true; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.group_members a JOIN public.group_members b USING(group_id) WHERE a.user_id=_uid AND b.user_id=p_target)
 AND NOT EXISTS(SELECT 1 FROM public.user_blocks WHERE blocker_id=_uid AND blocked_id=p_target) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_NOT_SHARED_MEMBER'; END IF;
 SELECT left(display_name,80) INTO _name FROM public.profiles WHERE id=p_target;
 IF NOT FOUND THEN RAISE EXCEPTION 'AFIN_USER_NOT_FOUND'; END IF;
 INSERT INTO public.user_blocks(blocker_id,blocked_id,blocked_name) VALUES(_uid,p_target,_name) ON CONFLICT DO NOTHING;
 DELETE FROM public.notifications WHERE recipient_id=_uid AND (actor_id=p_target OR
 (kind='group_created' AND group_id IN(SELECT group_id FROM private.group_creation_requests WHERE user_id=p_target)));
 RETURN true;
END;
$$;
CREATE FUNCTION public.set_user_block(p_target uuid,p_block boolean) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.set_user_block(p_target,p_block) $$;
REVOKE ALL ON FUNCTION private.set_user_block(uuid,boolean),public.set_user_block(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.set_user_block(uuid,boolean),public.set_user_block(uuid,boolean) TO authenticated;

CREATE OR REPLACE FUNCTION private.notify_group_message() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NEW.is_system THEN RETURN NEW; END IF;
 INSERT INTO public.notifications(recipient_id,group_id,kind,event_id,actor_id)
 SELECT gm.user_id,NEW.group_id,'message',NEW.id,NEW.user_id FROM public.group_members gm
 WHERE gm.group_id=NEW.group_id AND gm.user_id IS DISTINCT FROM NEW.user_id AND NOT EXISTS
 (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=gm.user_id AND b.blocked_id=NEW.user_id) ON CONFLICT DO NOTHING;
 RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION private.notify_group_activity() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.notifications(recipient_id,group_id,kind,event_id,actor_id)
 SELECT gm.user_id,NEW.group_id,'activity',NEW.id,NEW.created_by FROM public.group_members gm
 WHERE gm.group_id=NEW.group_id AND gm.user_id IS DISTINCT FROM NEW.created_by AND NOT EXISTS
 (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=gm.user_id AND b.blocked_id=NEW.created_by) ON CONFLICT DO NOTHING;
 RETURN NEW;
END;
$$;
CREATE OR REPLACE FUNCTION private.notify_new_group() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
 SELECT p.id,NEW.id,'group_created',NEW.id FROM public.profiles p
 WHERE p.id IS DISTINCT FROM (select auth.uid()) AND NOT EXISTS
 (SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=p.id AND b.blocked_id=(select auth.uid())) ON CONFLICT DO NOTHING;
 RETURN NEW;
END;
$$;

CREATE TABLE private.safety_reports(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 reporter_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 target_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,
 message_id uuid REFERENCES public.messages(id) ON DELETE SET NULL,
 group_name text NOT NULL,target_name text NOT NULL,message_snapshot text,
 reason text NOT NULL CHECK(reason IN('spam','harassment','hate','unsafe','other')),
 details text NOT NULL DEFAULT '' CHECK(length(details)<=1000),
 status text NOT NULL DEFAULT 'open' CHECK(status IN('open','actioned','dismissed')),
 created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.safety_reports ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.safety_reports FROM PUBLIC,anon,authenticated;
CREATE INDEX safety_reports_group_idx ON private.safety_reports(group_id,status,created_at DESC);
CREATE INDEX safety_reports_target_idx ON private.safety_reports(target_id);
CREATE INDEX safety_reports_reporter_idx ON private.safety_reports(reporter_id);
CREATE INDEX safety_reports_message_idx ON private.safety_reports(message_id);
CREATE UNIQUE INDEX safety_report_message_open_idx ON private.safety_reports(reporter_id,message_id) WHERE message_id IS NOT NULL AND status='open';
CREATE UNIQUE INDEX safety_report_user_open_idx ON private.safety_reports(reporter_id,group_id,target_id) WHERE message_id IS NULL AND status='open';
CREATE TABLE private.moderation_actions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),report_id uuid REFERENCES private.safety_reports(id),
 group_id uuid REFERENCES public.groups(id) ON DELETE SET NULL,target_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 moderator_id uuid REFERENCES auth.users(id) ON DELETE SET NULL, action text NOT NULL,notes text NOT NULL CHECK(length(notes)<=1000),created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE private.moderation_actions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.moderation_actions FROM PUBLIC,anon,authenticated;
CREATE INDEX moderation_actions_report_idx ON private.moderation_actions(report_id);
CREATE INDEX moderation_actions_moderator_idx ON private.moderation_actions(moderator_id);

CREATE FUNCTION private.can_moderate_group(p_group uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (select auth.uid()) IS NOT NULL AND (
 EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=(select auth.uid())) OR
 EXISTS(SELECT 1 FROM private.group_creation_requests WHERE group_id=p_group AND user_id=(select auth.uid())))
$$;
REVOKE ALL ON FUNCTION private.can_moderate_group(uuid) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION private.moderation_access() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT (select auth.uid()) IS NOT NULL AND (EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=(select auth.uid())) OR
 EXISTS(SELECT 1 FROM private.group_creation_requests WHERE user_id=(select auth.uid()) AND group_id IS NOT NULL))
$$;
CREATE FUNCTION public.moderation_access() RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT private.moderation_access() $$;
REVOKE ALL ON FUNCTION private.moderation_access(),public.moderation_access() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.moderation_access(),public.moderation_access() TO authenticated;

CREATE FUNCTION private.report_user(p_group uuid,p_target uuid,p_message uuid,p_reason text,p_details text) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE _uid uuid:=(select auth.uid()); _target uuid; _snapshot text; _group_name text; _target_name text; _id uuid;
BEGIN
 IF _uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.group_members WHERE group_id=p_group AND user_id=_uid) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_REPORT_MEMBERS_ONLY'; END IF;
 IF p_reason IS NULL OR p_reason NOT IN('spam','harassment','hate','unsafe','other') OR length(coalesce(p_details,''))>1000 THEN RAISE EXCEPTION 'AFIN_INVALID_REPORT'; END IF;
 SELECT name INTO _group_name FROM public.groups WHERE id=p_group;
 IF p_message IS NOT NULL THEN
  SELECT user_id,content INTO _target,_snapshot FROM public.messages WHERE id=p_message AND group_id=p_group AND NOT is_system AND removed_at IS NULL;
  IF NOT FOUND THEN RAISE EXCEPTION 'AFIN_MESSAGE_NOT_REPORTABLE'; END IF;
  IF p_target IS DISTINCT FROM _target THEN RAISE EXCEPTION 'AFIN_REPORT_TARGET_MISMATCH'; END IF;
 ELSE
  _target:=p_target;
  IF _target IS NULL OR NOT EXISTS(SELECT 1 FROM public.group_members WHERE group_id=p_group AND user_id=_target) THEN RAISE EXCEPTION 'AFIN_USER_NOT_IN_GROUP'; END IF;
 END IF;
 IF _target=_uid THEN RAISE EXCEPTION 'AFIN_SELF_REPORT'; END IF;
 SELECT left(display_name,80) INTO _target_name FROM public.profiles WHERE id=_target;
 INSERT INTO private.safety_reports(reporter_id,target_id,group_id,message_id,group_name,target_name,message_snapshot,reason,details)
 VALUES(_uid,_target,p_group,p_message,_group_name,coalesce(_target_name,'Usuario eliminado'),_snapshot,p_reason,coalesce(p_details,'')) ON CONFLICT DO NOTHING RETURNING id INTO _id;
 IF _id IS NULL THEN SELECT id INTO _id FROM private.safety_reports WHERE reporter_id=_uid AND group_id=p_group AND status='open' AND
 ((p_message IS NOT NULL AND message_id=p_message) OR (p_message IS NULL AND message_id IS NULL AND target_id=_target)); END IF;
 RETURN _id;
END;
$$;
CREATE FUNCTION public.report_user(p_group uuid,p_target uuid,p_message uuid,p_reason text,p_details text) RETURNS uuid LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.report_user(p_group,p_target,p_message,p_reason,p_details) $$;
REVOKE ALL ON FUNCTION private.report_user(uuid,uuid,uuid,text,text),public.report_user(uuid,uuid,uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.report_user(uuid,uuid,uuid,text,text),public.report_user(uuid,uuid,uuid,text,text) TO authenticated;

CREATE FUNCTION private.my_safety_reports() RETURNS TABLE(id uuid,group_name text,reason text,status text,created_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.id,r.group_name,r.reason,r.status,r.created_at FROM private.safety_reports r WHERE r.reporter_id=(select auth.uid()) ORDER BY r.created_at DESC,r.id LIMIT 100
$$;
CREATE FUNCTION public.my_safety_reports() RETURNS TABLE(id uuid,group_name text,reason text,status text,created_at timestamptz) LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM private.my_safety_reports() $$;
REVOKE ALL ON FUNCTION private.my_safety_reports(),public.my_safety_reports() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.my_safety_reports(),public.my_safety_reports() TO authenticated;
CREATE FUNCTION private.moderation_reports(p_status text,p_offset integer) RETURNS TABLE(id uuid,target_id uuid,group_id uuid,message_id uuid,group_name text,target_name text,message_snapshot text,reason text,details text,status text,created_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT r.id,r.target_id,r.group_id,r.message_id,r.group_name,r.target_name,r.message_snapshot,r.reason,r.details,r.status,r.created_at FROM private.safety_reports r
 WHERE private.can_moderate_group(r.group_id) AND (r.target_id IS DISTINCT FROM (select auth.uid()) OR EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=(select auth.uid())))
 AND (p_status='all' OR r.status=p_status) ORDER BY r.created_at DESC,r.id LIMIT 50 OFFSET greatest(coalesce(p_offset,0),0)
$$;
CREATE FUNCTION public.moderation_reports(p_status text,p_offset integer) RETURNS TABLE(id uuid,target_id uuid,group_id uuid,message_id uuid,group_name text,target_name text,message_snapshot text,reason text,details text,status text,created_at timestamptz)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM private.moderation_reports(p_status,p_offset) $$;
REVOKE ALL ON FUNCTION private.moderation_reports(text,integer),public.moderation_reports(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.moderation_reports(text,integer),public.moderation_reports(text,integer) TO authenticated;

CREATE FUNCTION private.review_safety_report(p_report uuid,p_action text,p_notes text) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE r private.safety_reports%ROWTYPE; _uid uuid:=(select auth.uid()); _interest uuid;
BEGIN
 IF _uid IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_AUTH_REQUIRED'; END IF;
 SELECT * INTO r FROM private.safety_reports WHERE id=p_report FOR UPDATE;
 IF NOT FOUND OR NOT private.can_moderate_group(r.group_id) OR
 (r.target_id=_uid AND NOT EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=_uid)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_MODERATION_FORBIDDEN'; END IF;
 IF r.status<>'open' THEN RAISE EXCEPTION 'AFIN_REPORT_ALREADY_REVIEWED'; END IF;
 IF p_action IS NULL OR p_action NOT IN('dismiss','remove_message','ban_member') OR length(coalesce(p_notes,''))>1000 THEN RAISE EXCEPTION 'AFIN_INVALID_ACTION'; END IF;
 IF p_action='remove_message' THEN
  IF r.message_id IS NULL THEN RAISE EXCEPTION 'AFIN_MESSAGE_GONE'; END IF;
  UPDATE public.messages SET content='Mensaje retirado por moderación',removed_at=now() WHERE id=r.message_id AND group_id=r.group_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'AFIN_MESSAGE_GONE'; END IF;
 ELSIF p_action='ban_member' THEN
  IF r.group_id IS NULL OR r.target_id IS NULL OR r.target_id=_uid OR EXISTS(SELECT 1 FROM private.group_creation_requests WHERE group_id=r.group_id AND user_id=r.target_id)
   OR EXISTS(SELECT 1 FROM private.app_moderators WHERE user_id=r.target_id) THEN RAISE EXCEPTION 'AFIN_CANNOT_BAN_CREATOR'; END IF;
  INSERT INTO private.group_bans(group_id,user_id,moderated_by) VALUES(r.group_id,r.target_id,_uid) ON CONFLICT(group_id,user_id) DO UPDATE SET moderated_by=excluded.moderated_by;
  SELECT interest_id INTO _interest FROM public.groups WHERE id=r.group_id;
  UPDATE public.user_interests SET reaction='pass',updated_at=now() WHERE user_id=r.target_id AND interest_id=_interest;
 END IF;
 UPDATE private.safety_reports SET status=CASE WHEN p_action='dismiss' THEN 'dismissed' ELSE 'actioned' END WHERE id=p_report;
 INSERT INTO private.moderation_actions(report_id,group_id,target_id,moderator_id,action,notes) VALUES(p_report,r.group_id,r.target_id,_uid,p_action,coalesce(p_notes,''));
 RETURN true;
END;
$$;
CREATE FUNCTION public.review_safety_report(p_report uuid,p_action text,p_notes text) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.review_safety_report(p_report,p_action,p_notes) $$;
REVOKE ALL ON FUNCTION private.review_safety_report(uuid,text,text),public.review_safety_report(uuid,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.review_safety_report(uuid,text,text),public.review_safety_report(uuid,text,text) TO authenticated;

-- Retain reaction-owned membership and quotas when a trusted moderation ban forces a pass.
CREATE OR REPLACE FUNCTION public.enforce_group_plan_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _limit integer;
  _used integer;
BEGIN
  -- BEFORE triggers run before the RLS WITH CHECK. Reject spoofed owners before
  -- reading a subscription or counting slots, so quota errors cannot probe peers.
  IF current_setting('role', true) IN ('authenticated', 'anon')
     AND NEW.user_id IS DISTINCT FROM (SELECT auth.uid())
     AND NOT (NEW.reaction='pass' AND EXISTS(
       SELECT 1 FROM private.group_bans b JOIN public.groups g ON g.id=b.group_id
       WHERE b.user_id=NEW.user_id AND g.interest_id=NEW.interest_id AND b.moderated_by=(select auth.uid())
     )) THEN
    RAISE EXCEPTION USING ERRCODE = '42501', MESSAGE = 'Reaction owner mismatch';
  END IF;
  IF TG_OP = 'UPDATE' AND
     (OLD.user_id IS DISTINCT FROM NEW.user_id OR OLD.interest_id IS DISTINCT FROM NEW.interest_id) THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'AFIN_IMMUTABLE_REACTION_KEY';
  END IF;

  -- Serialise decisions across different interests for the same user, including passes.
  -- The two-key namespace is separate from the existing single-key interest lock.
  PERFORM pg_advisory_xact_lock(187692, hashtext(NEW.user_id::text));
  IF NEW.reaction <> 'like' THEN RETURN NEW; END IF;
  IF EXISTS(SELECT 1 FROM private.group_bans b JOIN public.groups g ON g.id=b.group_id
    WHERE b.user_id=NEW.user_id AND g.interest_id=NEW.interest_id) THEN
    RAISE EXCEPTION 'AFIN_GROUP_BANNED';
  END IF;

  -- An idempotent like consumes no additional slot, even after a downgrade.
  IF EXISTS (SELECT 1 FROM public.user_interests
             WHERE user_id = NEW.user_id AND interest_id = NEW.interest_id AND reaction = 'like') THEN
    RETURN NEW;
  END IF;

  SELECT CASE WHEN status = 'active' AND plan = 'premium' THEN NULL
              WHEN status = 'active' AND plan = 'pro' THEN 5 ELSE 3 END
    INTO _limit FROM public.account_subscriptions WHERE user_id = NEW.user_id;
  IF NOT FOUND THEN _limit := 3; END IF;
  IF _limit IS NULL THEN RETURN NEW; END IF;

  SELECT count(*) INTO _used FROM public.user_interests
    WHERE user_id = NEW.user_id AND reaction = 'like';
  IF _used >= _limit THEN
    RAISE EXCEPTION USING ERRCODE = 'P0001', MESSAGE = 'AFIN_GROUP_LIMIT';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.enforce_group_plan_limit() FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.group_moderation_access(p_group uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT private.can_moderate_group(p_group) $$;
REVOKE ALL ON FUNCTION public.group_moderation_access(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.can_moderate_group(uuid),public.group_moderation_access(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.location_interest_matches()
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
    WHERE (select auth.uid()) IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.user_blocks b WHERE b.blocker_id=(select auth.uid()) AND b.blocked_id=p.user_id)
  )
  SELECT ui.interest_id,
    count(*) FILTER (WHERE p.is_local)::integer,
    count(*) FILTER (WHERE p.is_online)::integer
  FROM peers p JOIN public.user_interests ui ON ui.user_id = p.user_id AND ui.reaction = 'like'
  WHERE p.is_local OR p.is_online
  GROUP BY ui.interest_id
$$;

CREATE INDEX moderation_actions_group_idx ON private.moderation_actions(group_id);
CREATE INDEX moderation_actions_target_idx ON private.moderation_actions(target_id);
CREATE FUNCTION private.moderation_bans(p_offset integer) RETURNS TABLE(group_id uuid,user_id uuid,group_name text,target_name text,created_at timestamptz)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT b.group_id,b.user_id,g.name,p.display_name,b.created_at FROM private.group_bans b JOIN public.groups g ON g.id=b.group_id JOIN public.profiles p ON p.id=b.user_id
 WHERE private.can_moderate_group(b.group_id) ORDER BY b.created_at DESC,b.group_id,b.user_id LIMIT 50 OFFSET greatest(coalesce(p_offset,0),0)
$$;
CREATE FUNCTION public.moderation_bans(p_offset integer) RETURNS TABLE(group_id uuid,user_id uuid,group_name text,target_name text,created_at timestamptz)
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM private.moderation_bans(p_offset) $$;
REVOKE ALL ON FUNCTION private.moderation_bans(integer),public.moderation_bans(integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.moderation_bans(integer),public.moderation_bans(integer) TO authenticated;
CREATE FUNCTION private.lift_group_ban(p_group uuid,p_target uuid) RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT private.can_moderate_group(p_group) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='AFIN_MODERATION_FORBIDDEN'; END IF;
 DELETE FROM private.group_bans WHERE group_id=p_group AND user_id=p_target;
 IF FOUND THEN INSERT INTO private.moderation_actions(group_id,target_id,moderator_id,action,notes) VALUES(p_group,p_target,(select auth.uid()),'lift_ban',''); END IF;
 RETURN true;
END;
$$;
CREATE FUNCTION public.lift_group_ban(p_group uuid,p_target uuid) RETURNS boolean LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT private.lift_group_ban(p_group,p_target) $$;
REVOKE ALL ON FUNCTION private.lift_group_ban(uuid,uuid),public.lift_group_ban(uuid,uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION private.lift_group_ban(uuid,uuid),public.lift_group_ban(uuid,uuid) TO authenticated;
