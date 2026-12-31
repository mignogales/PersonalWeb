"""Script-free sign-in forms using the portfolio's VT323 type and pixel art."""
from html import escape

SITE = "https://personal.miguelnogales.com"
FONT = SITE + "/assets/fonts/VT323-Regular.ttf"
SKY = SITE + "/css/project-sky.css"
SKY_IMAGES = [SITE + "/assets/apps/stars.svg"] + [
    SITE + f"/assets/research/misc/cloud{i}.png" for i in range(1, 4)
]


def scene_url(scene, time):
    return f"{SITE}/assets/apps/{scene}-{time}.png"


def asset_policy(scene):
    if scene not in ("italian", "gardens"):
        return "style-src 'unsafe-inline';"
    images = [scene_url(scene, "day"), scene_url(scene, "night"), *SKY_IMAGES]
    return f"style-src 'unsafe-inline' {SKY}; font-src {FONT}; img-src {' '.join(images)};"


DARK = """
  color-scheme:dark;--project-sky:var(--night-sky);--project-clouds:none;
  --bg:#0a0e17;--paper:#101b2a;--soft:#1b2c40;--ink:#eef4ff;--muted:#b8c4d9;
  --line:#39516a;--edge:#8fc7ff;--link:#8fc7ff;--shadow:#03070e;--gold:#ffb85c;
  --alert:#ffb2b6;--art:url("@night");--switch:"Light ☀"
"""

STYLE = """
@font-face{font-family:VT323;src:url("@typeface") format("truetype");font-display:swap}
*{box-sizing:border-box}
:root{
  color-scheme:light;
  --bg:#dff5ff;--paper:#f8fcff;--soft:#eaf5fc;--ink:#123047;--muted:#425f73;
  --line:#b5d4e7;--edge:#1684c7;--link:#096998;--shadow:#a8cddd;--gold:#ff9d2f;
  --alert:#a33135;--art:url("@day");--switch:"Dark ☾"
}
/* Keep the theme control local to this page without enabling scripts on login. */
@media (min-width:761px) and (hover:hover){
  :root:not(:has(.switch input:checked)){@dark}
}
@media not all and (min-width:761px) and (hover:hover){
  :root:has(.switch input:checked){@dark}
}
body{
  margin:0;padding:16px 16px 24px;min-height:100svh;display:grid;place-items:center;
  font:1.35rem/1.1 VT323,"Courier New",monospace;color:var(--ink);
  background:var(--bg)
}
main{width:min(100%,420px);min-width:0}
nav{display:flex;justify-content:space-between;align-items:center;margin-bottom:12px}
a{color:var(--link);text-underline-offset:4px;display:inline-flex;align-items:center;min-height:44px}
nav a{text-decoration:none;color:var(--ink);font-size:1.25rem;padding:4px 10px;
  min-height:36px;background:var(--paper);border:2px solid var(--edge);box-shadow:3px 3px var(--shadow)}
a:hover{text-decoration:underline;text-decoration-thickness:2px}
.switch{position:relative;cursor:pointer;min-height:44px;display:grid;place-items:center}
.switch input{position:absolute;inset:0;width:100%;height:100%;opacity:0;margin:0;cursor:pointer}
.switch span{pointer-events:none;background:var(--paper);border:2px solid var(--edge);padding:5px 10px;
  min-width:85px;text-align:center;box-shadow:3px 3px var(--shadow);font-size:1.125rem;text-transform:uppercase}
.switch span:after{content:var(--switch)}
article{border:2px solid var(--edge);background:var(--paper);box-shadow:5px 5px var(--shadow)}
.art{height:clamp(110px,23svh,196px);background:var(--art) 50% 67%/cover no-repeat;
  image-rendering:pixelated;border-bottom:2px solid var(--edge)}
.content{padding:clamp(16px,5vw,26px) clamp(16px,5vw,28px) 10px}
header{display:flex;gap:10px;align-items:center;color:var(--link);font-size:1.25rem}
header:before{content:"";width:8px;height:5px;box-shadow:8px -5px var(--edge),16px 0 var(--gold);background:var(--edge);margin-right:16px}
h1{font-size:clamp(2.35rem,8vw,3rem);line-height:1;font-weight:400;text-shadow:3px 3px var(--shadow);margin:3px 0 14px}
p{margin:0 0 14px;color:var(--muted);font-size:1.2rem}
form label{display:block;margin:13px 0 5px}
form input,button{display:block;width:100%;margin:0;padding:8px 12px;min-height:46px;
  border:2px solid var(--line);border-radius:0;color:var(--ink);background:var(--soft);font:inherit}
form input:focus{border-color:var(--edge);background:var(--paper)}
:focus-visible,.switch input:focus-visible+span{outline:3px solid var(--gold);outline-offset:3px}
small{display:block;color:var(--muted);font-size:1.125rem;margin-top:5px}
button{margin:20px 0 8px;cursor:pointer;color:var(--paper);background:var(--ink);
  border-color:var(--ink);font-size:1.55rem;box-shadow:4px 4px var(--gold)}
button:hover{background:var(--link);border-color:var(--link)}
button:active,.switch:active span{transform:translate(2px,2px);box-shadow:1px 1px var(--gold)}
footer{color:var(--muted);text-align:center;font-size:1.25rem}
[role=alert]{color:var(--alert);border-left:4px solid currentColor;padding-left:10px}
@media (max-height:740px){
  body{padding-block:6px 15px}
  nav{margin-bottom:5px}
  .art{height:clamp(82px,16svh,114px);background-position:50% 75%}
  .content{padding-block:12px 5px}
  h1{font-size:2.35rem;margin-bottom:9px}
  form label{margin-top:8px}
  button{margin:12px 0 3px}
  p{margin-bottom:8px}
}
"""


