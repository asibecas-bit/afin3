import { prepareAvatar, validateAvatar } from "@/lib/avatar";
import { countryLabel } from "@/i18n";
import { t, useLanguage } from "@/i18n";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { ZodError } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { GroupAllowance } from "@/components/GroupAllowance";
import { supabase } from "@/integrations/supabase/client";
import { myLocationQuery } from "@/lib/queries";
import { countries } from "@/lib/countries";
import { parseCustomGroup, newGroupRequestId, type CustomGroupDraft } from "@/lib/custom-groups";
import { reactionErrorMessage } from "@/lib/plans";
const initial: CustomGroupDraft = {
  name: "",
  description: "",
  category: "",
  participation: "online",
  country_code: "ES",
  region: "",
  city: "",
};
const selectClass =
  "h-11 w-full rounded-xl border-2 border-ink bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
export function CreateGroupButton({ userId }: { userId: string }) {
  useLanguage();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useQuery(myLocationQuery(userId));
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [iconFile, setIconFile] = useState<File | null>(null);
  const [iconPreview, setIconPreview] = useState<string | null>(null);
  const [uploadedIcon, setUploadedIcon] = useState<string | null>(null);
  useEffect(() => {
    if (!iconFile) {
      setIconPreview(null);
      return;
    }
    const url = URL.createObjectURL(iconFile);
    setIconPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [iconFile]);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(initial);
  const [requestId, setRequestId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function changeOpen(value: boolean) {
    if (busy) return;
    if (value) {
      const pref = location.data;
      setDraft({
        ...initial,
        participation: (pref?.participation as CustomGroupDraft["participation"]) ?? "online",
        country_code: pref?.country_code ?? "ES",
        region: pref?.region ?? "",
        city: pref?.city ?? "",
      });
      setRequestId(newGroupRequestId());
      setVisibility("public");
      setIconFile(null);
      setUploadedIcon(null);
      setError("");
    }
    setOpen(value);
  }
  function edit(key: keyof CustomGroupDraft, value: string) {
    setDraft((d) =>
      key === "country_code"
        ? { ...d, country_code: value, region: "", city: "" }
        : { ...d, [key]: value },
    );
    setError("");
  }
  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const payload = parseCustomGroup(draft);
      let iconPath = uploadedIcon;
      if (iconFile && !iconPath) {
        const blob = await prepareAvatar(iconFile);
        iconPath = `${userId}/${requestId}.webp`;
        const uploaded = await supabase.storage
          .from("group-icons")
          .upload(iconPath, blob, { contentType: "image/webp", cacheControl: "0", upsert: false });
        if (uploaded.error) throw uploaded.error;
        setUploadedIcon(iconPath);
      }
      const { data, error } = await supabase.rpc("create_group_with_options", {
        p_request_id: requestId,
        ...payload,
        p_visibility: visibility,
        p_icon_path: iconPath,
      });
      if (error) throw error;
      if (!data) throw new Error("Missing group");
      await Promise.all(
        [
          "groups",
          "landing-groups",
          "interests",
          "my-reactions",
          "my-memberships",
          "member-counts",
          "like-counts",
          "location-matches",
          "shared-groups",
          "notifications",
          "notifications-unread",
        ].map((key) => qc.invalidateQueries({ queryKey: [key] })),
      );
      setOpen(false);
      toast.success(t("Grupo creado. ¡Ya puedes invitar a tu gente!"));
      await navigate({ to: "/grupos/$groupId", params: { groupId: data } });
    } catch (e) {
      setError(
        e instanceof ZodError
          ? (e.issues[0]?.message ?? t("Comprueba los campos."))
          : reactionErrorMessage(
              e,
              t("No se pudo crear el grupo. Revisa los datos e inténtalo de nuevo."),
            ),
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button>
          <Plus aria-hidden />
          {t(" Crear grupo")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl border-2 border-ink sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="pr-5 text-2xl font-extrabold">
            {t("Crea tu propio grupo")}
          </DialogTitle>
          <DialogDescription>
            {t(
              "Elige el tema que quieras. El chat estará disponible al crearlo, sin esperar a reunir tres personas.",
            )}
          </DialogDescription>
        </DialogHeader>
        <GroupAllowance userId={userId} />
        <form onSubmit={create} className="grid gap-4">
          <fieldset disabled={busy} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="new-group-visibility">{t("Visibilidad del grupo")}</Label>
              <select
                id="new-group-visibility"
                className={selectClass}
                value={visibility}
                onChange={(e) => setVisibility(e.target.value as "public" | "private")}
              >
                <option value="public">
                  {t("Público · Cualquier persona registrada puede unirse")}
                </option>
                <option value="private">
                  {t("Privado · Solo por invitación del administrador")}
                </option>
              </select>
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-group-icon">{t("Imagen del grupo (opcional)")}</Label>
              {iconPreview && (
                <img
                  src={iconPreview}
                  alt={t("Vista previa del icono del grupo")}
                  className="size-20 rounded-2xl border-2 border-ink object-cover"
                />
              )}
              <Input
                id="new-group-icon"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={!!uploadedIcon}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    validateAvatar(file);
                    setIconFile(file);
                    setError("");
                  } catch (error) {
                    setError(
                      error instanceof Error ? error.message : t("No se pudo preparar la foto."),
                    );
                  }
                }}
              />
              <p className="text-xs text-muted-foreground">
                {t("JPG, PNG o WebP · Máximo 8 MB · Recorte cuadrado centrado")}
              </p>
              {iconFile && !uploadedIcon && (
                <Button type="button" variant="ghost" onClick={() => setIconFile(null)}>
                  {t("Quitar imagen")}
                </Button>
              )}
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-group-name">{t("Nombre del grupo")}</Label>
              <Input
                id="new-group-name"
                required
                minLength={3}
                maxLength={80}
                placeholder={t("Ej.: Rutas fotográficas al atardecer")}
                value={draft.name}
                onChange={(e) => edit("name", e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-group-description">{t("¿De qué trata?")}</Label>
              <Textarea
                id="new-group-description"
                required
                minLength={10}
                maxLength={500}
                placeholder={t("Cuenta qué os une y qué actividades te gustaría compartir.")}
                value={draft.description}
                onChange={(e) => edit("description", e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-group-category">{t("Categoría")}</Label>
              <Input
                id="new-group-category"
                required
                minLength={2}
                maxLength={40}
                placeholder={t("Ej.: Fotografía, historia, música…")}
                value={draft.category}
                onChange={(e) => edit("category", e.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="new-group-mode">{t("Modalidad")}</Label>
              <select
                id="new-group-mode"
                className={selectClass}
                value={draft.participation}
                onChange={(e) => edit("participation", e.target.value)}
              >
                <option value="online">{t("Online")}</option>
                <option value="local">{t("Presencial")}</option>
                <option value="both">{t("Presencial y online")}</option>
              </select>
            </div>
            {draft.participation !== "online" && (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="grid gap-2 sm:col-span-2">
                  <Label htmlFor="new-group-country">{t("País del grupo")}</Label>
                  <select
                    id="new-group-country"
                    className={selectClass}
                    value={draft.country_code}
                    onChange={(e) => edit("country_code", e.target.value)}
                  >
                    {countries.map((c) => (
                      <option key={c.code} value={c.code}>
                        {countryLabel(c.code)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="new-group-region">{t("Provincia o región del grupo")}</Label>
                  <Input
                    id="new-group-region"
                    required
                    minLength={2}
                    maxLength={80}
                    value={draft.region}
                    onChange={(e) => edit("region", e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="new-group-city">{t("Ciudad o municipio del grupo")}</Label>
                  <Input
                    id="new-group-city"
                    required
                    minLength={2}
                    maxLength={80}
                    value={draft.city}
                    onChange={(e) => edit("city", e.target.value)}
                  />
                </div>
              </div>
            )}
            <p className="text-sm text-muted-foreground">
              {visibility === "private"
                ? t(
                    "El grupo privado solo será visible para sus miembros y su administrador. El administrador de afin3 podrá consultar su ficha. Para entrar será necesaria una invitación válida. Crear un grupo ocupa una plaza de tu plan.",
                  )
                : t(
                    "El nombre, la descripción y la zona del grupo serán visibles para las personas registradas. El chat solo será visible para sus miembros. Crear un grupo ocupa una plaza de tu plan.",
                  )}
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {t(error)}
              </p>
            )}
            <Button type="submit">{busy ? t("Creando grupo…") : t("Crear y abrir grupo")}</Button>
          </fieldset>
        </form>
      </DialogContent>
    </Dialog>
  );
}
