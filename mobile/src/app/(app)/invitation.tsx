import { useState } from "react";
import { Alert, Text } from "react-native";
import { router } from "expo-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "../../lib/supabase";
import { useI18n } from "../../lib/i18n";
import { errorMessage } from "../../lib/api";
import { invitationToken } from "../../lib/validation";
import { Page, Card, Field, Btn, s } from "../../components/ui";
export default function Invitation() {
  const { t } = useI18n();
  const qc = useQueryClient();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  async function accept() {
    const token = invitationToken(value);
    if (!token) return Alert.alert(t("Invitación no válida"));
    setBusy(true);
    try {
      const r = await supabase.rpc("accept_group_invitation", { p_token: token });
      if (r.error) throw r.error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["mine"] }),
        qc.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
      setValue("");
      router.replace({ pathname: "/(app)/group/[id]", params: { id: r.data } });
    } catch (e) {
      Alert.alert(t("No se pudo entrar"), t(errorMessage(e)));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page>
      <Btn
        label={"‹ " + t("Mis grupos")}
        secondary
        onPress={() => router.replace("/(app)/groups")}
      />
      <Text style={s.title}>{t("Tengo una invitación")}</Text>
      <Card>
        <Text style={s.muted}>
          {t(
            "Pega el enlace privado que te ha enviado el administrador del grupo. Cada invitación permite entrar a una persona.",
          )}
        </Text>
        <Field
          label={t("Enlace de invitación")}
          value={value}
          onChangeText={setValue}
          autoCapitalize="none"
          autoCorrect={false}
        />
        <Btn label={t("Aceptar invitación")} disabled={busy || !value.trim()} onPress={accept} />
      </Card>
    </Page>
  );
}
