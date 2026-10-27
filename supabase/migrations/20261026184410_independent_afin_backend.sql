-- PROFILES
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL DEFAULT 'Anónimo',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Profiles visible to signed-in users" ON public.profiles FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Users update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'display_name', ''), NULLIF(NEW.raw_user_meta_data->>'full_name', ''), NULLIF(NEW.raw_user_meta_data->>'name', ''), split_part(NEW.email, '@', 1), 'Anónimo')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- INTERESTS
CREATE TABLE public.interests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  emoji text NOT NULL,
  category text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.interests TO authenticated;
GRANT ALL ON public.interests TO service_role;
ALTER TABLE public.interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Interests readable" ON public.interests FOR SELECT TO authenticated USING (true);

INSERT INTO public.interests (slug, name, emoji, category, description) VALUES
('senderismo','Senderismo','🥾','Aire libre','Rutas de montaña, picnics en la cima y planes de domingo.'),
('escalada','Escalada','🧗','Aire libre','Rocódromo entre semana, roca de verdad el finde.'),
('running','Running','🏃','Deporte','Quedadas para correr al amanecer o preparar tu primera carrera.'),
('yoga','Yoga','🧘','Bienestar','Respirar, estirar y desconectar en compañía.'),
('padel','Pádel','🎾','Deporte','Partidos de cuatro y piques sanos.'),
('ciclismo','Ciclismo','🚴','Deporte','Carretera, gravel o paseos tranquilos por la ciudad.'),
('fotografia','Fotografía','📷','Creatividad','Paseos fotográficos y críticas constructivas.'),
('ilustracion','Ilustración','🎨','Creatividad','Cuadernos, acuarelas y dibujo en cafeterías.'),
('escritura','Escritura','✍️','Creatividad','Relatos, poesía y talleres para compartir textos.'),
('ceramica','Cerámica','🏺','Creatividad','Barro, torno y tazas imperfectas.'),
('cocina','Cocina','🍳','Gastronomía','Recetas, cenas compartidas e intercambio de trucos.'),
('vino','Vino','🍷','Gastronomía','Catas, bodegas pequeñas y maridajes.'),
('cafe','Café de especialidad','☕','Gastronomía','Cafeterías nuevas, métodos de filtrado y tostadores.'),
('lectura','Club de lectura','📚','Cultura','Un libro al mes y una buena charla.'),
('cine','Cine','🎬','Cultura','Estrenos, clásicos y debates al salir de la sala.'),
('teatro','Teatro','🎭','Cultura','Funciones, impro y quien se atreva, a escena.'),
('conciertos','Conciertos','🎸','Música','Salas pequeñas, festivales y descubrir bandas.'),
('musica-tocar','Tocar música','🎹','Música','Jams, ensayos y montar algo juntos.'),
('videojuegos','Videojuegos','🎮','Ocio','Coop, competitivo o indies raros.'),
('juegos-mesa','Juegos de mesa','🎲','Ocio','Tardes de eurogames, rol y partidas largas.'),
('ajedrez','Ajedrez','♟️','Ocio','Partidas rápidas y aperturas para comentar.'),
('programacion','Programación','💻','Tecnología','Side projects, hackathons y aprender juntos.'),
('startups','Emprendimiento','🚀','Tecnología','Ideas, feedback honesto y networking real.'),
('ia','Inteligencia artificial','🤖','Tecnología','Herramientas, experimentos y debates sobre el futuro.'),
('plantas','Plantas','🪴','Hogar','Esquejes, huertos urbanos y salvar plantas moribundas.'),
('idiomas','Intercambio de idiomas','🗣️','Aprendizaje','Practicar idiomas tomando algo.'),
('viajes','Viajes','✈️','Aire libre','Escapadas, mochilas y compañeros de ruta.'),
('voluntariado','Voluntariado','🤝','Comunidad','Ayudar en tu barrio con más gente.'),
('mascotas','Perros y mascotas','🐕','Comunidad','Paseos caninos y quedadas en el parque.'),
('baile','Baile','💃','Música','Salsa, swing, bachata o lo que suene.');

