import { Redirect } from "expo-router";
import { useSession } from "../lib/session";
import { Busy } from "../components/ui";
export default function Index() {
  const { session, loading } = useSession();
  return loading ? <Busy /> : <Redirect href={session ? "/(app)/discover" : "/auth"} />;
}
