"""Small opt-in Home Assistant ledger for screen responsiveness checks."""
from dataclasses import dataclass
import re
import secrets
import time

# Diagnostic build labels, independent of the HACS manifest version.
BACKEND_BUILD = "tlb-be-20261220-01"
UI_BUILD = "tlb-ui-20261220-01"
UI_FORMAT = r"^tlb-ui-[0-9]{8}-[0-9]{2}\Z"
TIMEOUT = 8
RETENTION = 1800
MAX_REPORTS = 8


def build(value):
    return value if isinstance(value, str) and re.fullmatch(UI_FORMAT, value) else None


@dataclass
class ScreenCheck:
    device: str
    watch: object
    token: str
    phone: str | None
    clock: float
    started: int
    status: str = "pending"
    reason: str = "waiting"
    target: str | None = None
    chromium: int | None = None
    webview: bool | None = None
    finished: int | None = None

    def complete(self, status, reason, utc):
        self.status, self.reason, self.finished = status, reason, utc

    def report(self):
        # Do not export the target identifier, watcher, challenge, or account.
        return {
            "format": "tiny-liveboard-selftest-v1",
            "check": "target_connection",
            "backend_build": BACKEND_BUILD,
            "phone_ui_build": self.phone,
            "target_ui_build": self.target,
            "target_chromium_major": self.chromium,
            "target_webview": self.webview,
            "started_utc": self.started,
            "finished_utc": self.finished,
            "status": self.status,
            "reason": self.reason,
        }


class ScreenChecks:
    def __init__(self, clock=time.monotonic, utc=time.time):
        self.clock, self.utc = clock, utc
        self.runs = {}

    def prune(self):
        now = self.clock()
        for owner, run in list(self.runs.items()):
            age = now - run.clock
            if age >= RETENTION:
                del self.runs[owner]
            elif age >= TIMEOUT and run.status == "pending":
                run.complete("blocked", "no_fresh_ack", int(self.utc()))

    def start(self, owner, device, watch, phone, block=None):
        self.prune()
        prior = self.runs.get(owner)
        if prior and prior.status == "pending":
            return prior.report(), None
        if not prior and len(self.runs) >= MAX_REPORTS:
            return None, None
        run = self.runs[owner] = ScreenCheck(
            device, watch, secrets.token_hex(16), build(phone), self.clock(), int(self.utc())
        )
        if block:
            run.complete("blocked", block, int(self.utc()))
        return run.report(), None if block else run.token

    def report(self, owner):
        self.prune()
        run = self.runs.get(owner)
        return run.report() if run else None

    def unavailable(self, owner, token, reason):
        run = self.runs.get(owner)
        if run and run.status == "pending" and secrets.compare_digest(run.token, token):
            run.complete("blocked", reason, int(self.utc()))

    def ack(self, device, watch, connection, token, ui, chromium=None, webview=None):
        self.prune()
        for run in self.runs.values():
            if (run.status == "pending" and run.device == device and run.watch is watch
                    and watch is not None and watch.connection is connection
                    and secrets.compare_digest(run.token, token)):
                run.target = build(ui)
                run.chromium = chromium if type(chromium) is int and 1 <= chromium <= 999 else None
                run.webview = webview if type(webview) is bool else None
                if not run.target or not run.phone:
                    run.complete("blocked", "missing_build", int(self.utc()))
                elif run.target != UI_BUILD or run.phone != UI_BUILD:
                    run.complete("blocked", "different_build", int(self.utc()))
                else:
                    run.complete("passed", "fresh_target_ack", int(self.utc()))
                return
