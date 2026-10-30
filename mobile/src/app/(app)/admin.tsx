import { useState } from "react";
import { router } from "expo-router";
import { Text, View } from "react-native";
import { useQuery } from "@tanstack/react-query";
import type { AdminCatalog } from "../../lib/admin-types";
import { useUser } from "../../lib/session";
import { useI18n } from "../../lib/i18n";
import { supabase } from "../../lib/supabase";
import { Page, Card, Field, Btn, Busy, Failure, s } from "../../components/ui";
export default function Admin() {
  const user = useUser();
  const { t, topic } = useI18n();
  const [kind, setKind] = useState<"users" | "groups">("groups");
  const [state, setState] = useState("current");
  const [search, setSearch] = useState("");
  const [draft, setDraft] = useState("");
  const [offset, setOffset] = useState(0);
  const access = useQuery({
    queryKey: ["admin", user.id],
    queryFn: async () => {
      const r = await supabase.rpc("admin_access");
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const query = useQuery({
    queryKey: ["admin-catalog", user.id, kind, state, search, offset],
    enabled: access.data === true,
    refetchInterval: 30000,
    queryFn: async () => {
      const r =
        kind === "groups"
          ? await supabase.rpc("admin_groups_catalog", {
              p_search: search,
              p_offset: offset,
              p_state: state,
            })
          : await supabase.rpc("admin_catalog", {
              p_kind: "users",
              p_search: search,
              p_offset: offset,
            });
      if (r.error) throw r.error;
      return r.data as unknown as AdminCatalog;
    },
  });
  if (access.isPending) return <Busy />;
  if (access.isError) return <Failure retry={() => access.refetch()} />;
  if (!access.data)
    return (
      <Page>
        <Text style={s.error}>{t("Acceso reservado al administrador de afin3.")}</Text>
      </Page>
    );
  return (
    <Page onRefresh={() => query.refetch()} refreshing={query.isRefetching}>
      <Btn
        label={"‹ " + t("Mi cuenta")}
        secondary
        onPress={() => router.replace("/(app)/account")}
      />
      <Text style={s.title}>{t("Administración de afin3")}</Text>
      <View style={s.row}>
        {(["groups", "users"] as const).map((k) => (
          <Btn
            key={k}
            label={t(k === "groups" ? "Grupos y temas en formación" : "Usuarios registrados")}
            secondary={kind !== k}
            onPress={() => {
              setKind(k);
              setOffset(0);
            }}
          />
        ))}
      </View>
      {kind === "groups" && (
        <View style={s.row}>
          {[
            ["current", "Activos y en formación"],
            ["all", "Todos los estados"],
            ["inactive", "Grupo inactivo"],
          ].map(([k, label]) => (
            <Btn
              key={k}
              label={t(label)}
              secondary={state !== k}
              onPress={() => {
                setState(k);
                setOffset(0);
              }}
            />
          ))}
        </View>
      )}
      <Field
        label={t("Buscar en administración")}
        value={draft}
        onChangeText={setDraft}
        maxLength={100}
      />
      <Btn
        label={t("Buscar")}
        onPress={() => {
          setSearch(draft.trim());
          setOffset(0);
        }}
      />
      {query.isPending ? (
        <Busy />
      ) : query.isError ? (
        <Failure retry={() => query.refetch()} />
      ) : (
        <>
          <Text style={s.muted}>{t("{0} resultados", query.data.total)}</Text>
          {query.data.items.map((row) => (
            <Card key={row.id}>
              <Text style={s.h2}>
                {kind === "users"
                  ? row.display_name
                  : topic({ name: row.name ?? "", slug: row.slug })}
              </Text>
              {kind === "users" ? (
                <>
                  <Text style={s.text}>{row.email}</Text>
                  <Text style={s.badge}>{t("{0} grupos apuntados", row.groups ?? 0)}</Text>
                  <Text style={s.muted}>
                    {t(
                      "Activos: {0} · En formación: {1}",
                      row.groups_active ?? 0,
                      row.groups_forming ?? 0,
                    )}
                  </Text>
                  <Text style={s.small}>
                    {t(row.verified ? "Correo confirmado" : "Correo pendiente de confirmar")}
                  </Text>
                </>
              ) : (
                <>
                  <Text style={s.badge}>
                    {t(
                      row.state === "forming"
                        ? "En formación"
                        : row.state === "active"
                          ? "Grupo activo"
                          : "Grupo inactivo",
                    )}{" "}
                    · {t(row.visibility === "private" ? "Privado" : "Público")}
                  </Text>
                  <Text style={s.text}>
                    {row.state === "forming"
                      ? t("{0} personas interesadas", row.interested ?? 0)
                      : t("{0} miembros", row.members ?? 0)}
                  </Text>
                  <Text style={s.small}>{t("Usuarios apuntados")}</Text>
                  {row.participant_names?.length ? (
                    row.participant_names.map((name, index) => (
                      <Text key={index} style={s.text}>
                        {name || t("Usuario")}
                      </Text>
                    ))
                  ) : (
                    <Text style={s.muted}>{t("Sin usuarios apuntados")}</Text>
                  )}
                </>
              )}
            </Card>
          ))}
          <View style={s.row}>
            <Btn
              label={t("Anterior")}
              secondary
              disabled={offset === 0}
              onPress={() => setOffset(Math.max(0, offset - 50))}
            />
            <Btn
              label={t("Siguiente")}
              secondary
              disabled={offset + 50 >= query.data.total}
              onPress={() => setOffset(offset + 50)}
            />
          </View>
        </>
      )}
    </Page>
  );
}
