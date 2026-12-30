import { handleMeetingComments } from "./aiside-comments.js";
import { handleVocabulary } from "./vocabulary.js";
import { handleCalories } from "./calories.js";
import { handleOffice } from "./office.js";
import { handleItalian } from "./italian.js";
import { handleChat } from "./chat.js";
import { handlePersonalSSO } from "./personal-sso.js";
import { guardAppPage, sharedIdentity } from "./sso.js";

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/apps/vocabulary" || url.pathname.startsWith("/apps/vocabulary/") || url.pathname === "/api/vocabulary" || url.pathname.startsWith("/api/vocabulary/")) return handleVocabulary(request, env);
    if (url.pathname === "/api/aiside/comments") {
      try { return await handleMeetingComments(request, env); }
      catch { return Response.json({ error: "Comments are temporarily unavailable. Please try again." }, { status: 503 }); }
    }

    if (url.pathname === "/gpu-league" || url.pathname.startsWith("/gpu-league/") ||
        url.pathname === "/personal" || url.pathname.startsWith("/personal/") ||
        url.pathname.startsWith("/api/personal/") || url.pathname.startsWith("/api/dashboard/") ||
        url.pathname === "/apps/dashboard" || url.pathname.startsWith("/apps/dashboard/")) {
      return handlePersonalSSO(request, env);
    }

    if (url.pathname.startsWith("/calories/api/")) return handleCalories(request, env);

    if (url.pathname.startsWith("/api/office/")) return handleOffice(request, env);

    if (url.pathname.startsWith("/api/italian/")) return handleItalian(request, env);

    if (url.pathname === "/api/chat") {
      const identity = await sharedIdentity(request);
      if (!identity) return Response.json({ error: "Sign in required" }, { status: 401 });
      if (!identity.apps.includes("chat")) return Response.json({ error: "No access to Chat Lab" }, { status: 403 });
      const limiter = env.CHAT_LIMITER || env.PERSONAL_LOGIN_LIMITER;
      if (limiter) {
        const { success } = await limiter.limit({ key: `chat:${identity.user.id}` });
        if (!success) return Response.json({ error: "Demasiados mensajes seguidos. Espera un minuto." }, { status: 429, headers: { "Cache-Control": "no-store", "Retry-After": "60" } });
      }
      const headers = new Headers(request.headers);
      headers.set("X-Chat-Password", env.CHAT_TEST_PASSWORD || "");
      return handleChat(new Request(request, { headers }), env);
    }

    if (url.pathname === "/apps/office-scheduler/config.json") {
      return Response.json(
        {
          apiBase: env.OFFICE_SCHEDULER_API_BASE || ""
        },
        {
          headers: {
            "Cache-Control": "no-store"
          }
        }
      );
    }

    const staticApp = url.pathname.startsWith("/calories/") ? "calories" :
      url.pathname.startsWith("/italian/") ? "italian" :
      url.pathname.startsWith("/apps/chat-lab/") ? "chat" :
      url.pathname.startsWith("/apps/office-scheduler/") ? "office" : null;
    if (staticApp) {
      const denial = await guardAppPage(request, staticApp);
      if (denial) return denial;
    }

    const response = await env.ASSETS.fetch(request);
    const meeting = url.pathname.match(/^\/aiside\/meetings\/([a-z0-9][a-z0-9-]{0,79})(?:\/|\/index.html)?$/);
    if (meeting && response.status === 200 && (response.headers.get("Content-Type") || "").includes("text/html")) {
      return new HTMLRewriter().on("body", {
        element(element) { element.append(`<script src="/aiside/comments.js" data-meeting="${meeting[1]}"></script>`, { html: true }); }
      }).transform(response);
    }
    return response;
  }
};
