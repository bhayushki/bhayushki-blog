#!/usr/bin/env python3
"""
Owner-only chat console for the blog API.

It is a small command console, not an AI model. It talks to the site's Worker
API, so it can check the site, sign in as the owner, list posts, publish,
delete and run a deploy.

The owner password is typed without echo and is kept in memory only. Write
commands ask for confirmation. `--read-only` blocks every write command.

Usage:
    python3 scripts/owner_chat.py --base-url http://localhost:3000
    python3 scripts/owner_chat.py --base-url https://bhayushki.dpdns.org
    OWNER_PASSWORD=... python3 scripts/owner_chat.py --self-test
"""

from __future__ import annotations

import argparse
import getpass
import json
import os
import subprocess
import sys
import urllib.error
import urllib.parse
import urllib.request
from http.cookiejar import CookieJar
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_URL = os.environ.get("BLOG_URL", "http://127.0.0.1:3000")


class ChatError(Exception):
    """A command or API error that should be shown to the owner."""


class ApiError(ChatError):
    def __init__(self, status: int, message: str):
        self.status = status
        super().__init__(message)


def yes_no(value: Any) -> str:
    return "yes" if value else "no"


class ApiClient:
    def __init__(self, base_url: str, timeout: float = 20.0):
        self.base = base_url.rstrip("/")
        self.timeout = timeout
        self.jar = CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.jar))
        self.admin: dict[str, Any] | None = None

    def _request(self, method: str, path: str, payload: Any = None) -> Any:
        headers = {"Accept": "application/json", "User-Agent": "bhayushki-owner-chat/1.0"}
        data = None
        if method not in ("GET", "HEAD"):
            # The Worker rejects writes without this header (CSRF guard).
            headers["x-requested-with"] = "fetch"
        if payload is not None:
            data = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers["Content-Type"] = "application/json"

        request = urllib.request.Request(f"{self.base}{path}", data=data, headers=headers, method=method)
        try:
            with self.opener.open(request, timeout=self.timeout) as response:
                raw = response.read()
                status = response.status
        except urllib.error.HTTPError as error:
            raw = error.read()
            raise ApiError(error.code, self._error_message(raw, error.code)) from None
        except urllib.error.URLError as error:
            raise ApiError(0, f"Cannot reach {self.base}: {error.reason}") from None

        if not raw:
            return {}
        try:
            return json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            raise ApiError(status, "The API did not return JSON.") from None

    @staticmethod
    def _error_message(raw: bytes, status: int) -> str:
        try:
            body = json.loads(raw.decode("utf-8"))
            if isinstance(body, dict) and isinstance(body.get("error"), str):
                return body["error"]
        except (UnicodeDecodeError, json.JSONDecodeError):
            pass
        return f"The API returned {status}."

    def health(self) -> dict[str, Any]:
        return self._request("GET", "/api/health")

    def me(self) -> dict[str, Any]:
        return self._request("GET", "/api/me")

    def posts(self) -> dict[str, Any]:
        return self._request("GET", "/api/posts")

    def one_post(self, slug: str) -> dict[str, Any]:
        return self._request("GET", f"/api/posts/{urllib.parse.quote(slug, safe='')}")

    def signin(self, identifier: str, password: str) -> dict[str, Any]:
        self._request("POST", "/api/sign-in", {"identifier": identifier, "password": password})
        me = self.me()
        admin = me.get("admin")
        if not isinstance(admin, dict):
            raise ChatError("Sign-in did not create a session.")
        if admin.get("role") != "owner":
            self._request("POST", "/api/sign-out")
            raise ChatError("That account is not the owner.")
        self.admin = admin
        return admin

    def signout(self) -> None:
        try:
            self._request("POST", "/api/sign-out")
        finally:
            self.admin = None

    def require_owner(self) -> None:
        if not self.admin or self.admin.get("role") != "owner":
            raise ChatError("Sign in as the owner first. Type: signin")

    def team(self) -> dict[str, Any]:
        self.require_owner()
        return self._request("GET", "/api/team")

    def save_post(self, post: dict[str, Any]) -> dict[str, Any]:
        self.require_owner()
        return self._request("POST", "/api/admin/posts", {"post": post})

    def delete_post(self, slug: str) -> dict[str, Any]:
        self.require_owner()
        return self._request("DELETE", f"/api/admin/posts/{urllib.parse.quote(slug, safe='')}")


