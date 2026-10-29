CREATE OR REPLACE FUNCTION public.shares_group_with(_viewer uuid, _other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.group_members a
    JOIN public.group_members b ON b.group_id = a.group_id
    WHERE a.user_id = _viewer AND b.user_id = _other
  )
$$;
REVOKE EXECUTE ON FUNCTION public.shares_group_with(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.shares_group_with(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Profiles visible to signed-in users" ON public.profiles;
CREATE POLICY "Profiles visible to self and group co-members" ON public.profiles
  FOR SELECT TO authenticated
  USING (auth.uid() = id OR public.shares_group_with(auth.uid(), id));
