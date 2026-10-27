-- Group metadata is already a signed-in catalog. New-group notices may be read
-- before joining; message/activity notices still require current membership.
ALTER TABLE public.notifications DROP CONSTRAINT notifications_kind_check;
ALTER TABLE public.notifications ADD CONSTRAINT notifications_kind_check
  CHECK(kind IN ('group_created','group_ready','message','activity'));
DROP POLICY "Own current group notifications" ON public.notifications;
CREATE POLICY "Own permitted notifications" ON public.notifications FOR SELECT TO authenticated
  USING(recipient_id=(select auth.uid()) AND
    (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))));
DROP POLICY "Mark own notifications read" ON public.notifications;
CREATE POLICY "Mark own notifications read" ON public.notifications FOR UPDATE TO authenticated
  USING(recipient_id=(select auth.uid()) AND
    (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))))
  WITH CHECK(recipient_id=(select auth.uid()) AND
    (kind='group_created' OR public.is_group_member(group_id,(select auth.uid()))));

CREATE FUNCTION private.notify_new_group() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
    SELECT p.id,NEW.id,'group_created',NEW.id FROM public.profiles p
    WHERE p.id IS DISTINCT FROM (select auth.uid())
    ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.notify_new_group() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER notify_new_group AFTER INSERT ON public.groups
  FOR EACH ROW EXECUTE FUNCTION private.notify_new_group();

CREATE OR REPLACE FUNCTION private.notify_group_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF TG_OP='DELETE' THEN
    DELETE FROM public.notifications WHERE recipient_id=OLD.user_id AND group_id=OLD.group_id;
    RETURN OLD;
  END IF;
  -- Becoming a member replaces the catalog notice instead of sending two notices.
  DELETE FROM public.notifications WHERE recipient_id=NEW.user_id AND group_id=NEW.group_id AND kind='group_created';
  INSERT INTO public.notifications(recipient_id,group_id,kind,event_id)
    VALUES(NEW.user_id,NEW.group_id,'group_ready',NEW.group_id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END;
$$;
