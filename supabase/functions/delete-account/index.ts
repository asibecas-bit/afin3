import { createClient } from "npm:@supabase/supabase-js@2.118.0";
import { removeAccountPhotos } from "./photos.ts";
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
      if (!(await removeAccountPhotos(admin.storage.from("profile-photos"), id))) return false;
      if (!(await removeAccountPhotos(admin.storage.from("group-icons"), id))) return false;
      const { error } = await admin.auth.admin.deleteUser(id, false);
      return !error;
    },
  }),
);
