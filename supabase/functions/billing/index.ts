// Entry point of the `billing` function: connects the tested logic in handler.js to Supabase and
// to Mercado Pago. JWT checking is off at the gateway because Mercado Pago's notices carry no
// account; requests from the site are authenticated inside (handler.js → getUser).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { handle } from "./handler.js";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const deps = {
  env: {
    MP_ACCESS_TOKEN: Deno.env.get("MP_ACCESS_TOKEN") ?? "",
    MP_WEBHOOK_SECRET: Deno.env.get("MP_WEBHOOK_SECRET") ?? "",
    SITE_URL: Deno.env.get("SITE_URL") ?? "https://mi56go.cl",
  },
  fetch: (url: string, init?: RequestInit) => fetch(url, init),
  async getUser(authorization: string | null) {
    const token = (authorization ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return null;
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id, email: data.user.email ?? "" };
  },
  db: {
    async getProfile(id: string) {
      const { data } = await admin.from("profiles").select("active, role").eq("id", id).maybeSingle();
      return data;
    },
    async getSetting(key: string) {
      const { data } = await admin.from("app_settings").select("value").eq("key", key).maybeSingle();
      return data?.value;
    },
    async getSubscription(userId: string) {
      const { data } = await admin.from("subscriptions").select("*").eq("user_id", userId).maybeSingle();
      return data;
    },
    // Update the account's record if it has one, otherwise create it.
    async saveSubscription(row: Record<string, unknown>) {
      const { user_id, ...changes } = row;
      const stamped = { ...changes, updated_at: new Date().toISOString() };
      const { data: existing } = await admin.from("subscriptions").select("user_id").eq("user_id", user_id).maybeSingle();
      const { error } = existing
        ? await admin.from("subscriptions").update(stamped).eq("user_id", user_id)
        : await admin.from("subscriptions").insert({ user_id, ...stamped });
      if (error) throw new Error(`subscriptions: ${error.message}`);
    },
  },
};

Deno.serve(async (req: Request) => {
  try {
    const result = await handle(req, deps);
    return new Response(result.body === null ? null : JSON.stringify(result.body), {
      status: result.status,
      headers: { ...CORS, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("billing failed:", error instanceof Error ? error.message : error);
    return new Response(JSON.stringify({ error: "server" }), { status: 500, headers: { ...CORS, "Content-Type": "application/json" } });
  }
});
