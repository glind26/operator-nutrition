const APP_ORIGIN = "https://glind26.github.io";

const GARMIN_TOKEN_URL =
  "https://personal.connectapi.garmin.com/personalapitoken-service/personal-api/personal-api-key/token";

const GARMIN_ACTIVITIES_URL =
  "https://personal.connectapi.garmin.com/activitylist-service/activities/search/activities";

const GARMIN_API = "https://personal.connectapi.garmin.com";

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
    headers: {
      ...cors(origin),
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store"
    }
  });
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }

  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }

  return diff === 0;
}

const validDate = value => /^\\d{4}-\\d{2}-\\d{2}$/.test(value || "");

function getDateRange(body, defaultDays) {
  const endDate = validDate(body.endDate)
    ? body.endDate
    : new Date().toISOString().slice(0, 10);

  const startDate = validDate(body.startDate)
    ? body.startDate
    : new Date(Date.now() - defaultDays * 86400000)
        .toISOString()
        .slice(0, 10);

  return { startDate, endDate };
}

async function getGarminJson(token, path) {
  const response = await fetch(GARMIN_API + path, {
    headers: {
      "Authorization": "Bearer " + token,
      "Accept": "application/json"
    },
    redirect: "follow"
  });

  const text = await response.text();

  if (!response.ok) {
    throw new Error("Garmin request failed (HTTP " + response.status + ").");
  }

  if (!text) return null;

  try {
    return JSON.parse(text);
  } catch {
    throw new Error("Garmin returned an unreadable response.");
  }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get("Origin") || "";

    if (origin !== APP_ORIGIN) {
      return new Response("Forbidden origin", { status: 403 });
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: cors(origin)
      });
    }

    const pathname = new URL(request.url).pathname;

    if (
      !["/sync", "/health"].includes(pathname) ||
      request.method !== "POST"
    ) {
      return json({ error: "Not found" }, 404, origin);
    }

    if (!env.GARMIN_API_KEY || !env.ON_SYNC_SECRET) {
      return json(
        { error: "Worker secrets are not configured." },
        500,
        origin
      );
    }

    const supplied = request.headers.get("X-ON-Sync-Secret") || "";

    if (!safeEqual(supplied, env.ON_SYNC_SECRET)) {
      return json(
        { error: "Sync password was not accepted." },
        401,
        origin
      );
    }

    try {
      let body = {};

      try {
        body = await request.json();
      } catch {}

      // Authenticate with Garmin. This is the same token flow used by
      // the original, working /sync endpoint.
      const tokenResponse = await fetch(GARMIN_TOKEN_URL, {
        method: "POST",
        headers: {
          "Authorization": "ApiKey " + env.GARMIN_API_KEY,
          "Accept": "*/*"
        },
        redirect: "follow"
      });

      if (!tokenResponse.ok) {
        return json(
          {
            error:
              "Garmin authentication failed (HTTP " +
              tokenResponse.status +
              "). Check the Garmin API key and its expiry."
          },
          502,
          origin
        );
      }

      const tokenText = (await tokenResponse.text()).trim();

      let token = tokenText;

      try {
        const parsed = JSON.parse(tokenText);
        token =
          parsed.access_token ||
          parsed.accessToken ||
          parsed.token ||
          tokenText;
      } catch {}

      if (!token || token === "[object Object]") {
        return json(
          { error: "Garmin did not return an access token." },
          502,
          origin
        );
      }

      // ORIGINAL WORKOUT SYNC ROUTE — kept intact.
      if (pathname === "/sync") {
        const datePattern = /^\\d{4}-\\d{2}-\\d{2}$/;

        const endDate = datePattern.test(body.endDate || "")
          ? body.endDate
          : new Date().toISOString().slice(0, 10);

        const startDate = datePattern.test(body.startDate || "")
          ? body.startDate
          : new Date(Date.now() - 45 * 86400000)
              .toISOString()
              .slice(0, 10);

        const url = new URL(GARMIN_ACTIVITIES_URL);

        url.search = new URLSearchParams({
          start: "0",
          limit: "50",
          startDate,
          endDate
        }).toString();

        const activitiesResponse = await fetch(url, {
          headers: {
            "Authorization": "Bearer " + token,
            "Accept": "*/*"
          },
          redirect: "follow"
        });

        const resultText = await activitiesResponse.text();

        if (!activitiesResponse.ok) {
          return json(
            {
              error:
                "Garmin activity request failed (HTTP " +
                activitiesResponse.status +
                ")."
            },
            502,
            origin
          );
        }

        let activities;

        try {
          activities = JSON.parse(resultText);
        } catch {
          return json(
            { error: "Garmin returned an unreadable activity response." },
            502,
            origin
          );
        }

        return json({ activities }, 200, origin);
      }

      // NEW HEALTH DASHBOARD ROUTE.
      const { startDate, endDate } = getDateRange(body, 14);
      const rangeQuery = new URLSearchParams({ startDate, endDate }).toString();

      const paths = {
        sleep:
          "/sleep-service/sleep/dailySleepSummariesByDate?" + rangeQuery,
        bodyBattery:
          "/wellness-service/wellness/bodyBattery/reports/daily?" + rangeQuery,
        hrv:
          "/hrv-service/hrv/daily/" + startDate + "/" + endDate,
        steps:
          "/usersummary-service/stats/steps/daily/" + startDate + "/" + endDate,
        stress:
          "/usersummary-service/stats/stress/daily/" + startDate + "/" + endDate,
        hydration:
          "/usersummary-service/stats/hydration/daily/" + startDate + "/" + endDate,
        dailySummaries:
          "/usersummary-service/v2/dailysummaries?" + rangeQuery,
        weight:
          "/weight-service/weight/range/" + startDate + "/" + endDate + "?includeAll=true",
        heartRate:
          "/wellness-service/wellness/dailyHeartRate?date=" + endDate,
        spo2:
          "/wellness-service/wellness/daily/spo2acclimation/" + endDate,
        vo2Max:
          "/metrics-service/metrics/maxmet/daily/" + startDate + "/" + endDate,
        fitnessAge:
          "/fitnessage-service/fitnessage/v2/" + endDate
      };

      // Fetch feeds independently so one unavailable Garmin category
      // does not prevent the other categories from loading.
      const entries = await Promise.all(
        Object.entries(paths).map(async ([key, path]) => {
          try {
            return [
              key,
              { ok: true, data: await getGarminJson(token, path) }
            ];
          } catch (error) {
            return [
              key,
              { ok: false, error: String(error?.message || error) }
            ];
          }
        })
      );

      const data = Object.fromEntries(entries);
      const available = Object.values(data).filter(
        item => item.ok && item.data != null
      ).length;

      return json(
        {
          startDate,
          endDate,
          generatedAt: new Date().toISOString(),
          available,
          data
        },
        200,
        origin
      );

    } catch (err) {
      console.error("Garmin sync error:", err);

      return json(
        {
          error:
            "Garmin sync failed: " +
            (err?.message || String(err))
        },
        502,
        origin
      );
    }
  }
};