import { useState } from "react";
import { Alert, Linking, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Redirect } from "expo-router";
import { supabase, SITE_URL } from "../lib/supabase";
import { useSession } from "../lib/session";
import { useI18n } from "../lib/i18n";
import { errorMessage } from "../lib/api";
import { Page, Card, Field, Btn, Busy, s } from "../components/ui";
export default function Auth() {
  const { session, loading } = useSession();
  const { t, language, setLanguage } = useI18n();
  const [mode, setMode] = useState<"signin" | "signup" | "confirm">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [adult, setAdult] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit() {
    setError("");
    if (!email.trim() || !email.includes("@")) return setError(t("Escribe un correo válido."));
    if (mode === "signup" && (!adult || name.trim().length < 2 || password.length < 8))
      return setError(
        t(
          "Completa tu nombre, una contraseña de al menos 8 caracteres y confirma que tienes 18 años o más.",
        ),
      );
    setBusy(true);
    try {
      if (mode === "confirm") {
        if (!/^\d{8}$/.test(code)) throw new Error("code");
        const r = await supabase.auth.verifyOtp({
          email: email.trim(),
          token: code,
          type: "email",
        });
        if (r.error || !r.data.session) throw r.error ?? new Error("code");
        setCode("");
      } else if (mode === "signup") {
        const r = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim() }, emailRedirectTo: SITE_URL + "/auth" },
        });
        if (r.error) throw r.error;
        setPassword("");
        if (!r.data.session) setMode("confirm");
      } else {
        const r = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (r.error) {
          if (r.error.code === "email_not_confirmed") setMode("confirm");
          throw r.error;
        }
      }
    } catch (e) {
      setError(
        mode === "confirm"
          ? t("El código no es válido o ha caducado. Solicita uno nuevo.")
          : t(errorMessage(e)),
      );
    } finally {
      setBusy(false);
    }
  }
  async function resend() {
    if (!email.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await supabase.auth.resend({
        type: "signup",
        email: email.trim(),
        options: { emailRedirectTo: SITE_URL + "/auth" },
      });
      if (r.error) throw r.error;
      Alert.alert(t("Revisa tu correo"), t("Utiliza el último código de ocho cifras que recibas."));
    } catch (e) {
      setError(t(errorMessage(e)));
    } finally {
      setBusy(false);
    }
  }
  if (loading) return <Busy />;
  if (session) return <Redirect href="/(app)/discover" />;
  return (
    <SafeAreaView style={s.page}>
      <Page>
        <View style={{ paddingVertical: 24 }}>
          <Text style={[s.title, { fontSize: 48 }]}>
            afin<Text style={{ fontSize: 64 }}>3</Text>
          </Text>
          <Text style={s.muted}>{t("Encuentra tu gente")}</Text>
        </View>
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
          <Text style={s.h2}>
            {t(
              mode === "signup"
                ? "Únete a afin3"
                : mode === "confirm"
                  ? "Confirma tu correo"
                  : "Hola de nuevo",
            )}
          </Text>
          <Field
            label={t("Correo electrónico")}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          {mode === "signup" && (
            <Field
              label={t("Nombre de usuario")}
              value={name}
              onChangeText={setName}
              maxLength={80}
              autoComplete="nickname"
            />
          )}
          {mode !== "confirm" ? (
            <Field
              label={t("Contraseña")}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
            />
          ) : (
            <>
              <Text style={s.muted}>
                {t("Introduce el código de ocho cifras que recibiste por correo.")}
              </Text>
              <Field
                label={t("Código de confirmación")}
                value={code}
                onChangeText={(v) => setCode(v.replace(/\D/g, "").slice(0, 8))}
                keyboardType="number-pad"
                autoComplete="one-time-code"
                maxLength={8}
              />
            </>
          )}
          {mode === "signup" && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: adult }}
              onPress={() => setAdult(!adult)}
              style={s.row}
            >
              <Text style={s.text}>
                {adult ? "☑" : "☐"} {t("Confirmo que tengo 18 años o más.")}
              </Text>
            </Pressable>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
          )}
          <Btn
            label={
              busy
                ? t("Cargando…")
                : t(
                    mode === "signup"
                      ? "Crear cuenta"
                      : mode === "confirm"
                        ? "Confirmar correo"
                        : "Entrar",
                  )
            }
            disabled={busy}
            onPress={submit}
          />
          {mode === "confirm" && (
            <Btn
              label={t("Reenviar código")}
              secondary
              disabled={busy || !email.trim()}
              onPress={resend}
            />
          )}
          <Btn
            label={t(mode === "signin" ? "Crear cuenta" : "Ya tengo cuenta")}
            secondary
            disabled={busy}
            onPress={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError("");
              setCode("");
            }}
          />
          {mode !== "confirm" && (
            <Btn
              label={t("Tengo un código de confirmación")}
              secondary
              onPress={() => {
                setMode("confirm");
                setError("");
              }}
            />
          )}
          <Btn
            label={t("Recuperar contraseña")}
            secondary
            onPress={() => Linking.openURL(SITE_URL + "/recuperar")}
          />
        </Card>
        <Text style={s.small}>{t("afin3 es para mayores de 18 años.")}</Text>
        <View style={s.row}>
          <Btn
            label={t("Privacidad")}
            secondary
            onPress={() => Linking.openURL(SITE_URL + "/privacidad")}
          />
          <Btn
            label={t("Normas")}
            secondary
            onPress={() => Linking.openURL(SITE_URL + "/normas")}
          />
        </View>
      </Page>
    </SafeAreaView>
  );
}
