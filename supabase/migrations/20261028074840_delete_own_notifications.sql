-- Inbox recipients may remove their own notices, never another user's.
-- Existing SELECT policies still apply to filtered DELETE queries.
GRANT DELETE ON public.notifications TO authenticated;
CREATE POLICY "Delete own notifications" ON public.notifications
  FOR DELETE TO authenticated
  USING (recipient_id = (select auth.uid()));
