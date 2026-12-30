"""Public registration is limited to Italian Verb Sprint."""
from contextlib import closing
import html
import re
import sqlite3
import time
from urllib.parse import parse_qs, quote, urlsplit

import italian
import shared_auth as auth

HOME = "https://personal.miguelnogales.com/italian/"
LOGIN = "/auth/login?next=" + quote(HOME, safe="")
SIGNUP = "/auth/register/italian"


def destination(url):
    return urlsplit(url).path in ("/italian", "/italian/", "/italian/index.html") and url.startswith(
        ("https://personal.miguelnogales.com/", "https://miguelnogales.com/"))


STYLE = """
*{box-sizing:border-box}
:root{color-scheme:light;--bg:#dff5ff;--paper:#f8fcff;--ink:#123047;--link:#096998;--edge:#a8cddd;--alert:#a33135}
@media(prefers-color-scheme:dark){
:root{color-scheme:dark;--bg:#0a0e17;--paper:#101b2a;--ink:#e0f3ff;--link:#80d2ff;--edge:#274562;--alert:#ffa7a2}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.45 system-ui,sans-serif;
min-height:100svh;display:grid;align-content:center;padding:24px 16px}
main{width:min(100%,25rem);min-width:0;margin:auto;background:var(--paper);border:2px solid var(--ink);
box-shadow:5px 5px var(--edge);padding:clamp(16px,5vw,28px)}
header,h1,button{font-family:ui-monospace,Menlo,monospace;font-weight:bold}
header{font-size:.94rem;display:flex;align-items:center;gap:10px}
header:before{content:'';flex:none;width:24px;height:16px;border:1px solid var(--ink);
background:linear-gradient(to right,#19926a 33%,#fff 33% 67%,#d94c3e 67%)}
h1{font-size:clamp(1.5rem,6.8vw,2rem);line-height:1.15;letter-spacing:-.05em;margin:24px 0 8px}
p{margin:0 0 18px}label{display:block;font-weight:600;margin-top:16px}
input,button{width:100%;margin-top:5px;padding:10px 12px;font-size:16px;border:2px solid var(--ink);
border-radius:0;color:var(--ink);background:var(--paper);min-height:46px}
input{font:inherit}button{margin:22px 0 14px;background:var(--ink);color:var(--paper);cursor:pointer}
a{color:var(--link);text-underline-offset:3px;display:inline-block;padding:10px 0}
small{display:block;margin-top:4px}small,[role=alert]{font-size:.9rem}
[role=alert]{color:var(--alert);font-weight:bold}
:focus-visible{outline:3px solid var(--link);outline-offset:3px}
"""


def page(gateway, *, signup=True, message="", status=200, next_url=HOME):
    csrf, cookie = gateway.new_form_token()
    title = "Create an account" if signup else "Sign in"
    action = SIGNUP if signup else "/auth/login"
    button = "Create account" if signup else "Sign in"
    intro = ("Save your practice across devices. This account only works in Italian Verb Sprint."
             if signup else "Pick up where you left off.")
    if destination(next_url):
        next_url = HOME + ("?" + urlsplit(next_url).query if urlsplit(next_url).query else "")
    next_input = "" if signup else f'<input type="hidden" name="next" value="{html.escape(next_url, quote=True)}">'
    alert = f'<p role="alert">{html.escape(message)}</p>' if message else ""
    username = 'maxlength="32" minlength="3" pattern="[a-zA-Z0-9_]{3,32}" aria-describedby="name-hint"' if signup else 'maxlength="60"'
    name_hint = '<small id="name-hint">3–32 letters (a–z), numbers or underscores.</small>' if signup else ""
    password = 'autocomplete="new-password" minlength="12" aria-describedby="pass-hint"' if signup else 'autocomplete="current-password"'
    pass_hint = '<small id="pass-hint">Use at least 12 characters.</small>' if signup else ""
    link = (f'Already playing? <a href="{LOGIN}">Sign in</a>' if signup else
            f'First time? <a href="{SIGNUP}">Create an account</a>')
    markup = f"""<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title} · Italian Verb Sprint</title><style>{STYLE}</style>
<main><header>Italian Verb Sprint</header><h1>{title}</h1><p>{intro}</p>{alert}
<form action="{action}" method="post">
<input type="hidden" name="csrf" value="{csrf}">{next_input}
<label for="username">Username</label>
<input id="username" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" {username} required>{name_hint}
<label for="password">Password</label>
<input id="password" name="password" type="password" maxlength="256" {password} required>{pass_hint}
<button type="submit">{button} →</button></form>{link}</main></html>"""
    return gateway.html(markup, status, cookie, referrer_policy="same-origin", sprint_form=True)


def allowed(source):
    # Separate from sign-in throttling. Bound aggregate work as well as each address.
    now = int(time.time())
    with auth.connect() as db:
        db.execute("BEGIN IMMEDIATE")
        db.execute("DELETE FROM attempts WHERE started<?", (now - 900,))
        for key, limit in (("register:ip:" + source[:80], 6), ("register:all", 60)):
            row = db.execute("SELECT count FROM attempts WHERE source=?", (key,)).fetchone()
            if row and row[0] >= limit:
                return False
            db.execute("""INSERT INTO attempts VALUES (?,?,1)
                          ON CONFLICT(source) DO UPDATE SET count=count+1""", (key, now))
    return True


def register(gateway, user):
    if user:
        if gateway.command == "GET":
            return gateway.redirect(HOME if "italian" in user["grants"] else "/auth/")
        return gateway.send_json(409, {"error": "Sign out before creating a new account"})
    if gateway.command == "GET":
        return page(gateway)
    if gateway.command != "POST":
        return gateway.send_json(405, {"error": "Method not allowed"})
    if gateway.headers.get_content_type() != "application/x-www-form-urlencoded":
        return gateway.send_json(415, {"error": "Expected form data"})
    try:
        body = gateway.read_body(4096)
        form = parse_qs(body.decode(), keep_blank_values=True, max_num_fields=3, errors="strict")
        if set(form) != {"username", "password", "csrf"}:
            raise ValueError
    except italian.APIError as error:
        return gateway.send_json(error.status, {"error": error.message})
    except ValueError:
        return page(gateway, message="Reload this page and try again.", status=400)
    if (gateway.headers.get("Sec-Fetch-Site") == "cross-site"
            or (gateway.headers.get("Origin") and not gateway.same_origin_login())
            or not gateway.valid_form_token(form["csrf"][0])):
        return page(gateway, message="Please reload this page and try again.", status=403)
    name, password = form["username"][0].strip(), form["password"][0]
    if not re.fullmatch(r"[a-zA-Z0-9_]{3,32}", name) or not 12 <= len(password) <= 256:
        return page(gateway, message="Check the username and password requirements below.", status=400)
    if not allowed(gateway.headers.get("CF-Connecting-IP", gateway.client_address[0])):
        return page(gateway, message="Too many attempts. Try again in 15 minutes.", status=429)
    # Reserve legacy Italian names even when they have no shared account.
    with closing(italian.connect()) as db:
        taken = db.execute("SELECT 1 FROM accounts WHERE name_key=?", (name.casefold(),)).fetchone()
    try:
        if taken:
            raise sqlite3.IntegrityError
        uid = auth.create_user(name, password, sprint_only=True)
    except sqlite3.IntegrityError:
        return page(gateway, message="Choose a different username or sign in.", status=409)
    return gateway.redirect(HOME, auth.cookie(auth.issue_session(uid), gateway.public_https()))
