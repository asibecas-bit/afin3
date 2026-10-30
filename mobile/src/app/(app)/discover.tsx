import { useState } from "react";
import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { catalog, myState, react, errorMessage } from "../../lib/api";
import { Page, Card, Field, Btn, Busy, Failure, s } from "../../components/ui";
export default function Discover() {
  const user = useUser();
  const { t, topic } = useI18n();
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [limit, setLimit] = useState(24);
  const [busy, setBusy] = useState<string | null>(null);
  const data = useQuery({
    queryKey: ["catalog", user.id],
    queryFn: catalog,
    refetchInterval: 15000,
  });
  const mine = useQuery({
    queryKey: ["mine", user.id],
    queryFn: () => myState(user.id),
    refetchInterval: 15000,
  });
  async function choose(id: string, choice: "like" | "pass") {
    if (busy) return;
    setBusy(id);
    try {
      await react(user.id, id, choice);
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["mine"] }),
        qc.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
    } catch (e) {
      Alert.alert(t("No se pudo guardar"), t(errorMessage(e)));
    } finally {
      setBusy(null);
    }
  }
  if (data.isPending || mine.isPending) return <Busy />;
  if (!data.data || !mine.data)
    return (
      <Failure
        retry={() => {
          data.refetch();
          mine.refetch();
        }}
      />
    );
  const norm = (v: string) =>
    v
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  const terms = norm(search).trim().split(/\s+/);
  const rows = data.data.interests.filter((i) =>
    terms.every((x) =>
      norm(topic(i) + " " + topic(i, "description") + " " + i.category).includes(x),
    ),
  );
  const likes = new Set(
    mine.data.reactions.filter((x) => x.reaction === "like").map((x) => x.interest_id),
  );
  return (
    <Page
      refreshing={data.isRefetching}
      onRefresh={() => {
        data.refetch();
        mine.refetch();
      }}
    >
      <Text style={s.title}>{t("Encuentra tu tema")}</Text>
      <Text style={s.muted}>{t("Elige lo que te gusta. Con 3 personas nace un grupo.")}</Text>
      <View style={s.row}>
        <Btn label={t("Crear grupo")} onPress={() => router.push("/(app)/create")} />
        <Btn
          label={t("Tengo una invitación")}
          secondary
          onPress={() => router.push("/(app)/invitation")}
        />
      </View>
      <Field
        label={t("Buscar")}
        value={search}
        onChangeText={(v) => {
          setSearch(v);
          setLimit(24);
        }}
        placeholder={t("Fotografía, cocina, ajedrez…")}
      />
      {rows.slice(0, limit).map((i) => {
        const g = data.data.groups.find((g) => g.interest_id === i.id);
        const joined = likes.has(i.id);
        const count = data.data.likes[i.id] ?? 0;
        return (
          <Card key={i.id}>
            <Text style={s.h2}>
              {i.emoji} {topic(i)}
            </Text>
            <Text style={s.muted}>{topic(i, "description")}</Text>
            <Text style={s.badge}>
              {g
                ? g.is_active
                  ? t("Grupo activo · {0} miembros", data.data.members[g.id] ?? 0)
                  : t("Grupo inactivo · Sin miembros")
                : t("En formación · {0}/3", count)}
            </Text>
            <View style={s.row}>
              {g && mine.data.members.has(g.id) ? (
                <Btn
                  label={t("Abrir chat")}
                  onPress={() =>
                    router.push({ pathname: "/(app)/group/[id]", params: { id: g.id } })
                  }
                />
              ) : (
                <Btn
                  label={t(joined ? "Quitarme" : "Me interesa")}
                  disabled={busy !== null}
                  onPress={() => choose(i.id, joined ? "pass" : "like")}
                />
              )}
            </View>
          </Card>
        );
      })}
      {rows.length === 0 && <Text style={s.muted}>{t("No hay resultados")}</Text>}
      {rows.length > limit && (
        <Btn label={t("Mostrar más")} secondary onPress={() => setLimit(limit + 24)} />
      )}
    </Page>
  );
}
