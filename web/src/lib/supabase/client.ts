import { createBrowserClient } from "@supabase/ssr";
import { SCHEMA, SUPABASE_KEY, SUPABASE_URL } from "./config";

export const tarayiciSb = () =>
  createBrowserClient(SUPABASE_URL, SUPABASE_KEY, { db: { schema: SCHEMA } });
