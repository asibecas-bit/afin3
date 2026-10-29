-- Raise plan allowances without changing prices, subscriptions or existing memberships.
CREATE OR REPLACE FUNCTION public.enforce_group_plan_limit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _limit integer;
  _used integer;
BEGIN
  -- BEFORE triggers run before the RLS WITH CHECK. Reject spoofed owners before
  -- reading a subscription or counting slots, so quota errors cannot probe peers.
  IF current_setting('role', true) IN ('authenticated', 'anon')
     AND NEW.user_id IS DISTINCT FROM (SELECT auth.uid()) THEN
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
