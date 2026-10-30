import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, processLock } from "@supabase/supabase-js";
import type { Database } from "../shared/database";
import config from "../../config.json";

export const supabase = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL || config.supabaseUrl,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY || config.publishableKey,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      lock: processLock,
      storageKey: "afin3-mobile-auth",
    },
  },
);
export const SITE_URL = "https://afin3.com";
