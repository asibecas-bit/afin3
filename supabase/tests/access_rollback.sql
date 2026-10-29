BEGIN;
DO $qa$
DECLARE
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid();
  c uuid := gen_random_uuid(); outsider uuid := gen_random_uuid();
  topic uuid; gid uuid; n integer;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
    (a, 'qa-' || a || '@example.invalid', '{"display_name":"QA A","plan":"premium"}'),
    (b, 'qa-' || b || '@example.invalid', '{"display_name":"QA B"}'),
    (c, 'qa-' || c || '@example.invalid', '{"display_name":"QA C"}'),
    (outsider, 'qa-' || outsider || '@example.invalid', '{"display_name":"QA outsider"}');
  SELECT id INTO topic FROM public.interests WHERE slug='simulacion-f1';
  IF topic IS NULL THEN RAISE EXCEPTION 'Missing simracing seed'; END IF;
  PERFORM set_config('request.jwt.claim.sub', a::text, true);
  SET LOCAL ROLE authenticated;
  SELECT count(*) INTO n FROM public.profiles;
  IF n <> 1 THEN RAISE EXCEPTION 'Profile isolation failed'; END IF;
  SELECT count(*) INTO n FROM public.account_subscriptions WHERE plan='free';
  IF n <> 1 THEN RAISE EXCEPTION 'Free signup default or isolation failed'; END IF;
  BEGIN
    UPDATE public.account_subscriptions SET plan='premium' WHERE user_id=a;
    RAISE EXCEPTION 'Subscription write was incorrectly allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public.user_interests(user_id, interest_id, reaction) VALUES (a,topic,'like');
  PERFORM set_config('request.jwt.claim.sub', b::text, true);
  INSERT INTO public.user_interests(user_id, interest_id, reaction) VALUES (b,topic,'like');
  PERFORM set_config('request.jwt.claim.sub', c::text, true);
  INSERT INTO public.user_interests(user_id, interest_id, reaction) VALUES (c,topic,'like');
  SELECT id INTO gid FROM public.groups WHERE interest_id=topic;
  IF gid IS NULL THEN RAISE EXCEPTION 'Group was not formed at threshold'; END IF;
  SELECT count(*) INTO n FROM public.group_members WHERE group_id=gid;
  IF n<>3 THEN RAISE EXCEPTION 'Automatic membership failed'; END IF;
  INSERT INTO public.messages(group_id,user_id,content) VALUES(gid,c,'QA rollback message');
  PERFORM set_config('request.jwt.claim.sub', outsider::text, true);
  SELECT count(*) INTO n FROM public.profiles;
  IF n<>1 THEN RAISE EXCEPTION 'Outsider can read profiles'; END IF;
  SELECT count(*) INTO n FROM public.messages WHERE group_id=gid;
  IF n<>0 THEN RAISE EXCEPTION 'Outsider can read chat'; END IF;
  BEGIN
    INSERT INTO public.group_members(group_id,user_id) VALUES(gid,outsider);
    RAISE EXCEPTION 'Direct membership bypass was allowed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.messages(group_id,user_id,content) VALUES(gid,outsider,'blocked');
    RAISE EXCEPTION 'Outsider can write chat';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', c::text, true);
  UPDATE public.user_interests SET reaction='pass' WHERE user_id=c AND interest_id=topic;
  SELECT count(*) INTO n FROM public.group_members WHERE user_id=c AND group_id=gid;
  IF n<>0 THEN RAISE EXCEPTION 'Leaving group failed'; END IF;
  RESET ROLE;
END
$qa$;
ROLLBACK;
SELECT 'Passed: signup triggers, free default, subscription permissions, profile privacy, group formation, chat privacy, direct membership denial and leaving; all QA records rolled back' AS verification;
