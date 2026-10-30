import { useState } from "react";
import { Alert, Image, Text, View } from "react-native";
import { router } from "expo-router";
import * as Crypto from "expo-crypto";
import { useQueryClient } from "@tanstack/react-query";
import { useUser } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { supabase } from "../../lib/supabase";
import { pickPhoto, uploadPhoto } from "../../lib/photos";
import { errorMessage } from "../../lib/api";
import { validGroup } from "../../lib/validation";
import { Page, Card, Field, Btn, s } from "../../components/ui";
export default function Create() {
  const user = useUser();
  const { t } = useI18n();
  const qc = useQueryClient();
  const [request] = useState(() => Crypto.randomUUID());
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("");
  const [privateGroup, setPrivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [photo, setPhoto] = useState<Awaited<ReturnType<typeof pickPhoto>>>(null);
  const [uploaded, setUploaded] = useState<string | null>(null);
  async function choosePhoto() {
    try {
      const p = await pickPhoto();
      if (p) setPhoto(p);
    } catch {
      Alert.alert(
        t("No se pudo preparar la foto."),
        t("Elige una foto de hasta 8 MB y permite el acceso a tus imágenes."),
      );
    }
  }
  async function create() {
    if (busy) return;
    if (!validGroup(name, description, category))
      return Alert.alert(
        t("Revisa los datos del grupo"),
        t("Nombre: 3–80 caracteres. Descripción: 10–500. Categoría: 2–40."),
      );
    setBusy(true);
    setLocked(true);
    try {
      let path = uploaded;
      if (photo && !path) {
        const expected = `${user.id}/${request}.webp`;
        const found = await supabase.storage
          .from("group-icons")
          .list(user.id, { search: request + ".webp", limit: 100 });
        if (found.error) throw found.error;
        path = found.data.some((x) => x.name === request + ".webp")
          ? expected
          : await uploadPhoto("group-icons", user.id, photo.bytes, request);
        setUploaded(path);
      }
      const r = await supabase.rpc("create_group_with_options", {
        p_request_id: request,
        p_name: name.trim(),
        p_description: description.trim(),
        p_category: category.trim(),
        p_mode: "online",
        p_country_code: null,
        p_region: null,
        p_city: null,
        p_visibility: privateGroup ? "private" : "public",
        p_icon_path: path,
      });
      if (r.error) throw r.error;
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["mine"] }),
        qc.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
      router.replace({ pathname: "/(app)/group/[id]", params: { id: r.data } });
    } catch (e) {
      Alert.alert(t("No se pudo crear el grupo"), t(errorMessage(e)));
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
      <Text style={s.title}>{t("Crear grupo")}</Text>
      <Text style={s.muted}>
        {t("Esta primera versión móvil crea grupos online. Para indicar una zona, utiliza la web.")}
      </Text>
      <Card>
        <Field
          label={t("Nombre del grupo")}
          value={name}
          onChangeText={setName}
          editable={!locked}
          maxLength={80}
        />
        <Field
          label={t("Descripción")}
          value={description}
          onChangeText={setDescription}
          editable={!locked}
          multiline
          maxLength={500}
        />
        <Field
          label={t("Categoría")}
          value={category}
          onChangeText={setCategory}
          editable={!locked}
          maxLength={40}
        />
        <View style={s.row}>
          <Btn
            label={t("Público")}
            secondary={privateGroup}
            disabled={locked}
            onPress={() => setPrivate(false)}
          />
          <Btn
            label={t("Privado")}
            secondary={!privateGroup}
            disabled={locked}
            onPress={() => setPrivate(true)}
          />
        </View>
        <Text style={s.muted}>
          {t(
            privateGroup
              ? "El grupo solo será visible para sus miembros y su administrador. Se entra por invitación."
              : "Las personas registradas podrán descubrir el grupo y unirse.",
          )}
        </Text>
        {photo && (
          <Image
            source={{ uri: photo.uri }}
            style={{ width: 90, height: 90, borderRadius: 24 }}
            accessibilityLabel={t("Icono del grupo")}
          />
        )}
        <Btn
          label={t("Elegir icono del grupo")}
          secondary
          disabled={locked || busy}
          onPress={choosePhoto}
        />
        <Btn
          label={busy ? t("Cargando…") : t(locked ? "Reintentar" : "Crear grupo")}
          onPress={create}
          disabled={busy}
        />
        {locked && !busy && (
          <Text style={s.small}>
            {t(
              "Reintenta con los mismos datos para evitar duplicados. Para empezar de nuevo, vuelve atrás.",
            )}
          </Text>
        )}
      </Card>
    </Page>
  );
}
