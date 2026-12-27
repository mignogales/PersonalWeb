import { guardAppPage } from "./sso.js";
import { gpuLeagueHtml, gpuLeagueCss, gpuLeagueScript } from "./gpu-league-views.js";

// GPU League data proxy. The page shell is static; every number needs the office sign-in,
// which the Pi checks (require("office")) using the forwarded session cookie.
export async function handleGpuLeague(request) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (request.method !== "GET") return Response.json({ error: "Method not allowed" }, { status: 405, headers });
  const url = new URL(request.url);
  const view = url.pathname.slice("/api/personal/gpu-league/".length);
  if (!["league", "live", "meta"].includes(view)) return Response.json({ error: "Not found" }, { status: 404, headers });
  const query = new URLSearchParams();
  const period = url.searchParams.get("period"), date = url.searchParams.get("date");
  if (period && /^(day|week|month|all)$/.test(period)) query.set("period", period);
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) query.set("date", date);
  try {
    const response = await fetch(`https://api.miguelnogales.com/gpu-league/${view}${query.size ? "?" + query : ""}`, {
      method: "GET",
      headers: { Cookie: request.headers.get("Cookie") || "", Accept: "application/json" },
      redirect: "manual", signal: AbortSignal.timeout(20000),
    });
    if (![200, 401, 403, 503].includes(response.status) || !response.headers.get("Content-Type")?.includes("application/json")) throw Error("Unavailable");
    return new Response(response.body, { status: response.status, headers: { ...headers, "Content-Type": "application/json" } });
  } catch {
    return Response.json({ error: "The GPU league is temporarily unavailable." }, { status: 503, headers });
  }
}
// Page shell for /gpu-league (no data in it); the HTML needs the office sign-in.
export async function handleGpuLeaguePage(request, headers) {
  const path = new URL(request.url).pathname;
  const pages = {
    "/gpu-league": [gpuLeagueHtml, "text/html"],
    "/gpu-league/": [gpuLeagueHtml, "text/html"],
    "/gpu-league/league.css": [gpuLeagueCss, "text/css"],
    "/gpu-league/league.js": [gpuLeagueScript, "application/javascript"],
  };
  if (!Object.hasOwn(pages, path)) return new Response("Not found", { status: 404, headers });
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", { status: 405, headers });
  const [body, type] = pages[path];
  if (type === "text/html") {
    const denial = await guardAppPage(request, "office");
    if (denial) return denial;
  }
  return new Response(request.method === "HEAD" ? null : body, { headers: { ...headers, "Content-Type": `${type}; charset=utf-8` } });
}
