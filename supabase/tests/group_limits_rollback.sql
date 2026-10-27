BEGIN;
DO $qa$
DECLARE
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); c uuid := gen_random_uuid();
  topics uuid[]; n integer; idx integer;
BEGIN
  INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES
    (a,'qa-'||a||'@example.invalid','{"plan":"premium"}'),
    (b,'qa-'||b||'@example.invalid','{}'),
    (c,'qa-'||c||'@example.invalid','{}');
  -- Private QA topics avoid counting or joining any existing real group.
  FOR idx IN 1..7 LOOP
    topics[idx] := gen_random_uuid();
    INSERT INTO public.interests(id,slug,name,emoji,category,description)
      VALUES(topics[idx],'qa-'||topics[idx],'QA quota','🧪','QA','Rolled back');
  END LOOP;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[1],'like');
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[1],'like')
    ON CONFLICT(user_id,interest_id) DO UPDATE SET reaction=excluded.reaction;
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[2],'like'),(a,topics[3],'like');
  BEGIN
    INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[4],'like');
    RAISE EXCEPTION 'Free quota bypassed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'AFIN_GROUP_LIMIT' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub',b::text,true);
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(b,topics[1],'like');
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  BEGIN
    INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(b,topics[2],'like');
    RAISE EXCEPTION 'Spoofed owner was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM <> 'Reaction owner mismatch' THEN RAISE; END IF;
  END;
  PERFORM set_config('request.jwt.claim.sub',c::text,true);
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(c,topics[1],'like');
  SELECT count(*) INTO n FROM public.group_members WHERE group_id IN
    (SELECT id FROM public.groups WHERE interest_id=topics[1]);
  IF n<>3 THEN RAISE EXCEPTION 'Formation membership failed'; END IF;
  PERFORM set_config('request.jwt.claim.sub',a::text,true);
  UPDATE public.user_interests SET reaction='pass' WHERE user_id=a AND interest_id=topics[1];
  SELECT count(*) INTO n FROM public.group_members WHERE user_id=a;
  IF n<>0 THEN RAISE EXCEPTION 'Leaving did not release membership'; END IF;
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[4],'like');
  BEGIN
    UPDATE public.user_interests SET interest_id=topics[7] WHERE user_id=a AND interest_id=topics[4];
    RAISE EXCEPTION 'Reaction key could move';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'AFIN_IMMUTABLE_REACTION_KEY' THEN RAISE; END IF;
  END;
  RESET ROLE;
  UPDATE public.account_subscriptions SET plan='pro' WHERE user_id=a;
  SET LOCAL ROLE authenticated;
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[5],'like'),(a,topics[6],'like');
  BEGIN
    INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[7],'like');
    RAISE EXCEPTION 'Pro quota bypassed';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'AFIN_GROUP_LIMIT' THEN RAISE; END IF;
  END;
  BEGIN
    UPDATE public.account_subscriptions SET plan='premium' WHERE user_id=a;
    RAISE EXCEPTION 'Client could upgrade itself';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  UPDATE public.account_subscriptions SET plan='premium' WHERE user_id=a;
  SET LOCAL ROLE authenticated;
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[7],'like');
  INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[1],'like')
    ON CONFLICT(user_id,interest_id) DO UPDATE SET reaction=excluded.reaction;
  SELECT count(*) INTO n FROM public.user_interests WHERE user_id=a AND reaction='like';
  IF n<>7 THEN RAISE EXCEPTION 'Premium unexpectedly capped'; END IF;
  RESET ROLE;
  UPDATE public.account_subscriptions SET status='past_due' WHERE user_id=a;
  SET LOCAL ROLE authenticated;
  UPDATE public.user_interests SET reaction='pass' WHERE user_id=a AND interest_id=topics[7];
  BEGIN
    INSERT INTO public.user_interests(user_id,interest_id,reaction) VALUES(a,topics[7],'like')
      ON CONFLICT(user_id,interest_id) DO UPDATE SET reaction=excluded.reaction;
    RAISE EXCEPTION 'Inactive paid plan could rejoin';
  EXCEPTION WHEN raise_exception THEN
    IF SQLERRM <> 'AFIN_GROUP_LIMIT' THEN RAISE; END IF;
  END;
  RESET ROLE;
END
$qa$;
ROLLBACK;
SELECT 'Passed: free 3, Pro 5, Premium unlimited, inactive fallback, slot release, automatic formation, immutable reactions and plan write denial; all QA changes rolled back' AS verification;
