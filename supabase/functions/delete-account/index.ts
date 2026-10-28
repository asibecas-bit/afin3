import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { createDeleteHandler } from "./handler.ts";
const admin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false, autoRefreshToken: false } },
);
Deno.serve(
  createDeleteHandler({
    getUser: async (token) => {
      const { data, error } = await admin.auth.getUser(token);
      return error ? null : data.user;
    },
    revoke: async (token) => {
      const { error } = await admin.auth.admin.signOut(token, "global");
      return !error;
    },
    remove: async (id) => {
      const { error } = await admin.auth.admin.deleteUser(id, false);
      return !error;
    },
  }),
);
