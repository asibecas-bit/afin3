import { Alert, Text, View } from "react-native";
import { router } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useUser } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { catalog, myState, react, errorMessage } from "../../lib/api";
import { Page, Card, Btn, Busy, Failure, s } from "../../components/ui";
import { Photo } from "../../components/Photo";
export default function Groups() {
  const user = useUser();
  const { t, topic } = useI18n();
  const qc = useQueryClient();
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
  const own = data.data.groups.filter((g) => mine.data.members.has(g.id));
  const groupTopics = new Set(data.data.groups.map((g) => g.interest_id));
  const pending = mine.data.reactions.filter(
    (r) => r.reaction === "like" && !groupTopics.has(r.interest_id),
  );
  async function withdraw(id: string) {
    try {
      await react(user.id, id, "pass");
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["mine"] }),
        qc.invalidateQueries({ queryKey: ["catalog"] }),
      ]);
    } catch (e) {
      Alert.alert(t("No se pudo guardar"), t(errorMessage(e)));
    }
  }
  return (
    <Page
      onRefresh={() => {
        data.refetch();
        mine.refetch();
      }}
      refreshing={data.isRefetching}
    >
      <Text style={s.title}>{t("Mis grupos")}</Text>
      <View style={s.row}>
        <Btn label={t("Crear grupo")} onPress={() => router.push("/(app)/create")} />
        <Btn
          label={t("Tengo una invitación")}
          secondary
          onPress={() => router.push("/(app)/invitation")}
        />
      </View>
      {own.length === 0 && (
        <Card>
          <Text style={s.text}>{t("Aún no estás en ningún grupo")}</Text>
          <Btn label={t("Descubrir")} onPress={() => router.push("/(app)/discover")} />
        </Card>
      )}
      {own.map((g) => (
        <Card key={g.id}>
          <View style={s.row}>
            <Photo bucket="group-icons" path={g.icon_path} label={g.interests?.emoji ?? "👥"} />
            <Text style={s.h2}>{topic({ ...g, slug: g.interests?.slug })}</Text>
          </View>
          <Text style={s.badge}>
            {t(g.visibility === "private" ? "Privado · Solo por invitación" : "Público")}
          </Text>
          <Text style={s.muted}>{topic({ ...g, slug: g.interests?.slug }, "description")}</Text>
          <Text style={s.muted}>{t("{0} miembros", data.data.members[g.id] ?? 0)}</Text>
          <Btn
            label={t("Abrir chat")}
            onPress={() => router.push({ pathname: "/(app)/group/[id]", params: { id: g.id } })}
          />
        </Card>
      ))}
      {pending.length > 0 && <Text style={s.h2}>{t("En formación")}</Text>}
      {pending.map((p) => {
        const i = data.data.interests.find((i) => i.id === p.interest_id);
        if (!i) return null;
        return (
          <Card key={p.interest_id}>
            <Text style={s.h2}>
              {i.emoji} {topic(i)}
            </Text>
            <Text style={s.muted}>
              {t("{0}/3 personas interesadas", data.data.likes[i.id] ?? 0)}
            </Text>
            <Btn label={t("Quitarme")} secondary onPress={() => withdraw(i.id)} />
          </Card>
        );
      })}
    </Page>
  );
}
