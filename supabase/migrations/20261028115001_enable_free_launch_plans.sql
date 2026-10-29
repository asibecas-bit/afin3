-- A server-controlled launch offer, distinct from any future billing integration.
CREATE TABLE private.launch_plan_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT true
);
ALTER TABLE private.launch_plan_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.launch_plan_settings FROM PUBLIC, anon, authenticated;
INSERT INTO private.launch_plan_settings(singleton,enabled) VALUES(true,true);
ALTER TABLE public.account_subscriptions ADD COLUMN access_source text NOT NULL DEFAULT 'standard'
  CHECK (access_source IN ('standard','launch'));

CREATE FUNCTION public.launch_plans_available() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT coalesce((SELECT enabled FROM private.launch_plan_settings WHERE singleton),false);
$$;
REVOKE ALL ON FUNCTION public.launch_plans_available() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.launch_plans_available() TO anon, authenticated;

CREATE FUNCTION public.choose_free_launch_plan(p_plan text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  viewer uuid := (select auth.uid());
  available boolean;
  used integer;
  max_groups integer;
BEGIN
  IF viewer IS NULL THEN RAISE EXCEPTION 'AFIN_AUTH_REQUIRED'; END IF;
  IF p_plan IS NULL OR p_plan NOT IN ('free','pro','premium') THEN
    RAISE EXCEPTION 'AFIN_INVALID_PLAN';
  END IF;
  -- Same lock used by quota checks, serializing plan changes and group joins.
  PERFORM pg_advisory_xact_lock(187692,hashtext(viewer::text));
  SELECT enabled INTO available FROM private.launch_plan_settings WHERE singleton FOR SHARE;
  IF available IS DISTINCT FROM true THEN RAISE EXCEPTION 'AFIN_LAUNCH_CLOSED'; END IF;
  max_groups := CASE p_plan WHEN 'free' THEN 3 WHEN 'pro' THEN 5 ELSE NULL END;
  SELECT count(*) INTO used FROM public.user_interests WHERE user_id=viewer AND reaction='like';
  IF max_groups IS NOT NULL AND used>max_groups THEN RAISE EXCEPTION 'AFIN_PLAN_TOO_SMALL'; END IF;
  INSERT INTO public.account_subscriptions(user_id,plan,status,access_source)
    VALUES(viewer,p_plan,'active','launch')
    ON CONFLICT(user_id) DO UPDATE SET plan=excluded.plan,status='active',access_source='launch',updated_at=now();
  RETURN p_plan;
END;
$$;
REVOKE ALL ON FUNCTION public.choose_free_launch_plan(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.choose_free_launch_plan(text) TO authenticated;
