import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { profileOptions, profileLabels, type Introduction } from "../../shared/profile";
import { useUser } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { supabase, SITE_URL } from "../../lib/supabase";
import { myState, errorMessage } from "../../lib/api";
import { pickPhoto, changeAvatar, retirePhoto } from "../../lib/photos";
import { Photo } from "../../components/Photo";
import { Page, Card, Field, Btn, Busy, Failure, s } from "../../components/ui";
export default function Account() {
  const user = useUser();
  const { t, language, setLanguage } = useI18n();
  const qc = useQueryClient();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [cleanup, setCleanup] = useState<string | null>(null);
  const [intro, setIntro] = useState<Introduction>({
    looking_for: [],
    interest_tags: [],
    availability: [],
  });
  const mine = useQuery({
    queryKey: ["mine", user.id],
    queryFn: () => myState(user.id),
    refetchInterval: 15000,
  });
  const admin = useQuery({
    queryKey: ["admin", user.id],
    queryFn: async () => {
      const r = await supabase.rpc("admin_access");
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const offer = useQuery({
    queryKey: ["offer", user.id],
    queryFn: async () => {
      const r = await supabase.rpc("launch_plans_available");
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const profile = mine.data?.profile;
  useEffect(() => {
    if (profile) {
      setName(profile.display_name);
      setIntro({
        looking_for: profile.looking_for,
        interest_tags: profile.interest_tags,
        availability: profile.availability,
      });
    }
  }, [profile]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await qc.invalidateQueries({ queryKey: ["mine"] });
      await qc.invalidateQueries({ queryKey: ["photo"] });
    } catch (e) {
      Alert.alert(t("No se pudo guardar"), t(errorMessage(e)));
    } finally {
      setBusy(false);
    }
  }
  async function avatar(remove = false) {
    await run(async () => {
      const image = remove ? null : await pickPhoto();
      if (!remove && !image) return;
      setCleanup(await changeAvatar(user.id, image?.bytes ?? null));
    });
  }
  function toggle(key: keyof Introduction, value: string) {
    const values = intro[key];
    setIntro({
      ...intro,
      [key]: values.includes(value)
        ? values.filter((x) => x !== value)
        : values.length < Math.min(8, profileOptions[key].length)
          ? [...values, value]
          : values,
    });
  }
  if (mine.isPending) return <Busy />;
  if (!mine.data) return <Failure retry={() => mine.refetch()} />;
  const used = mine.data.reactions.filter((r) => r.reaction === "like").length;
  return (
    <Page onRefresh={() => mine.refetch()} refreshing={mine.isRefetching}>
      <Text style={s.title}>{t("Mi cuenta")}</Text>
      <View style={s.row}>
        {(["es", "ca", "en"] as const).map((l) => (
          <Btn
            key={l}
            label={l.toUpperCase()}
            secondary={language !== l}
            onPress={() => setLanguage(l)}
          />
        ))}
      </View>
      <Card>
        <View style={s.row}>
          <Photo bucket="profile-photos" path={profile?.avatar_path} label={name.slice(0, 2)} />
          <Text style={s.h2}>{profile?.display_name}</Text>
        </View>
        <Text style={s.small}>{user.email}</Text>
        <Btn label={t("Cambiar foto")} secondary disabled={busy} onPress={() => avatar()} />
        {profile?.avatar_path && (
          <Btn label={t("Quitar foto")} secondary disabled={busy} onPress={() => avatar(true)} />
        )}
        {cleanup && (
          <Btn
            label={t("Reintentar limpieza de la foto anterior")}
            secondary
            disabled={busy}
            onPress={() =>
              run(async () => {
                if (await retirePhoto(user.id, cleanup)) setCleanup(null);
                else throw new Error("cleanup");
              })
            }
          />
        )}
        <Field label={t("Nombre de usuario")} value={name} onChangeText={setName} maxLength={80} />
        {(Object.keys(profileOptions) as (keyof Introduction)[]).map((key) => (
          <View key={key} style={{ gap: 8 }}>
            <Text style={s.h2}>{t(profileLabels[key])}</Text>
            <Text style={s.small}>
              {t("Puedes marcar hasta {0}", Math.min(8, profileOptions[key].length))}
            </Text>
            {profileOptions[key].map((value) => (
              <Pressable
                key={value}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: intro[key].includes(value) }}
                onPress={() => toggle(key, value)}
                style={{ paddingVertical: 5 }}
              >
                <Text style={s.text}>
                  {intro[key].includes(value) ? "☑" : "☐"} {t(value)}
                </Text>
              </Pressable>
            ))}
          </View>
        ))}
        <Btn
          label={t("Guardar perfil")}
          disabled={busy || name.trim().length < 2}
          onPress={() =>
            run(async () => {
              const r = await supabase
                .from("profiles")
                .update({ display_name: name.trim(), ...intro })
                .eq("id", user.id)
                .select("id")
                .single();
              if (r.error) throw r.error;
              Alert.alert(t("Perfil guardado"));
            })
          }
        />
      </Card>
      <Card>
        <Text style={s.h2}>
          {t("Tu plan")}: {mine.data.subscription.plan}
        </Text>
        <Text style={s.text}>{t("{0} grupos apuntados", used)}</Text>
        {offer.data && (
          <>
            <Text style={s.muted}>
              {t("Planes gratuitos durante el lanzamiento. Sin cobros automáticos.")}
            </Text>
            <View style={s.row}>
              {(["free", "pro", "premium"] as const).map((plan) => (
                <Btn
                  key={plan}
                  label={plan === "free" ? "Free · 3" : plan === "pro" ? "Pro · 5" : "Premium · ∞"}
                  secondary={mine.data.subscription.plan !== plan}
                  disabled={busy}
                  onPress={() =>
                    run(async () => {
                      const r = await supabase.rpc("choose_free_launch_plan", { p_plan: plan });
                      if (r.error) throw r.error;
                    })
                  }
                />
              ))}
            </View>
          </>
        )}
      </Card>
      {admin.data && (
        <Btn label={t("Administración de afin3")} onPress={() => router.push("/(app)/admin")} />
      )}
      <Btn
        label={t("Notificaciones y seguridad en la web")}
        secondary
        onPress={() => Linking.openURL(SITE_URL + "/cuenta")}
      />
      <Btn
        label={t("Privacidad y eliminación de cuenta")}
        secondary
        onPress={() => Linking.openURL(SITE_URL + "/cuenta")}
      />
      <Btn
        label={t("Cerrar sesión")}
        disabled={busy}
        secondary
        onPress={() =>
          run(async () => {
            const r = await supabase.auth.signOut();
            if (r.error) throw r.error;
            qc.clear();
            router.replace("/auth");
          })
        }
      />
      <Text style={s.small}>afin3 · 0.1.0 · {t("Versión móvil de pruebas")}</Text>
    </Page>
  );
}
