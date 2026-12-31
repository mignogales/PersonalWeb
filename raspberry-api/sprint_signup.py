"""Public registration is limited to Italian Verb Sprint."""
from contextlib import closing
import re
import sqlite3
import time
from urllib.parse import parse_qs, quote, urlsplit

import auth_forms
import italian
import shared_auth as auth

HOME = "https://personal.miguelnogales.com/italian/"
LOGIN = "/auth/login?next=" + quote(HOME, safe="")
SIGNUP = "/auth/register/italian"


def destination(url):
    return urlsplit(url).path in ("/italian", "/italian/", "/italian/index.html") and url.startswith(
        ("https://personal.miguelnogales.com/", "https://miguelnogales.com/"))


def page(gateway, *, signup=True, message="", status=200, next_url=HOME):
    if destination(next_url):
        next_url = HOME + ("?" + urlsplit(next_url).query if urlsplit(next_url).query else "")
    return auth_forms.page(gateway, next_url=next_url, status=status, message=message,
                           signup=signup, sprint_links=(LOGIN, SIGNUP))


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