class OwnerChat:
    def __init__(self, client: ApiClient, read_only: bool):
        self.client = client
        self.read_only = read_only

    def run(self) -> None:
        print("Bhayushki owner console")
        print(f"API: {self.client.base}")
        if self.read_only:
            print("Read-only mode: publish, delete and deploy are blocked.")
        print("Type help for commands. Type quit to leave.")
        while True:
            prompt = "owner [read-only]> " if self.read_only else "owner> "
            try:
                line = input(prompt).strip()
            except (EOFError, KeyboardInterrupt):
                print()
                break
            if not line:
                continue
            command, _, rest = line.partition(" ")
            try:
                if not self.dispatch(command.lower(), rest.strip()):
                    break
            except ChatError as error:
                print(f"Error: {error}")
        print("Goodbye.")

    def dispatch(self, command: str, rest: str) -> bool:
        if command in ("quit", "exit", "q"):
            return False
        if command in ("help", "?"):
            self.show_help()
        elif command in ("health", "status"):
            self.show_health()
        elif command in ("posts", "list"):
            self.show_posts(rest)
        elif command in ("show", "post"):
            self.show_post(rest)
        elif command in ("signin", "login"):
            self.signin(rest)
        elif command in ("signout", "logout"):
            self.signout()
        elif command in ("whoami", "me"):
            self.whoami()
        elif command == "team":
            self.show_team()
        elif command in ("publish", "update"):
            self.publish(rest)
        elif command in ("delete", "remove"):
            self.delete(rest)
        elif command == "deploy-check":
            self.deploy_check()
        elif command == "deploy":
            self.deploy()
        else:
            print("Unknown command. Type help for the list.")
        return True

    def show_help(self) -> None:
        print(
            "\n".join(
                [
                    "health              check the API, D1 and GitHub",
                    "posts [n]           list posts (default 10)",
                    "show <slug>         show one post",
                    "signin              owner sign-in; password is hidden",
                    "signout             end the owner session",
                    "whoami              show the current session",
                    "team                list the five admin slots (owner only)",
                    "publish <file.json> create or update a post (owner only)",
                    "delete <slug>       delete a post (owner only)",
                    "deploy-check        check health and print the deploy steps",
                    "deploy              run bunx wrangler deploy (owner only)",
                    "quit                leave",
                ]
            )
        )

    def show_health(self) -> None:
        data = self.client.health()
        print(f"API: {yes_no(data.get('ok'))}  database: {yes_no(data.get('db'))}  GitHub: {yes_no(data.get('github'))}")

    def show_posts(self, rest: str) -> None:
        limit = 10
        if rest:
            try:
                limit = max(1, min(50, int(rest)))
            except ValueError:
                raise ChatError("Use: posts [number]") from None
        data = self.client.posts()
        posts = data.get("posts") or []
        print(f"{len(posts)} posts")
        for post in posts[:limit]:
            print(f"- {post.get('date', '')}  {post.get('slug', '')}  {post.get('title', '')}")

    def show_post(self, rest: str) -> None:
        if not rest:
            raise ChatError("Use: show <slug>")
        data = self.client.one_post(rest)
        post = data.get("post")
        if not isinstance(post, dict):
            raise ChatError("That post was not found.")
        print(f"{post.get('title', '')}")
        print(f"{post.get('date', '')} · {post.get('category', '')} · {post.get('author', '')}")
        if post.get("tags"):
            print("Tags: " + ", ".join(str(tag) for tag in post["tags"]))
        print(f"Slug: {post.get('slug', '')}")
        print(f"Summary: {post.get('dek', '')}")
        print(f"Blocks: {len(post.get('body') or [])}")
        files = post.get("files") or []
        if files:
            print("Files: " + ", ".join(str(item.get("releaseAsset", "")) for item in files))

    def signin(self, rest: str) -> None:
        if self.client.admin:
            print("Already signed in. Type whoami, or signout first.")
            return
        default_name = rest or "Admin"
        identifier = input(f"Owner email or username [{default_name}]: ").strip() or default_name
        password = getpass.getpass("Owner password: ")
        if not password:
            raise ChatError("No password entered.")
        admin = self.client.signin(identifier, password)
        print(f"Signed in as {admin.get('username', '')} (owner).")

    def signout(self) -> None:
        if not self.client.admin:
            print("Not signed in.")
            return
        self.client.signout()
        print("Signed out.")

    def whoami(self) -> None:
        data = self.client.me()
        admin = data.get("admin")
        print(f"Database: {yes_no(data.get('db'))}  Setup page open: {yes_no(data.get('setup'))}")
        if isinstance(admin, dict):
            print(f"Signed in as {admin.get('username', '')} <{admin.get('email', '')}> role={admin.get('role', '')}")
        else:
            print("Not signed in.")

    def show_team(self) -> None:
        data = self.client.team()
        admins = data.get("admins") or []
        print(f"{len(admins)} slots")
        for admin in admins:
            state = "active" if admin.get("active") else "pending"
            print(f"- {admin.get('username', '')} <{admin.get('email', '')}> {admin.get('role', '')} ({state})")

    def publish(self, rest: str) -> None:
        if self.read_only:
            raise ChatError("Read-only mode blocks publish.")
        self.client.require_owner()
        if not rest:
            raise ChatError("Use: publish <file.json>")
        path = Path(rest).expanduser()
        if not path.is_file():
            raise ChatError(f"No file at {path}")
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as error:
            raise ChatError(f"Cannot read that JSON: {error}") from None
        post = data.get("post") if isinstance(data, dict) and "post" in data else data
        if not isinstance(post, dict):
            raise ChatError("The file must contain a post object.")
        title = str(post.get("title", "")).strip()
        slug = str(post.get("slug", "")).strip()
        if not title or not slug:
            raise ChatError("The post needs a title and a slug.")
        print(f"Publish: {title}  (/blog/{slug})")
        if input("Type yes to publish: ").strip().lower() != "yes":
            print("Cancelled.")
            return
        result = self.client.save_post(post)
        saved = result.get("post") if isinstance(result.get("post"), dict) else {}
        print(f"Saved {saved.get('slug', slug)}.")
        github = result.get("github") if isinstance(result.get("github"), dict) else {}
        if github.get("commit"):
            print(f"GitHub commit: {github['commit']}")

    def delete(self, rest: str) -> None:
        if self.read_only:
            raise ChatError("Read-only mode blocks delete.")
        self.client.require_owner()
        if not rest:
            raise ChatError("Use: delete <slug>")
        print(f"Delete: {rest}")
        if input("Type yes to delete: ").strip().lower() != "yes":
            print("Cancelled.")
            return
        result = self.client.delete_post(rest)
        print("Deleted." if result.get("ok") else "The API did not confirm the delete.")

    def deploy_check(self) -> None:
        self.show_health()
        print("Deploy from the project folder:")
        print("  bunx wrangler secret put GITHUB_TOKEN   # once, before the first post")
        print("  bunx wrangler deploy")

    def deploy(self) -> None:
        if self.read_only:
            raise ChatError("Read-only mode blocks deploy.")
        self.client.require_owner()
        if not (ROOT / "wrangler.jsonc").is_file():
            raise ChatError("wrangler.jsonc was not found. Run this from the project folder.")
        print("This runs: bunx wrangler deploy")
        if input("Type deploy to continue: ").strip().lower() != "deploy":
            print("Cancelled.")
            return
        try:
            result = subprocess.run(["bunx", "wrangler", "deploy"], cwd=ROOT, check=False)
        except OSError as error:
            raise ChatError(f"Could not start wrangler: {error}") from None
        if result.returncode == 0:
            print("Deploy finished.")
        else:
            print(f"Deploy stopped with exit code {result.returncode}.")


