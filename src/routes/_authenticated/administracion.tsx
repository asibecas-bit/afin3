import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { t, useLanguage, groupText, getLocale } from "@/i18n";
import { adminAccessQuery, type AdminCatalog } from "@/lib/admin";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
export const Route = createFileRoute("/_authenticated/administracion")({
  component: Administration,
});
export function Administration() {
  useLanguage();
  const { user } = Route.useRouteContext();
  const access = useQuery(adminAccessQuery(user.id));
  const [kind, setKind] = useState<"users" | "groups">("users");
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const [state, setState] = useState("current");
  const catalog = useQuery({
    queryKey: ["admin-catalog", user.id, kind, search, offset, state],
    enabled: access.data === true,
    refetchInterval: 30_000,
    queryFn: async () => {
      const r =
        kind === "groups"
          ? await supabase.rpc("admin_groups_catalog", {
              p_search: search,
              p_offset: offset,
              p_state: state,
            })
          : await supabase.rpc("admin_catalog", {
              p_kind: kind,
              p_search: search,
              p_offset: offset,
            });
      if (r.error) throw r.error;
      return r.data as unknown as AdminCatalog;
    },
  });
  if (access.isPending) return <p role="status">{t("Comprobando acceso…")}</p>;
  if (!access.data)
    return (
      <div className="sticker p-6" role="alert">
        {t("Acceso reservado al administrador de afin3.")}
      </div>
    );
  return (
    <div>
      <h1 className="text-3xl font-extrabold">{t("Administración de afin3")}</h1>
      <p className="mt-2 text-muted-foreground">
        {t(
          "Consulta de usuarios registrados y de todos los grupos, públicos y privados. Este panel no da acceso al contenido de sus chats.",
        )}
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Button
          variant={kind === "users" ? "default" : "outline"}
          onClick={() => {
            setKind("users");
            setOffset(0);
          }}
        >
          {t("Usuarios registrados")}
        </Button>
        <Button
          variant={kind === "groups" ? "default" : "outline"}
          onClick={() => {
            setKind("groups");
            setOffset(0);
          }}
        >
          {t("Grupos y temas en formación")}
        </Button>
      </div>
      {kind === "groups" && (
        <div className="mt-5 grid gap-2">
          <label htmlFor="admin-group-state" className="font-semibold">
            {t("Estado del grupo")}
          </label>
          <select
            id="admin-group-state"
            className="rounded-xl border bg-background p-2"
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setOffset(0);
            }}
          >
            <option value="current">{t("Activos y en formación")}</option>
            <option value="all">{t("Todos los estados")}</option>
            <option value="active">{t("Grupo activo")}</option>
            <option value="forming">{t("En formación")}</option>
            <option value="inactive">{t("Grupo inactivo")}</option>
          </select>
          <p className="text-sm text-muted-foreground">
            {t(
              "Los temas con personas interesadas aparecen en formación hasta alcanzar 3. Los grupos sin miembros están inactivos y se consultan cambiando el filtro.",
            )}
          </p>
        </div>
      )}
      <form
        className="my-5 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setSearch(draft.trim());
          setOffset(0);
        }}
      >
        <Input
          aria-label={t("Buscar en administración")}
          maxLength={100}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button type="submit">{t("Buscar")}</Button>
      </form>
      {catalog.isPending ? (
        <p role="status">{t("Cargando…")}</p>
      ) : catalog.isError ? (
        <div role="alert">
          <p>{t("No se pudo cargar la administración.")}</p>
          <Button onClick={() => catalog.refetch()}>{t("Reintentar")}</Button>
        </div>
      ) : (
        <>
          <p className="mb-3 font-semibold">{t("{0} resultados", catalog.data.total)}</p>
          <div className="overflow-x-auto rounded-2xl border-2 border-ink">
            <table className="w-full text-left text-sm">
              <thead className="bg-muted">
                <tr>
                  <th className="p-3">{t("Nombre")}</th>
                  <th className="p-3">
                    {kind === "users" ? t("Email") : t("Visibilidad del grupo")}
                  </th>
                  <th className="p-3">
                    {kind === "users" ? t("Grupos apuntados") : t("Personas")}
                  </th>
                  {kind === "groups" && <th className="p-3">{t("Usuarios apuntados")}</th>}
                  <th className="p-3">{t("Fecha de registro o creación")}</th>
                </tr>
              </thead>
              <tbody>
                {catalog.data.items.map((row) => (
                  <tr key={row.id} className="border-t border-border">
                    <td className="p-3 font-semibold">
                      {kind === "users"
                        ? row.display_name
                        : groupText({ name: row.name ?? "", slug: row.slug })}
                      {kind === "groups" && (
                        <p className="text-xs font-normal">
                          {row.state === "forming"
                            ? t("En formación")
                            : row.state === "active"
                              ? t("Grupo activo")
                              : t("Grupo inactivo")}
                        </p>
                      )}
                      {kind === "groups" && row.creator && (
                        <p className="font-normal text-muted-foreground">
                          {t("Creado por {0}", row.creator)}
                        </p>
                      )}
                    </td>
                    <td className="break-all p-3">
                      {kind === "users" ? (
                        <>
                          {row.email}
                          <p className="text-xs">
                            {row.verified
                              ? t("Correo confirmado")
                              : t("Correo pendiente de confirmar")}
                          </p>
                        </>
                      ) : row.visibility === "private" ? (
                        t("Privado")
                      ) : (
                        t("Público")
                      )}
                    </td>
                    <td className="p-3">
                      {kind === "users" ? (
                        <div>
                          <p className="font-semibold">{row.groups ?? 0}</p>
                          <p className="text-xs text-muted-foreground">
                            {t(
                              "Activos: {0} · En formación: {1}",
                              row.groups_active ?? 0,
                              row.groups_forming ?? 0,
                            )}
                          </p>
                        </div>
                      ) : row.state === "forming" ? (
                        row.interested === 1 ? (
                          t("1 persona interesada")
                        ) : (
                          t("{0} personas interesadas", row.interested ?? 0)
                        )
                      ) : row.members === 1 ? (
                        t("1 miembro")
                      ) : (
                        t("{0} miembros", row.members ?? 0)
                      )}
                    </td>
                    {kind === "groups" && (
                      <td className="min-w-40 p-3">
                        {row.participant_names?.length ? (
                          <ul
                            className="grid gap-1"
                            aria-label={t(
                              "Usuarios apuntados a {0}",
                              groupText({ name: row.name ?? "", slug: row.slug }),
                            )}
                          >
                            {row.participant_names.map((name, index) => (
                              <li key={index} className="break-words">
                                {name || t("Usuario")}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <span className="text-muted-foreground">
                            {t("Sin usuarios apuntados")}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="p-3">
                      {new Date(row.created_at).toLocaleDateString(getLocale())}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 flex gap-3">
            <Button
              variant="outline"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - 50))}
            >
              {t("Anterior")}
            </Button>
            <Button
              variant="outline"
              disabled={offset + 50 >= catalog.data.total}
              onClick={() => setOffset(offset + 50)}
            >
              {t("Siguiente")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
