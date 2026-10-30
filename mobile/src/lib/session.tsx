import { createContext, useContext, useEffect, useState, type PropsWithChildren } from "react";
import { AppState } from "react-native";
import type { Session } from "@supabase/supabase-js";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { supabase } from "./supabase";
const Context = createContext<{ session: Session | null; loading: boolean }>({
  session: null,
  loading: true,
});
export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 10_000 } },
});
export function SessionProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    let identity: string | undefined;
    let changes = 0;
    const apply = (next: Session | null) => {
      if (identity !== next?.user.id) {
        queryClient.clear();
        void supabase.removeAllChannels();
        identity = next?.user.id;
      }
      setSession(next);
      setLoading(false);
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, next) => {
      if (!alive) return;
      changes++;
      apply(next);
    });
    const initialVersion = changes;
    supabase.auth.getSession().then(({ data, error }) => {
      if (alive && changes === initialVersion) apply(error ? null : data.session);
    });
    const refresh = () => {
      if (AppState.currentState === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    };
    refresh();
    const state = AppState.addEventListener("change", refresh);
    return () => {
      alive = false;
      subscription.unsubscribe();
      state.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);
  return (
    <QueryClientProvider client={queryClient}>
      <Context.Provider value={{ session, loading }}>{children}</Context.Provider>
    </QueryClientProvider>
  );
}
export const useSession = () => useContext(Context);
export function useUser() {
  const { session } = useSession();
  if (!session) throw new Error("Authentication required");
  return session.user;
}