def self_test(client: ApiClient) -> None:
    health = client.health()
    if not health.get("ok"):
        raise ChatError("The API health check failed.")
    if not health.get("db"):
        raise ChatError("The API has no database binding.")
    print(f"health: ok  database: yes  GitHub: {yes_no(health.get('github'))}")

    data = client.posts()
    posts = data.get("posts") or []
    if not posts:
        raise ChatError("The API returned no posts.")
    print(f"posts: {len(posts)}  first: {posts[0].get('slug', '')}")

    password = os.environ.get("OWNER_PASSWORD")
    if not password:
        print("owner sign-in: skipped (set OWNER_PASSWORD to test it)")
        return

    username = os.environ.get("OWNER_USERNAME", "Admin")
    try:
        admin = client.signin(username, password)
        print(f"owner sign-in: {admin.get('username', '')} role={admin.get('role', '')}")
        team = client.team().get("admins") or []
        print(f"team: {len(team)} slots")
    finally:
        if client.admin:
            client.signout()


def main() -> int:
    parser = argparse.ArgumentParser(description="Owner-only console for the blog API.")
    parser.add_argument("--base-url", default=DEFAULT_URL, help=f"site URL (default: {DEFAULT_URL})")
    parser.add_argument("--read-only", action="store_true", help="block publish, delete and deploy")
    parser.add_argument("--self-test", action="store_true", help="check health, posts and optional owner sign-in")
    args = parser.parse_args()

    client = ApiClient(args.base_url)
    if args.self_test:
        try:
            self_test(client)
        except ChatError as error:
            print(f"Self-test failed: {error}", file=sys.stderr)
            return 1
        print("Self-test passed.")
        return 0

    OwnerChat(client, args.read_only).run()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
