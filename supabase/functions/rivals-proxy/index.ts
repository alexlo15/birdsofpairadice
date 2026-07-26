// supabase/functions/rivals-proxy/index.ts
// Deploy: supabase functions deploy rivals-proxy
// @ts-nocheck

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const TRACKER_KEY      = Deno.env.get("TRACKER_GG_KEY") ?? "";
const SUPABASE_URL     = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const CACHE_TTL_MINUTES = 45;

const CORS = {
  "Access-Control-Allow-Origin":  "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

// Realistic browser headers to avoid bot-detection
const BROWSER_HEADERS: Record<string, string> = {
  "User-Agent":         "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  "Accept-Language":    "en-US,en;q=0.9",
  "Cache-Control":      "no-cache",
  "Sec-Fetch-Dest":     "empty",
  "Sec-Fetch-Mode":     "cors",
  "Sec-Fetch-Site":     "same-site",
  "Sec-Ch-Ua":          '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
  "Sec-Ch-Ua-Mobile":   "?0",
  "Sec-Ch-Ua-Platform": '"Windows"',
};

// ── Option A: tracker.gg internal API (what their frontend calls) ─────────────
async function tryInternalAPI(username: string): Promise<unknown | null> {
  const url = `https://api.tracker.gg/api/v2/marvel-rivals/standard/profile/ign/${encodeURIComponent(username)}`;
  try {
    const resp = await fetch(url, {
      headers: {
        ...BROWSER_HEADERS,
        "Accept":   "application/json, text/plain, */*",
        "Origin":   "https://tracker.gg",
        "Referer":  `https://tracker.gg/marvel-rivals/profile/ign/${encodeURIComponent(username)}/overview`,
      },
    });
    if (!resp.ok) {
      console.log(`[rivals-proxy] Internal API → ${resp.status}`);
      return null;
    }
    console.log("[rivals-proxy] Internal API success");
    return await resp.json();
  } catch (e) {
    console.log("[rivals-proxy] Internal API error:", e);
    return null;
  }
}

// ── Option B: tracker.gg public API (requires key with MR access) ─────────────
async function tryPublicAPI(username: string): Promise<unknown | null> {
  if (!TRACKER_KEY) return null;
  try {
    const resp = await fetch(
      `https://public-api.tracker.gg/v2/marvel-rivals/standard/profile/ign/${encodeURIComponent(username)}`,
      {
        headers: {
          "TRN-Api-Key": TRACKER_KEY,
          "Accept":      "application/json",
          "User-Agent":  BROWSER_HEADERS["User-Agent"],
        },
      }
    );
    if (!resp.ok) {
      console.log(`[rivals-proxy] Public API → ${resp.status}`);
      return null;
    }
    console.log("[rivals-proxy] Public API success");
    return await resp.json();
  } catch (e) {
    console.log("[rivals-proxy] Public API error:", e);
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS });
  }

  const reqUrl   = new URL(req.url);
  const username = (reqUrl.searchParams.get("username") ?? "").trim();
  const force    = reqUrl.searchParams.get("force") === "1";

  if (!username) {
    return Response.json({ error: "Missing username" }, { status: 400, headers: CORS });
  }

  const sb            = createClient(SUPABASE_URL, SUPABASE_SERVICE);
  const usernameLower = username.toLowerCase();

  // 1. Serve from cache if fresh enough
  const { data: cached } = await sb
    .from("rivals_profiles")
    .select("*")
    .eq("username_lower", usernameLower)
    .maybeSingle();

  if (!force && cached) {
    const ageMin = (Date.now() - new Date(cached.last_fetched).getTime()) / 60_000;
    if (ageMin < CACHE_TTL_MINUTES) {
      return Response.json({ source: "cache", profile: cached }, { headers: CORS });
    }
  }

  // 2. Option A — internal API (no key needed)
  let rawData = await tryInternalAPI(username);
  let fetchSource = "internal";

  // 3. Option B — public API fallback (requires key with MR access)
  if (!rawData) {
    rawData = await tryPublicAPI(username);
    fetchSource = "public_api";
  }

  // 4. Both failed — return stale cache if available, otherwise error
  if (!rawData) {
    if (cached) {
      console.log("[rivals-proxy] Both sources failed; returning stale cache");
      return Response.json({ source: "stale", profile: cached }, { headers: CORS });
    }
    return Response.json(
      { error: "Could not load profile. tracker.gg may be unavailable or this player doesn't exist." },
      { status: 502, headers: CORS }
    );
  }

  // Extract display name from whichever envelope came back
  const displayName: string =
    (rawData as any)?.data?.platformInfo?.platformUserHandle
    ?? (rawData as any)?.platformInfo?.platformUserHandle
    ?? username;

  // 5. Upsert into Supabase cache
  const { data: profile, error: dbErr } = await sb
    .from("rivals_profiles")
    .upsert(
      {
        username_lower:   usernameLower,
        username_display: displayName,
        raw_data:         rawData,
        last_fetched:     new Date().toISOString(),
        fetch_source:     fetchSource,
      },
      { onConflict: "username_lower", ignoreDuplicates: false }
    )
    .select()
    .single();

  if (dbErr) console.error("[rivals-proxy] DB upsert error:", dbErr.message);

  return Response.json(
    { source: fetchSource, profile: profile ?? { username_lower: usernameLower, raw_data: rawData } },
    { headers: CORS }
  );
});
