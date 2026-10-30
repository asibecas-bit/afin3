import { useEffect, useState } from "react";
import { Alert, Linking, Pressable, Share, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "../../../lib/session";
import { useI18n } from "../../../lib/i18n";
import { supabase, SITE_URL } from "../../../lib/supabase";
import { groupData, react, errorMessage } from "../../../lib/api";
import { Page, Card, Field, Btn, Busy, Failure, s } from "../../../components/ui";
import { Photo } from "../../../components/Photo";
export default function Group() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const user = useUser();
  const { t, topic } = useI18n();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ["group", user.id, id],
    queryFn: () => groupData(id, user.id),
    refetchInterval: 15000,
  });
  const owner = useQuery({
    queryKey: ["owner", user.id, id],
    queryFn: async () => {
      const r = await supabase.rpc("group_invite_admin", { p_group: id });
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const creator = useQuery({
    queryKey: ["creator", user.id, id],
    queryFn: async () => {
      const r = await supabase.rpc("group_creator", { p_group: id });
      if (r.error) throw r.error;
      return r.data[0];
    },
  });
  useEffect(() => {
    if (!query.data?.isMember) return;
    const channel = supabase
      .channel("mobile-chat-" + id + "-" + user.id)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "messages", filter: "group_id=eq." + id },
        () => {
          void qc.invalidateQueries({ queryKey: ["group", user.id, id] });
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [id, user.id, query.data?.isMember, qc]);
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    try {
      await action();
      await Promise.all([
        query.refetch(),
        qc.invalidateQueries({ queryKey: ["mine"] }),
        qc.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
    } catch (e) {
      Alert.alert(t("No se pudo completar"), t(errorMessage(e)));
    } finally {
      setBusy(false);
    }
  }
  async function send() {
    const value = text.trim();
    if (!value) return;
    await run(async () => {
      const r = await supabase
        .from("messages")
        .insert({ group_id: id, user_id: user.id, content: value, is_system: false });
      if (r.error) throw r.error;
      setText("");
    });
  }
  async function invite() {
    await run(async () => {
      const r = await supabase.rpc("create_group_invitation", { p_group: id });
      if (r.error) throw r.error;
      const value = r.data as { token?: string };
      if (!value.token || !/[a-f0-9]{64}/.test(value.token)) throw new Error("invite");
      await Share.share({ message: `${SITE_URL}/invitacion?codigo=${value.token}` });
    });
  }
  function leave() {
    Alert.alert(t("Salir del grupo"), t("¿Quieres salir de este grupo?"), [
      { text: t("Cancelar"), style: "cancel" },
      {
        text: t("Salir"),
        style: "destructive",
        onPress: () =>
          run(async () => {
            await react(user.id, query.data!.group.interest_id, "pass");
            router.replace("/(app)/groups");
          }),
      },
    ]);
  }
  function messageMenu(target: string, message: string) {
    Alert.alert(t("Seguridad y convivencia"), undefined, [
      { text: t("Cancelar"), style: "cancel" },
      {
        text: t("Bloquear usuario"),
        style: "destructive",
        onPress: () =>
          run(async () => {
            const r = await supabase.rpc("set_user_block", { p_target: target, p_block: true });
            if (r.error) throw r.error;
          }),
      },
      {
        text: t("Denunciar mensaje"),
        style: "destructive",
        onPress: () =>
          Alert.alert(t("Denunciar mensaje"), t("Se enviará a revisión de moderación."), [
            { text: t("Cancelar"), style: "cancel" },
            {
              text: t("Enviar denuncia"),
              onPress: () =>
                run(async () => {
                  const r = await supabase.rpc("report_user", {
                    p_group: id,
                    p_target: target,
                    p_message: message,
                    p_reason: "other",
                    p_details: "",
                  });
                  if (r.error) throw r.error;
                  Alert.alert(t("Denuncia enviada"));
                }),
            },
          ]),
      },
    ]);
  }
  if (query.isPending) return <Busy />;
  if (!query.data) return <Failure retry={() => query.refetch()} />;
  const { group, members, messages, isMember } = query.data;
  const title = topic({ ...group, slug: group.interests?.slug });
  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Btn
        label={"‹ " + t("Mis grupos")}
        secondary
        onPress={() => router.replace("/(app)/groups")}
      />
      <View style={s.row}>
        <Photo bucket="group-icons" path={group.icon_path} label={group.interests?.emoji ?? "👥"} />
        <Text style={[s.title, { flex: 1 }]}>{title}</Text>
      </View>
      <Text style={s.muted}>{topic({ ...group, slug: group.interests?.slug }, "description")}</Text>
      {creator.data && (
        <Text style={s.small}>
          {creator.data.kind === "person"
            ? t("Creado por {0}", creator.data.display_name)
            : t("Grupo automático")}
        </Text>
      )}
      {group.visibility === "private" && (
        <Text style={s.badge}>{t("Grupo privado · Solo por invitación")}</Text>
      )}
      {!group.is_active && (
        <Text style={s.muted}>{t("Grupo inactivo · Se reactivará cuando alguien se una.")}</Text>
      )}
      {!isMember ? (
        <Card>
          <Text style={s.text}>{t("Únete para participar en el chat.")}</Text>
          {(group.visibility === "public" || owner.data) && (
            <Btn
              label={t("Unirme")}
              disabled={busy}
              onPress={() =>
                run(async () => {
                  await react(user.id, group.interest_id, "like");
                })
              }
            />
          )}
        </Card>
      ) : (
        <>
          <View style={s.row}>
            <Btn label={t("Salir del grupo")} secondary disabled={busy} onPress={leave} />
            {group.visibility === "public" ? (
              <Btn
                label={t("Invitar")}
                secondary
                onPress={() =>
                  Share.share({ message: `${SITE_URL}/intereses/${group.interest_id}` })
                }
              />
            ) : (
              owner.data && <Btn label={t("Crear invitación")} disabled={busy} onPress={invite} />
            )}
          </View>
          <Card>
            <Text style={s.h2}>{t("Miembros")}</Text>
            {members.map((p) => (
              <View key={p.id} style={s.row}>
                <Photo
                  bucket="profile-photos"
                  path={p.avatar_path}
                  label={p.display_name.slice(0, 2)}
                />
                <Text style={s.text}>{p.display_name}</Text>
              </View>
            ))}
          </Card>
          <Text style={s.h2}>{t("Chat del grupo")}</Text>
          <Text style={s.small}>
            {t(
              "Mantén pulsado un mensaje para bloquear o denunciar. Se muestran los últimos 100 mensajes.",
            )}
          </Text>
          {messages.map((m) => (
            <Pressable
              key={m.id}
              onLongPress={() => {
                if (m.user_id && m.user_id !== user.id && !m.removed_at)
                  messageMenu(m.user_id, m.id);
              }}
              style={[
                s.card,
                {
                  backgroundColor:
                    m.user_id === user.id ? "#f7ddcb" : m.is_system ? "#e8ecd9" : undefined,
                },
              ]}
            >
              <Text style={s.small}>
                {m.is_system
                  ? "afin3"
                  : (members.find((p) => p.id === m.user_id)?.display_name ?? t("Usuario"))}
              </Text>
              <Text style={s.text}>
                {m.removed_at ? t("Mensaje retirado por moderación") : m.content}
              </Text>
              <Text style={s.small}>
                {new Date(m.created_at).toLocaleTimeString(undefined, {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </Text>
            </Pressable>
          ))}
          <Card>
            <Field
              label={t("Escribe un mensaje")}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={2000}
            />
            <Btn label={t("Enviar")} disabled={busy || !text.trim()} onPress={send} />
          </Card>
          <Btn
            label={t("Actividades, encuestas y más en la web")}
            secondary
            onPress={() => Linking.openURL(`${SITE_URL}/grupos/${id}`)}
          />
        </>
      )}
    </Page>
  );
}
