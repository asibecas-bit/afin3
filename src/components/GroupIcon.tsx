import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
export function GroupIcon({
  path,
  emoji = "💬",
  className,
}: {
  path?: string | null | undefined;
  emoji?: string | undefined;
  className?: string;
}) {
  if (!path)
    return (
      <span
        aria-hidden="true"
        className={cn(
          "inline-flex size-12 shrink-0 items-center justify-center rounded-2xl text-4xl",
          className,
        )}
      >
        {emoji}
      </span>
    );
  return <StoredGroupIcon path={path} emoji={emoji} {...(className ? { className } : {})} />;
}
function StoredGroupIcon({
  path,
  emoji,
  className,
}: {
  path: string;
  emoji: string;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo = useQuery({
    queryKey: ["group-icon", path],
    enabled: !!path,
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    queryFn: async () => {
      const result = await supabase.storage.from("group-icons").createSignedUrl(path!, 120);
      if (result.error) throw result.error;
      return result.data.signedUrl;
    },
  });
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl text-4xl",
        className,
      )}
    >
      {!photo.isError && photo.data && photo.data !== failed ? (
        <img
          src={photo.data}
          alt=""
          className="h-full w-full object-cover"
          referrerPolicy="no-referrer"
          onError={() => setFailed(photo.data!)}
        />
      ) : (
        emoji
      )}
    </span>
  );
}
