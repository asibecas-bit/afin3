import { useLanguage } from "@/i18n";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { avatarForPerson } from "@/lib/avatar";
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
  const photo = useQuery({
    queryKey: ["person-avatar", id],
    queryFn: () => avatarForPerson(id),
    enabled: /^[0-9a-f-]{36}$/i.test(id),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
  });
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  return (
    <span
      className={cn(
        "inline-flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-ink font-display text-xs font-bold text-foreground",
        avatarTone(id),
        className,
      )}
      title={name}
      aria-hidden="true"
    >
      {!photo.isError && photo.data && photo.data !== failedUrl ? (
        <img
          src={photo.data}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailedUrl(photo.data!)}
          referrerPolicy="no-referrer"
        />
      ) : (
        initials(name)
      )}
    </span>
  );
}
