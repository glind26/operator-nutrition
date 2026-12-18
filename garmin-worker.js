const APP_ORIGIN = "https://glind26.github.io";
const GARMIN_TOKEN_URL = "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";
const GARMIN_ACTIVITIES_URL = "https://personal.connectapi.garmin.com/activitylist-service/activities/search/activities";

function cors(origin) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, X-ON-Sync-Secret",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function json(data, status, origin) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...cors(origin), "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";
    if (origin !== APP_ORIGIN) return new Response("Forbidden origin", { status: 403 });

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors(origin) });
    }
    if (new URL(request.url).pathname !== "/sync" || request.method !== "POST") {
      return json({ error: "Not found" }, 404, origin);
    }
    if (!env.GARMIN_API_KEY || !env.ON_SYNC_SECRET) {
      return json({ error: "Worker secrets are not configured." }, 500, origin);
    }
    const supplied = request.headers.get("X-ON-Sync-Secret") || "";
    if (!safeEqual(supplied, env.ON_SYNC_SECRET)) {
      return json({ error: "Sync password was not accepted." }, 401, origin);
    }

    try {
      let body = {};
      try { body = await request.json(); } catch {}
      const datePattern = /^\d{4}-\d{2}-\d{2}$/;
      const endDate = datePattern.test(body.endDate || "") ? body.endDate : new Date().toISOString().slice(0, 10);
      const startDate = datePattern.test(body.startDate || "")
        ? body.startDate
        : new Date(Date.now() - 45 * 86400000).toISOString().slice(0, 10);

      const tokenResponse = await fetch(GARMIN_TOKEN_URL, {
        method: "POST",
        headers: { "Authorization": "ApiKey " + env.GARMIN_API_KEY, "Accept": "*/*" },
        redirect: "error"
      });
      if (!tokenResponse.ok) {
        await tokenResponse.text();
        return json({ error: "Garmin authentication failed (HTTP " + tokenResponse.status + "). Check the Garmin API key and its expiry." }, 502, origin);
      }
      const tokenText = (await tokenResponse.text()).trim();
      let token = tokenText;
      try {
        const parsed = JSON.parse(tokenText);
        token = parsed.access_token || parsed.accessToken || parsed.token || tokenText;
      } catch {}
      if (!token || token === "[object Object]") {
        return json({ error: "Garmin did not return an access token." }, 502, origin);
      }

      const url = new URL(GARMIN_ACTIVITIES_URL);
      url.search = new URLSearchParams({
        start: "0",
        limit: "50",
        startDate,
        endDate
      }).toString();
      const activitiesResponse = await fetch(url, {
        headers: { "Authorization": "Bearer " + token, "Accept": "*/*" },
        redirect: "error"
      });
      const resultText = await activitiesResponse.text();
      if (!activitiesResponse.ok) {
        return json({ error: "Garmin activity request failed (HTTP " + activitiesResponse.status + ")." }, 502, origin);
      }
      let activities;
      try { activities = JSON.parse(resultText); }
      catch { return json({ error: "Garmin returned an unreadable activity response." }, 502, origin); }

      return json({ activities }, 200, origin);
    } catch {
      return json({ error: "The Worker could not complete the Garmin request. Try again in a moment." }, 502, origin);
    }
  }
};
