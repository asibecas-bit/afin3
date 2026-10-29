import { t, useLanguage } from "@/i18n";
import { useId, useRef, useState } from "react";
import { Check, Copy, Share2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
export function GroupInviteButton({
  groupId,
  interestId,
  groupName,
}: {
  groupId?: string;
  interestId?: string;
  groupName: string;
}) {
  useLanguage();
  const inputId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState("");
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [canShare, setCanShare] = useState(false);
  function changeOpen(value: boolean) {
    if (value) {
      // A plain group URL, never the current location's auth tokens or query string.
      const path = interestId
        ? `/intereses/${encodeURIComponent(interestId)}`
        : `/grupos/${encodeURIComponent(groupId!)}`;
      setUrl(new URL(path, window.location.origin).href);
      setCanShare(typeof navigator.share === "function");
      setCopied(false);
      setNotice("");
    }
    setOpen(value);
  }
  async function copy() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
      setNotice(t("No se pudo copiar automáticamente. Selecciona y copia el enlace de arriba."));
      input.current?.focus();
      input.current?.select();
    } finally {
      setBusy(false);
    }
  }
  async function share() {
    if (busy || !navigator.share) return;
    setBusy(true);
    setNotice("");
    try {
      await navigator.share({
        title: t("{0} — afin3", groupName),
        text: t("¡Únete al grupo {0} en afin3!", groupName),
        url,
      });
    } catch (error) {
      // Cancelling the device menu is intentional, not an error or a request to copy.
      if (!(error instanceof Error && error.name === "AbortError")) {
        setNotice(t("No se pudo abrir el menú para compartir. Puedes copiar el enlace."));
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm">
          <UserPlus aria-hidden />
          {t(" Invitar")}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[calc(100%_-_2rem)] rounded-2xl border-2 border-ink sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="pr-5 text-2xl font-extrabold">
            {t("Invita a tu gente")}
          </DialogTitle>
          <DialogDescription>
            {t("Comparte el enlace de ")}
            {groupName}
            {t(". La otra persona podrá entrar o registrarse y pulsar «Unirme».")}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={inputId}>{t("Enlace del grupo")}</Label>
          <Input
            ref={input}
            id={inputId}
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button type="button" onClick={copy} disabled={busy}>
            {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
            {copied ? t("Enlace copiado") : t("Copiar enlace")}
          </Button>
          {canShare && (
            <Button type="button" variant="outline" onClick={share} disabled={busy}>
              <Share2 aria-hidden />
              {t(" Compartir")}
            </Button>
          )}
        </div>
        {(notice || copied) && (
          <p role="status" className="text-sm">
            {notice || t("Enlace copiado. Ya puedes pegarlo en un mensaje.")}
          </p>
        )}
        <p className="text-sm text-muted-foreground">
          {t(
            "El enlace no añade a nadie automáticamente ni da acceso al chat. Al unirse se aplicará el límite de grupos de su plan.",
          )}
        </p>
      </DialogContent>
    </Dialog>
  );
}