def page(gateway, *, next_url, status=200, message="", signup=False, sprint_links=None):
    csrf, cookie = gateway.new_form_token()
    scene = "italian" if sprint_links else "gardens"
    app = "Italian Verb Sprint" if sprint_links else "Miguel Nogales"
    title = "Sign up" if signup else "Sign in"
    action = "/auth/login"
    button = "Create account" if signup else "Sign in"
    back = f'<a href="{SITE}/">← Home</a>'
    footer = ""
    if sprint_links:
        login_url, signup_url = sprint_links
        back = f'<a href="{SITE}/#running-projects">← Side projects</a>'
        if signup:
            action = signup_url
            footer = f'<footer>Already playing? <a href="{login_url}">Sign in</a></footer>'
        else:
            footer = f'<footer>First time? <a href="{signup_url}">Create an account</a></footer>'
    intro = "<p>This account only works in Italian Verb Sprint.</p>" if signup else ""
    next_input = "" if signup else f'<input type="hidden" name="next" value="{escape(next_url, quote=True)}">'
    alert = f'<p role="alert">{escape(message)}</p>' if message else ""
    username = 'maxlength="32" minlength="3" pattern="[a-zA-Z0-9_]{3,32}" aria-describedby="name-hint"' if signup else 'maxlength="60"'
    name_hint = '<small id="name-hint">3–32 letters, digits or _.</small>' if signup else ""
    password = 'autocomplete="new-password" minlength="12" aria-describedby="pass-hint"' if signup else 'autocomplete="current-password"'
    pass_hint = '<small id="pass-hint">Use at least 12 characters.</small>' if signup else ""
    styles = (STYLE.replace("@dark", DARK).replace("@typeface", FONT).replace("@day", scene_url(scene, "day"))
              .replace("@night", scene_url(scene, "night")))
    markup = f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · {app}</title>
<link rel="preload" href="{FONT}" as="font" type="font/ttf" crossorigin>
<link rel="stylesheet" href="{SKY}?v=20261231"><style>{styles}</style>
<body class="project-sky">
<main><nav aria-label="Website and appearance">{back}
<label class="switch"><input type="checkbox" aria-label="Switch color theme"><span aria-hidden="true"></span></label></nav>
<article><div class="art" aria-hidden="true"></div><div class="content">
<header>{app}</header><h1>{title}</h1>{intro}{alert}
<form action="{action}" method="post">
<input type="hidden" name="csrf" value="{csrf}">{next_input}
<label for="username">Username</label>
<input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" {username} required>{name_hint}
<label for="password">Password</label>
<input id="password" name="password" type="password" maxlength="256" {password} required>{pass_hint}
<button type="submit">{button} →</button></form>{footer}</div></article></main></body></html>"""
    return gateway.html(markup, status, cookie, referrer_policy="same-origin", form_scene=scene)
