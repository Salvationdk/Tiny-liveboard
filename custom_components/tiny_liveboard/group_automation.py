"""Private, explicitly scoped grants for HA automations without user context."""
import asyncio
import hashlib
import re
import secrets
import time

ID = re.compile(r"[0-9a-f]{32}\Z")
TOKEN = re.compile(r"[0-9a-f]{64}\Z")
MAX_GRANTS = 32


class GrantError(ValueError):
    """Fixed errors which never contain the credential."""


def _digest(token):
    return hashlib.sha256(token.encode("ascii")).hexdigest()


class GroupAutomation:
    def __init__(self, store, clock=time.monotonic):
        self.store = store
        self.clock = clock
        self.lock = asyncio.Lock()
        self.rows = {}
        self.last = {}
        self.pending = set()

    async def load(self):
        state = await self.store.async_load() or {}
        if not isinstance(state, dict):
            return
        for key, row in list(state.items())[:MAX_GRANTS]:
            if (isinstance(key, str) and ID.fullmatch(key) and isinstance(row, dict)
                    and isinstance(row.get("digest"), str) and TOKEN.fullmatch(row["digest"])
                    and all(isinstance(row.get(k), str) and ID.fullmatch(row[k]) for k in ("group_id", "board_id"))
                    and type(row.get("revision")) is int and row["revision"] >= 0
                    and isinstance(row.get("owner"), str) and 1 <= len(row["owner"]) <= 64):
                self.rows[key] = {k: row[k] for k in ("digest", "group_id", "board_id", "revision", "owner")}

    async def issue(self, owner, scope):
        async with self.lock:
            if len(self.rows) >= MAX_GRANTS:
                raise GrantError("Automation grant limit reached; revoke an unused grant")
            grant_id, token = secrets.token_hex(16), secrets.token_hex(32)
            if grant_id in self.rows:
                raise GrantError("Automation grant could not be issued")
            row = {**scope, "owner": owner, "digest": _digest(token)}
            staged = {**self.rows, grant_id: row}
            await self.store.async_save(staged)
            self.rows = staged
            return {"grant_id": grant_id, "credential": token, **scope}

    def list(self, owner):
        return {"grants": [{"grant_id": key, **{k: row[k] for k in ("group_id", "board_id", "revision")}}
                           for key, row in self.rows.items() if row["owner"] == owner]}

    async def revoke(self, owner, key):
        async with self.lock:
            row = self.rows.get(key)
            if not row or row["owner"] != owner:
                raise GrantError("Automation grant not found")
            staged = {item: value for item, value in self.rows.items() if item != key}
            await self.store.async_save(staged)
            self.rows = staged
            self.last.pop(key, None)
            return {"revoked": True, "grant_id": key}

    async def begin(self, token, dispatch, context_user_id):
        """Hold the grant lock through fresh authorization and dispatch, never through ACK waits."""
        if not isinstance(token, str) or not TOKEN.fullmatch(token):
            raise GrantError("Invalid automation credential")
        async with self.lock:
            digest = _digest(token)
            found = next(((key, row) for key, row in self.rows.items()
                          if secrets.compare_digest(row["digest"], digest)), None)
            if found is None:
                raise GrantError("Invalid automation credential")
            key, row = found
            if context_user_id is not None and context_user_id != row["owner"]:
                raise GrantError("Invalid automation credential")
            if key in self.pending or self.clock() < self.last.get(key, float("-inf")) + 30:
                raise GrantError("Automation request is already in progress or cooling down")
            self.pending.add(key)
            self.last[key] = self.clock()
            try:
                owner, result = await dispatch(row)
            except BaseException:
                self.pending.discard(key)
                raise
            return key, owner, result

    def finish(self, key):
        self.pending.discard(key)
