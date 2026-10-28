import { useLanguage } from "@/i18n";
import { avatarTone, initials } from "@/lib/groups";
import { cn } from "@/lib/utils";
export function PersonAvatar({
  id,
  name,
  className,
}: {
  id: string;
  name: string;
  className?: string;
}) {
  useLanguage();
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center rounded-full border-2 border-ink font-display text-xs font-bold text-foreground",
        avatarTone(id),
        className,
      )}
      title={name}
    >
      {initials(name)}
    </span>
  );
}
