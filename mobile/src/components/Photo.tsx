import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Image, Text, View } from "react-native";
import { supabase } from "../lib/supabase";
import { useUser } from "../lib/session";
import { C } from "./ui";
export function Photo({
  bucket,
  path,
  label,
}: {
  bucket: "profile-photos" | "group-icons";
  path: string | null | undefined;
  label: string;
}) {
  const user = useUser();
  const [failed, setFailed] = useState<string | null>(null);
  const r = useQuery({
    queryKey: ["photo", user.id, bucket, path],
    enabled: !!path,
    refetchInterval: 60_000,
    queryFn: async () => {
      const r = await supabase.storage.from(bucket).createSignedUrl(path!, 120);
      if (r.error) throw r.error;
      return r.data.signedUrl;
    },
  });
  return r.data && failed !== r.data ? (
    <Image
      onError={() => setFailed(r.data!)}
      source={{ uri: r.data }}
      accessibilityLabel={label}
      style={{ height: 52, width: 52, borderRadius: 18 }}
    />
  ) : (
    <View
      style={{
        height: 52,
        width: 52,
        borderRadius: 18,
        backgroundColor: "#e5ddc9",
        justifyContent: "center",
        alignItems: "center",
      }}
    >
      <Text style={{ fontSize: 24, color: C.ink }}>{Array.from(label).slice(0, 2).join("")}</Text>
    </View>
  );
}
