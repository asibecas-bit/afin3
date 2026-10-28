import { t, useLanguage } from "@/i18n";
export function Logo() {
  useLanguage();
  return (
    <span className="inline-flex items-center gap-2">
      <span className="relative inline-flex size-9 items-center justify-center">
        <span className="absolute left-0 top-1 size-5 rounded-full border-2 border-ink bg-primary" />
        <span className="absolute right-0 top-1 size-5 rounded-full border-2 border-ink bg-accent" />
        <span className="absolute bottom-0 left-2 size-5 rounded-full border-2 border-ink bg-sage" />
      </span>
      <span className="font-display text-2xl font-extrabold tracking-tight">{t("afín")}</span>
    </span>
  );
}
