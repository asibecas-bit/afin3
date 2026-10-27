CREATE TABLE public.activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  title text NOT NULL CHECK(length(btrim(title)) BETWEEN 3 AND 100),
  description text NOT NULL DEFAULT '' CHECK(length(description)<=1000),
  starts_at timestamptz NOT NULL,
  place text NOT NULL CHECK(length(btrim(place)) BETWEEN 2 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.activities FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.activities TO authenticated;
GRANT ALL ON public.activities TO service_role;
CREATE POLICY "Members read activities" ON public.activities FOR SELECT TO authenticated
  USING (public.is_group_member(group_id,(select auth.uid())));
CREATE POLICY "Members propose activities" ON public.activities FOR INSERT TO authenticated
  WITH CHECK (created_by=(select auth.uid()) AND public.is_group_member(group_id,(select auth.uid())));
CREATE INDEX activities_group_created_idx ON public.activities(group_id,created_at DESC,id DESC);
CREATE INDEX activities_created_by_idx ON public.activities(created_by);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('group_ready','message','activity')),
  event_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  read_at timestamptz,
  UNIQUE(recipient_id,kind,event_id)
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notifications FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE(read_at) ON public.notifications TO authenticated;
GRANT ALL ON public.notifications TO service_role;
CREATE POLICY "Own current group notifications" ON public.notifications FOR SELECT TO authenticated
  USING (recipient_id=(select auth.uid()) AND public.is_group_member(group_id,(select auth.uid())));
CREATE POLICY "Mark own notifications read" ON public.notifications FOR UPDATE TO authenticated
  USING (recipient_id=(select auth.uid()) AND public.is_group_member(group_id,(select auth.uid())))
  WITH CHECK (recipient_id=(select auth.uid()) AND public.is_group_member(group_id,(select auth.uid())));
CREATE INDEX notifications_recipient_created_idx ON public.notifications(recipient_id,created_at DESC,id DESC);
CREATE INDEX notifications_unread_idx ON public.notifications(recipient_id) WHERE read_at IS NULL;
CREATE INDEX notifications_group_idx ON public.notifications(group_id);

CREATE FUNCTION private.notify_group_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF TG_OP='DELETE' THEN
    DELETE FROM public.notifications WHERE recipient_id=OLD.user_id AND group_id=OLD.group_id;
    RETURN OLD;
  END IF;
  INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
    VALUES(NEW.user_id,NEW.group_id,'group_ready',NEW.group_id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.notify_group_membership() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_group_membership AFTER INSERT OR DELETE ON public.group_members
  FOR EACH ROW EXECUTE FUNCTION private.notify_group_membership();

CREATE FUNCTION private.notify_group_message() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NEW.is_system THEN RETURN NEW; END IF;
  INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
    SELECT gm.user_id,NEW.group_id,'message',NEW.id FROM public.group_members gm
    WHERE gm.group_id=NEW.group_id AND gm.user_id IS DISTINCT FROM NEW.user_id
    ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.notify_group_message() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_group_message AFTER INSERT ON public.messages
  FOR EACH ROW EXECUTE FUNCTION private.notify_group_message();

CREATE FUNCTION private.validate_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
BEGIN
  IF NEW.starts_at<=now() THEN RAISE EXCEPTION 'AFIN_ACTIVITY_PAST'; END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.validate_activity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER validate_activity BEFORE INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION private.validate_activity();
CREATE FUNCTION private.notify_group_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
    SELECT gm.user_id,NEW.group_id,'activity',NEW.id FROM public.group_members gm
    WHERE gm.group_id=NEW.group_id AND gm.user_id IS DISTINCT FROM NEW.created_by
    ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.notify_group_activity() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_group_activity AFTER INSERT ON public.activities
  FOR EACH ROW EXECUTE FUNCTION private.notify_group_activity();
ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
