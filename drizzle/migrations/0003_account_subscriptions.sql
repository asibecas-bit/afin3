-- Run once using the database migration owner. No paid access is assigned by signup metadata.
CREATE TABLE public.account_subscriptions (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'premium')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'past_due', 'canceled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.account_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_subscriptions FROM anon, authenticated;
GRANT SELECT ON public.account_subscriptions TO authenticated;
GRANT ALL ON public.account_subscriptions TO service_role;
CREATE POLICY "Users read own subscription"
  ON public.account_subscriptions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE FUNCTION public.initialize_free_subscription()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.account_subscriptions (user_id, plan, status)
  VALUES (NEW.id, 'free', 'active') ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.initialize_free_subscription() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER initialize_account_subscription
AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.initialize_free_subscription();
INSERT INTO public.account_subscriptions (user_id)
SELECT id FROM auth.users ON CONFLICT (user_id) DO NOTHING;