-- USER INTERESTS (interactions)
CREATE TABLE public.user_interests (
  user_id uuid NOT NULL,
  interest_id uuid NOT NULL REFERENCES public.interests(id) ON DELETE CASCADE,
  reaction text NOT NULL CHECK (reaction IN ('like','pass')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, interest_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_interests TO authenticated;
GRANT ALL ON public.user_interests TO service_role;
ALTER TABLE public.user_interests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own interactions read" ON public.user_interests FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Own interactions insert" ON public.user_interests FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own interactions update" ON public.user_interests FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Own interactions delete" ON public.user_interests FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- GROUPS
CREATE TABLE public.groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  interest_id uuid NOT NULL UNIQUE REFERENCES public.interests(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.groups TO authenticated;
GRANT ALL ON public.groups TO service_role;
ALTER TABLE public.groups ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Groups readable" ON public.groups FOR SELECT TO authenticated USING (true);

CREATE TABLE public.group_members (
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (group_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.group_members TO authenticated;
GRANT ALL ON public.group_members TO service_role;
ALTER TABLE public.group_members ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.group_members WHERE group_id = _group_id AND user_id = _user_id)
$$;

CREATE POLICY "Members see co-members" ON public.group_members FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_group_member(group_id, auth.uid()));
CREATE POLICY "Users join groups" ON public.group_members FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users leave groups" ON public.group_members FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- MESSAGES
CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  user_id uuid,
  content text NOT NULL CHECK (char_length(content) BETWEEN 1 AND 2000),
  is_system boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read messages" ON public.messages FOR SELECT TO authenticated USING (public.is_group_member(group_id, auth.uid()));
CREATE POLICY "Members post messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND is_system = false AND public.is_group_member(group_id, auth.uid()));
CREATE INDEX messages_group_created_idx ON public.messages (group_id, created_at);
ALTER PUBLICATION supabase_realtime ADD TABLE public.messages;

-- GROUP FORMATION LOGIC
CREATE OR REPLACE FUNCTION public.group_threshold()
RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT 3 $$;

CREATE OR REPLACE FUNCTION public.handle_interest_reaction()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _group_id uuid;
  _likes integer;
  _interest public.interests%ROWTYPE;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.interest_id::text));
  SELECT id INTO _group_id FROM public.groups WHERE interest_id = NEW.interest_id;

  IF NEW.reaction = 'pass' THEN
    IF _group_id IS NOT NULL THEN
      DELETE FROM public.group_members WHERE group_id = _group_id AND user_id = NEW.user_id;
    END IF;
    RETURN NEW;
  END IF;

  IF _group_id IS NOT NULL THEN
    INSERT INTO public.group_members (group_id, user_id) VALUES (_group_id, NEW.user_id) ON CONFLICT DO NOTHING;
    RETURN NEW;
  END IF;

  SELECT count(*) INTO _likes FROM public.user_interests WHERE interest_id = NEW.interest_id AND reaction = 'like';
  IF _likes >= public.group_threshold() THEN
    SELECT * INTO _interest FROM public.interests WHERE id = NEW.interest_id;
    INSERT INTO public.groups (interest_id, name, description)
    VALUES (_interest.id, _interest.name, _interest.description)
    ON CONFLICT (interest_id) DO NOTHING
    RETURNING id INTO _group_id;
    IF _group_id IS NULL THEN
      SELECT id INTO _group_id FROM public.groups WHERE interest_id = NEW.interest_id;
    END IF;
    INSERT INTO public.group_members (group_id, user_id)
      SELECT _group_id, ui.user_id FROM public.user_interests ui
      WHERE ui.interest_id = NEW.interest_id AND ui.reaction = 'like'
    ON CONFLICT DO NOTHING;
    INSERT INTO public.messages (group_id, user_id, content, is_system)
    VALUES (_group_id, NULL, format('¡Nace el grupo! %s personas habéis coincidido en %s %s. Presentaos 👋', _likes, _interest.emoji, _interest.name), true);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_user_interest_change
AFTER INSERT OR UPDATE OF reaction ON public.user_interests
FOR EACH ROW EXECUTE FUNCTION public.handle_interest_reaction();

-- Aggregate counts without exposing who liked what
CREATE OR REPLACE FUNCTION public.interest_like_counts()
RETURNS TABLE (interest_id uuid, likes integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT i.id, COALESCE(count(ui.user_id) FILTER (WHERE ui.reaction = 'like'), 0)::integer
  FROM public.interests i
  LEFT JOIN public.user_interests ui ON ui.interest_id = i.id
  GROUP BY i.id
$$;

CREATE OR REPLACE FUNCTION public.group_member_counts()
RETURNS TABLE (group_id uuid, members integer)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT g.id, count(gm.user_id)::integer FROM public.groups g
  LEFT JOIN public.group_members gm ON gm.group_id = g.id GROUP BY g.id
$$;

REVOKE EXECUTE ON FUNCTION public.interest_like_counts() FROM anon, public;
REVOKE EXECUTE ON FUNCTION public.group_member_counts() FROM anon, public;
GRANT EXECUTE ON FUNCTION public.interest_like_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.group_member_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_group_member(uuid, uuid) TO authenticated;

INSERT INTO public.interests (slug, name, emoji, category, description) VALUES
('simulacion-f1', 'Simulación de F1', '🏎️', 'Simracing', 'Monoplazas, estrategia de neumáticos y carreras a rueda con gente que vive la Fórmula 1 al volante.'),
('simulacion-gt3', 'Simulación GT3', '🏁', 'Simracing', 'Coches GT3, resistencia y cambios de piloto: para quien disfruta de las carreras largas y el pique limpio.'),
('simulacion-turismos', 'Simulación Turismos', '🚗', 'Simracing', 'Turismos, contacto controlado y circuitos cortos: carreras intensas donde cada curva cuenta.') ON CONFLICT (slug) DO NOTHING;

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

-- Enforce the database-owned membership workflow.
DROP POLICY "Users join groups" ON public.group_members;
DROP POLICY "Users leave groups" ON public.group_members;
REVOKE INSERT, UPDATE, DELETE ON public.group_members FROM authenticated;
DROP POLICY "Own interactions delete" ON public.user_interests;
CREATE POLICY "Users delete only passes" ON public.user_interests FOR DELETE TO authenticated
  USING ((SELECT auth.uid()) = user_id AND reaction = 'pass');

ALTER TABLE public.user_interests ADD CONSTRAINT user_interests_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.group_members ADD CONSTRAINT group_members_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.messages ADD CONSTRAINT messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX user_interests_interest_reaction_idx ON public.user_interests(interest_id, reaction);
CREATE INDEX group_members_user_group_idx ON public.group_members(user_id, group_id);
CREATE INDEX messages_user_id_idx ON public.messages(user_id);

-- Internal lookups must not allow callers to probe another user's memberships.
CREATE OR REPLACE FUNCTION public.is_group_member(_group_id uuid, _user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _user_id = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.group_members WHERE group_id = _group_id AND user_id = _user_id
  )
$$;
CREATE OR REPLACE FUNCTION public.shares_group_with(_viewer uuid, _other uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT _viewer = (SELECT auth.uid()) AND EXISTS (
    SELECT 1 FROM public.group_members a JOIN public.group_members b ON b.group_id = a.group_id
    WHERE a.user_id = _viewer AND b.user_id = _other
  )
$$;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_interest_reaction() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.initialize_free_subscription() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_group_member(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.shares_group_with(uuid,uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.group_threshold() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.group_threshold() TO authenticated;
