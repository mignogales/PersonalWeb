export const gpuLeagueHtml = `<!doctype html>
<html lang="en" data-api="/api/personal/gpu-league" data-login="https://api.miguelnogales.com/auth/login?next=">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow,noarchive">
<title>GPU League · Titan × Ando</title>
<link rel="stylesheet" href="/gpu-league/league.css">
</head>
<body>
<div class="shell">
  <header class="topbar">
    <div class="brand"><span class="brand-mark">◆</span>GPU LEAGUE <span class="brand-muted">/ TITAN × ANDO</span></div>
    <div class="live-pill" id="livePill"><i></i><span>connecting</span></div>
  </header>

  <main>
    <section class="auth" id="auth" hidden><p></p><a href="#" hidden>Sign in</a></section>
    <section class="intro">
      <div>
        <p class="eyebrow">OFFICE GPU LEAGUE <span>·</span> <span id="rangeLabel">—</span></p>
        <h1>Who's putting the GPUs to work?</h1>
        <p class="lede">Points = how hard the GPU really works (power above idle) × your share of it × time × card speed. Light kernels on a big model earn little; holding a GPU idle earns nothing (and a 🐷).</p>
      </div>
      <nav class="tabs" id="tabs" aria-label="Period">
        <button data-period="day">Today</button>
        <button data-period="week" class="on">This week</button>
        <button data-period="month">This month</button>
        <button data-period="all">All time</button>
      </nav>
    </section>

    <section class="podium" id="podium" aria-label="Top three"></section>

    <section>
      <div class="section-heading"><h2>Standings</h2><span class="section-note">click a column to sort</span></div>
      <div class="table-wrap">
        <table class="board" id="board">
          <thead><tr>
            <th data-k="rank" class="num">#</th>
            <th data-k="name">Player</th>
            <th data-k="compute_pts" class="num sorted">Points</th>
            <th data-k="gpu_hours" class="num">GPU-h</th>
            <th data-k="efficiency" title="Average GPU intensity: power above idle ÷ (limit − idle)">Intensity</th>
            <th data-k="busy" class="num hide-sm" title="Average SM%: share of time a kernel is running, however light">Busy</th>
            <th data-k="night_pts" class="num hide-sm">Night pts</th>
            <th data-k="idle_hog_h" class="num hide-sm">Idle-hog h</th>
            <th data-k="jobs" class="num hide-sm">Jobs</th>
            <th class="hide-sm">Points per day</th>
          </tr></thead>
          <tbody></tbody>
        </table>
      </div>
      <p class="empty" id="emptyBoard" hidden>No usage recorded in this period yet.</p>
    </section>

    <section>
      <div class="section-heading"><h2>Live now</h2><span class="section-note" id="liveNote"></span></div>
      <div class="machines" id="machines"></div>
    </section>

    <details class="rules">
      <summary>How scoring works</summary>
      <div id="rules"></div>
    </details>
  </main>
  <div class="tooltip" id="tip" role="status" hidden></div>
</div>
<script type="module" src="/gpu-league/league.js"></script>
</body>
</html>
`;

