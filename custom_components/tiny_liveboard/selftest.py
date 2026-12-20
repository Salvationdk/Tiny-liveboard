"""Small opt-in Home Assistant ledger for screen responsiveness checks."""
from dataclasses import dataclass, field
import re
import secrets
import time

# Diagnostic build labels, independent of the HACS manifest version.
BACKEND_BUILD = "tlb-be-20261220-02"
UI_BUILD = "tlb-ui-20261220-02"
UI_FORMAT = r"^tlb-ui-[0-9]{8}-[0-9]{2}\Z"
TIMEOUT = 8
RETENTION = 1800
MAX_REPORTS = 8
GUIDED_LIMIT = 180

# Stable IDs and bounded values are the only user-entered fields in the report.
CATALOG = {
    "target_connection": ("APPC og Studio", "Forbindelse og build på målskærmen", "automatic", "Kør forbindelsestesten fra telefonen."),
    "display": ("APPC og Studio", "Læsbarhed og touch på APPC", "manual", "Kontrollér ur, tekst, billedrammer, touch og fuldskærm på APPC."),
    "templates": ("APPC og Studio", "Indlæs layouts på telefon og APPC", "manual", "Afprøv layoutbibliotek, smal/bred visning og fortrydelse uden at overskrive tavlen."),
    "studio": ("APPC og Studio", "Live Remote Studio, fortryd og annullér", "manual", "Åbn Live Remote, flyt ét element, fortryd og luk uden gemning."),
    "studio_save": ("APPC og Studio", "Gemning og genåbning af layout", "manual", "Gem på en prøvetavle. Genåbn den, og kontrollér lag, placering og lås."),
    "boards": ("APPC og Studio", "Skærmtildeling og virtuelle LiveBoards", "manual", "Åbn samme prøvetavle på to skærme, og kontrollér skærmens valgte tavle efter genåbning."),
    "standby": ("APPC og Studio", "Standby, natprofil og lysstyrke", "manual", "Kontrollér ur og lysniveau ved standby samt tilbagevenden til den oprindelige tavle."),
    "remote_switch": ("Skift og styring", "Fjernskift på valgt skærm", "guided", "Start her, vælg en anden tavle i Kontrolcenteret inden tre minutter, og vend tilbage. Gendan derefter den oprindelige tavle."),
    "groups": ("Skift og styring", "Skærmgrupper", "manual", "Kontrollér, at kun valgte skærme skifter, og at offline skærme ikke spærrer de andre."),
    "ha_automation": ("Skift og styring", "Skærmskift fra HA-automatisering", "manual", "Prøv den konfigurerede HA-automatisering på en testskærm og kontrollér effekten."),
    "time_switch": ("Skift og styring", "TimeSwitch, ugeplan og manuel tilsidesættelse", "manual", "Afprøv planlagt og manuelt tavleskift og tilbagevenden til ugeplan. Kontrollér lokal tid og dato."),
    "rotation": ("Skift og styring", "Rotation", "manual", "Kontrollér to skift i rækkefølge og at rotationen stopper ved den aftalte betjening."),
    "event_switch": ("Skift og styring", "EventSwitch", "manual", "Udløs en testhændelse og kontrollér prioritet, rettigheder og tilbagevenden."),
    "ha_cards": ("HA og medier", "HA-kort og smart home", "manual", "Prøv et native eller kompatibelt kort med en testenhed. Kontrollér synlighed og faktisk tilstand."),
    "media": ("HA og medier", "Medieafspilning", "manual", "Vælg en tilladt afspiller, og kontrollér start, pause, lyd, kilde og tilbagemelding."),
    "camera_live": ("Kameraer", "Begge streams og billed-i-billed", "manual", "Åbn begge kameraer samtidigt. Kontrollér synligt billede, PiP og genopretning ved signaludfald."),
    "camera_archive": ("Kameraer", "Faktisk 24-timers optagedækning pr. kamera", "automatic", "Mål færdige optagelser uden at ændre arkiv eller lagergrænse."),
    "camera_play": ("Kameraer", "Spoling og hændelser", "manual", "Spol i begge arkiver, vælg en registreret hændelse og gå tilbage til live."),
    "camera_clips": ("Kameraer", "Snapshot og klip", "manual", "Gem et prøvebillede og et kort prøveklip. Åbn dem og kontrollér den valgte periode."),
    "weather": ("Vejr, kalender og priser", "Vejr og radar", "manual", "Kontrollér prognoser, klokkeslæt, DMI-radar og tydeligt varsel ved manglende data."),
    "news": ("Vejr, kalender og priser", "Nyheder og kommunikation", "manual", "Kontrollér billedvisning, hurtiglæser, nyhedsbjælke og synlighed pr. tilladt skærm."),
    "calendar": ("Vejr, kalender og priser", "Kalender, helligdage og fødselsdage", "manual", "Sammenlign dag, uge og måned med kilden. Prøv en ufarlig aftale i en testkalender med skriveret."),
    "prices": ("Vejr, kalender og priser", "Energi, brændstof og tilbud", "manual", "Sammenlign en aktuel pris og et gyldigt butikstilbud med kilderne."),
    "google": ("Google", "Tiny LiveBoards eget Google-login", "manual", "Til- og frakobl en testkonto i en almindelig browser, ikke via HA's Google-integration."),
    "google_sources": ("Google", "Google-tjenester og visningsadgang", "manual", "Kontrollér de valgte tjenester og at private data ikke vises på en anden skærm."),
    "drive_media": ("Google", "Drive-backup og afspilning", "manual", "Brug en ufarlig testfil til at bekræfte Drive-backup og afspilning inden for den dokumenterede størrelse."),
    "recovery": ("Drift", "Genstart og genforbindelse", "manual", "Hent rapporten før genstart. Kontrollér derefter APPC og genopretning efter netudfald."),
    "long_run": ("Drift", "Længere drift med to kameraer", "manual", "Lad to kameraer og tavlen køre et døgn. Kontrollér stabilitet, billedet og optagedækningen bagefter."),
    "restore": ("Drift", "Backup og gendannelse", "manual", "Kontrollér gendannelse i et testmiljø, og behold den gældende backup urørt."),
}
MANUAL_RESULTS = {"passed", "failed", "blocked", "not_tested"}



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
    results: dict = field(default_factory=dict)
    guided_until: float | None = None
    guided_request: object = None

    def complete(self, status, reason, utc):
        self.status, self.reason, self.finished = status, reason, utc

    def report(self):
        # Do not export the target identifier, watcher, challenge, or account.
        checklist = checklist_rows()
        for row in checklist:
            key = row["id"]
            if key == "target_connection":
                row.update(status=self.status, reason=self.reason, at_utc=self.finished)
            row.update(self.results.get(key, {}))
        return {
            "format": "tiny-liveboard-selftest-v2",
            "checks": checklist,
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


def checklist_rows():
    return [{"id": key, "group": group, "title": title, "method": method, "action": action,
             "status": "manual_required" if method == "manual" else "not_tested",
             "reason": "not_observed", "at_utc": None}
            for key, (group, title, method, action) in CATALOG.items()]


class ScreenChecks:
    catalog = staticmethod(checklist_rows)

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
            if age < RETENTION and run.guided_until is not None:
                request = run.guided_request
                if request is not None and request.deadline <= now:
                    self._guided_done(run, "failed", "switch_not_confirmed")
                elif now >= run.guided_until:
                    self._guided_done(run, "blocked", "no_switch_observed")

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
        if prior and prior.device == device:
            run.results = {key: value for key, value in prior.results.items()
                           if value["status"] != "pending"}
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

    def _row(self, status, reason):
        return {"status": status, "reason": reason, "at_utc": int(self.utc())}

    def manual(self, owner, key, result):
        self.prune()
        run = self.runs.get(owner)
        if run and key in CATALOG and CATALOG[key][2] == "manual" and result in MANUAL_RESULTS:
            if result == "not_tested":
                run.results.pop(key, None)
            else:
                run.results[key] = self._row(result, "user_observation")
        return run.report() if run else None

    def _guided_done(self, run, status, reason):
        run.results["remote_switch"] = self._row(status, reason)
        run.guided_until = run.guided_request = None

    def guided(self, owner, watch, action):
        self.prune()
        run = self.runs.get(owner)
        if not run:
            return None
        if action == "cancel":
            if run.guided_until is not None:
                self._guided_done(run, "not_tested", "cancelled")
        elif action == "start" and run.guided_until is None:
            if run.status != "passed" or run.watch is not watch:
                self._guided_done(run, "blocked", "connection_required")
            else:
                run.results["remote_switch"] = self._row("pending", "perform_switch")
                run.guided_until = self.clock() + GUIDED_LIMIT
        return run.report()

    def observe_switch(self, request, confirmed=False):
        self.prune()
        run = self.runs.get(request.owner)
        if (not run or run.guided_until is None or run.device != request.device
                or run.watch is not request.watch):
            return
        if confirmed and run.guided_request is request:
            self._guided_done(run, "passed", "switch_confirmed")
        elif not confirmed and run.guided_request is None:
            run.guided_request = request

    def camera(self, owner, run, evidence):
        self.prune()
        if self.runs.get(owner) is not run:
            return self.report(owner)
        status, reason, slots = evidence
        run.results["camera_archive"] = {**self._row(status, reason), "slots": slots}
        return run.report()