export const gpuLeagueCss = `:root{color-scheme:dark;--bg:#0b0d12;--panel:#11141b;--line:#242936;--text:#f1f3f8;--text2:#b7bdc7;--muted:#858c9a;--green:#a3f56d;--cyan:#83d9ff;--amber:#f5bf63;--red:#ff747c;--gold:#f2d17a;--silver:#c9d1dc;--bronze:#d9a27a;--mono:ui-monospace,SFMono-Regular,Menlo,monospace;--sans:system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}
*{box-sizing:border-box}
body{margin:0;background:radial-gradient(ellipse at 84% -14%,#14211c 0,transparent 37%),var(--bg);color:var(--text);font-family:var(--sans);font-size:14px;min-height:100vh}
.shell{max-width:1180px;margin:auto;padding:0 40px 48px}
.topbar{height:72px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:11px;font:500 11px var(--mono);letter-spacing:.09em}.brand-mark{width:26px;height:26px;border:1px solid #354039;color:var(--green);display:grid;place-items:center}.brand-muted{color:#747c8a}
.live-pill{display:flex;align-items:center;gap:7px;border:1px solid #58472b;padding:7px 10px;color:#e5bb70;font:10px var(--mono);letter-spacing:.08em;text-transform:uppercase}.live-pill i{width:6px;height:6px;border-radius:50%;background:var(--amber)}.live-pill.on{border-color:#355333;color:var(--green)}.live-pill.on i{background:var(--green);box-shadow:0 0 8px #a3f56d80}
main{padding-top:40px}
.intro{display:flex;justify-content:space-between;align-items:flex-end;gap:24px;flex-wrap:wrap}
.eyebrow{font:10px var(--mono);letter-spacing:.12em;color:var(--muted);margin:0 0 14px}.eyebrow span{color:var(--green)}
h1{font-size:38px;line-height:1.08;letter-spacing:-.035em;margin:0;font-weight:600}.lede{color:#969daa;margin:10px 0 0;font-size:15px;max-width:620px}
.tabs{display:flex;border:1px solid var(--line)}.tabs button{background:none;border:0;border-right:1px solid var(--line);color:var(--muted);font:11px var(--mono);letter-spacing:.06em;padding:10px 14px;cursor:pointer}.tabs button:last-child{border-right:0}.tabs button:hover{color:var(--text)}.tabs button.on{background:#161b24;color:var(--green)}
.podium{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:12px;margin-top:34px;align-items:end}
.step{border:1px solid var(--line);background:linear-gradient(160deg,#141821,#101219);padding:18px 20px;position:relative;min-width:0}
.step.p1{min-height:180px;border-color:#5a4d2a}.step.p2{min-height:150px}.step.p3{min-height:135px}
.place{font:600 11px var(--mono);letter-spacing:.1em}.p1 .place{color:var(--gold)}.p2 .place{color:var(--silver)}.p3 .place{color:var(--bronze)}
.step .who{font-size:19px;font-weight:600;margin:10px 0 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.p1 .who{font-size:23px}
.step .pts{font:500 28px var(--mono);letter-spacing:-.05em}.step .pts small{font:11px var(--mono);color:var(--muted);letter-spacing:0;margin-left:4px}
.step .sub{color:var(--muted);font:11px var(--mono);margin-top:6px}.step .badges{position:absolute;top:16px;right:16px;font-size:18px;letter-spacing:2px}
.step.vacant{display:grid;place-items:center;color:#4c5361;font:11px var(--mono)}
.section-heading{display:flex;justify-content:space-between;align-items:center;margin:40px 1px 14px}h2{margin:0;font-size:16px;font-weight:500}.section-note{font:10px var(--mono);color:#707887}
.table-wrap{border:1px solid var(--line);overflow-x:auto}
.board{width:100%;border-collapse:collapse}.board th{font:500 9px var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);text-align:left;padding:11px 14px;border-bottom:1px solid var(--line);cursor:pointer;white-space:nowrap;user-select:none}.board th.sorted{color:var(--green)}.board th.sorted::after{content:" ↓"}
.board td{padding:12px 14px;border-bottom:1px solid #1b1f29;white-space:nowrap}.board tr:last-child td{border-bottom:0}.board tbody tr:hover{background:#131823}
.num{text-align:right;font-family:var(--mono)}th.num{text-align:right}.board .rank{color:var(--muted)}.board .name{font-weight:500}.board .name .anon{color:var(--muted);font-weight:400}.board .b{margin-left:6px;cursor:default}
.eff{display:flex;align-items:center;gap:9px;min-width:130px}.meter{flex:1;height:4px;background:#272d38;border-radius:2px;overflow:hidden;min-width:60px}.meter span{display:block;height:100%;background:var(--green);border-radius:0 2px 2px 0}.eff b{font:400 12px var(--mono);color:var(--text2);width:36px;text-align:right}
.spark{display:block}.spark path{fill:none;stroke:var(--green);stroke-width:2;stroke-linejoin:round;stroke-linecap:round}.spark .dot{fill:var(--green);stroke:var(--panel);stroke-width:2}.spark .hit{fill:transparent;cursor:crosshair}.spark .guide{stroke:#4a5263;stroke-width:1}
.empty{border:1px dashed #333a46;padding:22px;color:#9ca3af;margin:0}
.machines{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.machine{border:1px solid var(--line);background:linear-gradient(160deg,#131720,#101219)}.machine.stale{opacity:.6}
.machine-head{display:flex;justify-content:space-between;padding:15px 18px;border-bottom:1px solid #222733}.machine-head b{font-size:14px}.machine-head span{font:10px var(--mono);color:var(--muted)}
.gpu{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:12px;align-items:center;padding:11px 18px;border-bottom:1px solid #1b1f29}.gpu:last-child{border-bottom:0}
.gpu .gname{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gpu .gname small{font:9px var(--mono);color:#747d8b;margin-right:6px}
.gpu .users{font:11px var(--mono);color:var(--text2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.gpu .users.free{color:#5c6472}
.gm{display:flex;align-items:center;gap:8px}.gm b{font:400 11px var(--mono);color:var(--text2);width:34px;text-align:right}.meter.mem span{background:var(--cyan)}
.rules{margin-top:36px;border:1px solid var(--line);padding:14px 18px;color:var(--text2);line-height:1.6}.rules summary{cursor:pointer;font:11px var(--mono);letter-spacing:.06em;color:var(--muted)}.rules dl{display:grid;grid-template-columns:max-content 1fr;gap:4px 18px;margin:14px 0 0}.rules dt{font:12px var(--mono);color:var(--text)}.rules dd{margin:0}
.tooltip{position:fixed;pointer-events:none;background:#1a1f2a;border:1px solid #343b49;padding:6px 9px;font:11px var(--mono);color:var(--text);z-index:10;white-space:nowrap}
@media(max-width:820px){.shell{padding:0 18px 30px}.podium{grid-template-columns:1fr}.step.p1{order:-1}.step{min-height:0!important}.machines{grid-template-columns:1fr}.hide-sm{display:none}h1{font-size:30px}}
.auth{margin:28px 0;padding:18px 22px;border:1px solid var(--line,#2a2f3a);border-radius:14px;display:flex;gap:16px;align-items:center;justify-content:space-between}.auth p{margin:0}.auth a{color:inherit;font-weight:700;padding:8px 14px;border-radius:999px;border:1px solid currentColor;text-decoration:none}[hidden]{display:none!important}
`;

export const gpuLeagueScript = `// GPU League page. Reads <API>/league, <API>/live and <API>/meta; no other data.
// <html data-api="..."> sets the API base (default /api). No inline styles, so it runs under a strict CSP.
const API = document.documentElement.dataset.api || "/api";
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const f1 = (x) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
const state = { period: new URLSearchParams(location.search).get("period") || "week", sort: "compute_pts", data: null };

const tip = $("#tip");
function showTip(e, html) { tip.innerHTML = html; tip.hidden = false; tip.style.left = e.clientX + 12 + "px"; tip.style.top = e.clientY - 34 + "px"; }
const hideTip = () => { tip.hidden = true; };

async function get(path) {
  const r = await fetch(API + path, { cache: "no-store", credentials: "same-origin" });
  if (r.status === 401 || r.status === 403) showAuth(r.status);
  if (!r.ok) throw new Error(path + " → " + r.status);
  return r.json();
}
function showAuth(status) {
  const box = $("#auth");
  if (!box || !box.hidden) return;
  box.hidden = false;
  box.querySelector("p").textContent = status === 401 ? "Sign in with your office account to see the league." : "Your account doesn't have access to the GPU league yet. Ask Miguel to add it.";
  const a = box.querySelector("a"), login = document.documentElement.dataset.login;
  a.hidden = status !== 401 || !login;
  if (login) a.href = login + encodeURIComponent(location.href);
}
// Meter widths come from data-w, set through the CSSOM (allowed by style-src 'self').
const applyWidths = (root) => root.querySelectorAll("[data-w]").forEach((el) => { el.style.width = el.dataset.w + "%"; });

function sparkline(series) {
  const W = 120, H = 28, P = 4;
  if (series.length < 2) return \`<span class="section-note">\${series.length ? f1(series[0][1]) + " pts" : "—"}</span>\`;
  const max = Math.max(...series.map((s) => s[1])) || 1;
  const x = (i) => P + (i * (W - 2 * P)) / (series.length - 1), y = (v) => H - P - (v / max) * (H - 2 * P);
  const d = series.map((s, i) => \`\${i ? "L" : "M"}\${x(i).toFixed(1)},\${y(s[1]).toFixed(1)}\`).join("");
  const step = (W - 2 * P) / (series.length - 1);
  const hits = series.map((s, i) => \`<rect class="hit" x="\${x(i) - step / 2}" y="0" width="\${step}" height="\${H}" data-i="\${i}"/>\`).join("");
  return \`<svg class="spark" width="\${W}" height="\${H}" viewBox="0 0 \${W} \${H}" role="img" aria-label="Points per day"
    data-s='\${esc(JSON.stringify(series))}'><path d="\${d}"/><line class="guide" x1="0" x2="0" y1="0" y2="\${H}" visibility="hidden"/><circle class="dot" r="4" visibility="hidden"/>\${hits}</svg>\`;
}
function wireSparks() {
  for (const svg of document.querySelectorAll(".spark")) {
    const series = JSON.parse(svg.dataset.s), guide = svg.querySelector(".guide"), dot = svg.querySelector(".dot");
    const W = 120, H = 28, P = 4, max = Math.max(...series.map((s) => s[1])) || 1;
    svg.addEventListener("mousemove", (e) => {
      const i = e.target.dataset?.i; if (i === undefined) return;
      const cx = P + (i * (W - 2 * P)) / (series.length - 1), cy = H - P - (series[i][1] / max) * (H - 2 * P);
      guide.setAttribute("x1", cx); guide.setAttribute("x2", cx); guide.setAttribute("visibility", "visible");
      dot.setAttribute("cx", cx); dot.setAttribute("cy", cy); dot.setAttribute("visibility", "visible");
      showTip(e, \`\${esc(series[i][0])} · <b>\${f1(series[i][1])}</b> pts\`);
    });
    svg.addEventListener("mouseleave", () => { guide.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); hideTip(); });
  }
}

const badgeHtml = (r) => r.badges.map((b) => \`<span class="b" title="\${esc(b.label)}" data-tip="\${esc(b.label)}">\${esc(b.emoji)}</span>\`).join("");
const nameHtml = (r) => r.listed ? esc(r.name) : \`<span class="anon">\${esc(r.name)}</span>\`;

function renderPodium(board) {
  const slot = (r, p) => r
    ? \`<div class="step p\${p}"><div class="place">\${["", "1ST", "2ND", "3RD"][p]}</div><div class="badges">\${badgeHtml(r)}</div>
        <div class="who">\${nameHtml(r)}</div><div class="pts">\${f1(r.compute_pts)}<small>pts</small></div>
        <div class="sub">\${f1(r.gpu_hours)} GPU-h · \${(r.efficiency * 100).toFixed(0)}% intensity</div></div>\`
    : \`<div class="step p\${p} vacant">open spot</div>\`;
  $("#podium").innerHTML = slot(board[1], 2) + slot(board[0], 1) + slot(board[2], 3);
}

function renderBoard() {
  const { board } = state.data;
  const k = state.sort;
  const rows = [...board].sort((a, b) => (k === "name" ? a.name.localeCompare(b.name) : k === "rank" ? a.rank - b.rank : b[k] - a[k]));
  for (const th of document.querySelectorAll(".board th")) th.classList.toggle("sorted", th.dataset.k === k);
  $("#board tbody").innerHTML = rows.map((r) => \`<tr>
    <td class="num rank">\${r.rank}</td>
    <td class="name">\${nameHtml(r)}\${badgeHtml(r)}</td>
    <td class="num"><b>\${f1(r.compute_pts)}</b></td>
    <td class="num">\${f1(r.gpu_hours)}</td>
    <td><div class="eff"><div class="meter"><span data-w="\${(r.efficiency * 100).toFixed(1)}"></span></div><b>\${(r.efficiency * 100).toFixed(0)}%</b></div></td>
    <td class="num hide-sm">\${(r.busy * 100).toFixed(0)}%</td>
    <td class="num hide-sm">\${f1(r.night_pts)}</td>
    <td class="num hide-sm">\${f1(r.idle_hog_h)}</td>
    <td class="num hide-sm">\${r.jobs}</td>
    <td class="hide-sm">\${sparkline(r.series)}</td></tr>\`).join("");
  $("#emptyBoard").hidden = board.length > 0;
  $(".table-wrap").hidden = board.length === 0;
  wireSparks();
  applyWidths($("#board"));
}

async function loadLeague() {
  for (const b of document.querySelectorAll("#tabs button")) b.classList.toggle("on", b.dataset.period === state.period);
  state.data = await get(\`/league?period=\${state.period}\`);
  const { from, to, period } = state.data;
  $("#rangeLabel").textContent = period === "all" ? "ALL TIME" : from === to ? from : \`\${from} → \${to}\`;
  renderPodium(state.data.board);
  renderBoard();
}

async function loadLive() {
  const pill = $("#livePill");
  try {
    const { hosts } = await get("/live");
    const anyOn = hosts.some((h) => h.online);
    pill.classList.toggle("on", anyOn);
    pill.querySelector("span").textContent = anyOn ? "live" : "collectors offline";
    $("#liveNote").textContent = \`updated \${new Date().toLocaleTimeString()}\`;
    $("#machines").innerHTML = hosts.map((h) => \`<div class="machine \${h.online ? "" : "stale"}">
      <div class="machine-head"><b>\${esc(h.host[0].toUpperCase() + h.host.slice(1))}</b><span>\${h.online ? "online" : "last seen " + Math.round(h.age_s / 60) + " min ago"}</span></div>
      \${h.gpus.map((g) => \`<div class="gpu">
        <div class="gname"><small>\${g.idx}</small>\${esc(g.name.replace("NVIDIA ", "").replace("GeForce ", ""))}</div>
        <div class="gm" title="GPU utilization"><div class="meter"><span data-w="\${g.util ?? 0}"></span></div><b>\${g.util ?? "–"}%</b></div>
        <div class="users \${g.users.length ? "" : "free"}">\${g.users.length ? g.users.map(esc).join(", ") : "free"}</div>
      </div>\`).join("")}</div>\`).join("") || \`<p class="empty">No collector has reported yet.</p>\`;
    applyWidths($("#machines"));
  } catch {
    pill.classList.remove("on");
    pill.querySelector("span").textContent = "offline";
  }
}

async function loadRules() {
  const { metrics, weights } = await get("/meta");
  $("#rules").innerHTML = \`<dl>\${Object.entries(metrics).map(([k, v]) => \`<dt>\${esc(k)}</dt><dd>\${esc(v)}</dd>\`).join("")}</dl>
    <p>Card weights (relative FP32 speed, TITAN V = 1): \${Object.entries(weights).map(([n, w]) => \`\${esc(n.replace("NVIDIA ", ""))} ×\${w}\`).join(" · ")}.
    Samples every 30 s; days follow Zurich time. Names are the Unix usernames on Titan and Ando.</p>\`;
}

$("#tabs").addEventListener("click", (e) => {
  const p = e.target.dataset?.period; if (!p) return;
  state.period = p;
  history.replaceState(null, "", \`?period=\${p}\`);
  loadLeague();
});
$("#board thead").addEventListener("click", (e) => {
  const k = e.target.closest("th")?.dataset.k; if (!k || !state.data) return;
  state.sort = k; renderBoard();
});
document.addEventListener("mouseover", (e) => { const t = e.target.closest?.("[data-tip]"); if (t) t.onmousemove = (ev) => showTip(ev, esc(t.dataset.tip)); });
document.addEventListener("mouseout", (e) => { if (e.target.closest?.("[data-tip]")) hideTip(); });

loadLeague().catch(() => { $("#emptyBoard").hidden = false; $("#emptyBoard").textContent = "Couldn't load the league right now."; });
loadLive();
loadRules().catch(() => {});
setInterval(loadLive, 30000);
setInterval(() => loadLeague().catch(() => {}), 300000);
`;
