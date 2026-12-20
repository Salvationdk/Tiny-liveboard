import {debugEvent, errorKind} from "./diagnostics.js?v=0.1.79";
import {screenEvidence, selftestUIBuild} from "./selftest.js?v=0.1.79&ui=20261220-02";

// Only JSON messages cross the Home Assistant WebSocket.
export const frontendVersion = "0.1.79";

export function deviceId() {
  const key = "tiny-liveboard-device";
  let id;
  try { id = localStorage.getItem(key) } catch {}
  if (/^[0-9a-f]{32}$/.test(id || "")) return id;
  id = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    value => value.toString(16).padStart(2, "0")).join("");
  try { localStorage.setItem(key, id) } catch {}
  return id;
}

export function deviceMetrics(element) {
  const size = (width, height) => ({
    width: Math.min(16384, Math.max(1, Math.round(width || 1))),
    height: Math.min(16384, Math.max(1, Math.round(height || 1))),
  });
  const viewport = size(element.clientWidth, element.clientHeight);
  const dpr = Math.min(20, Math.max(.1, window.devicePixelRatio || 1));
  return {
    viewport,
    screen: size(screen.width, screen.height),
    available: size(screen.availWidth, screen.availHeight),
    resolution: size(screen.width*dpr, screen.height*dpr),
    dpr,
    orientation: viewport.width >= viewport.height ? "landscape" : "portrait",
    browser: navigator.userAgent.slice(0, 180),
    version: frontendVersion,
    error: (element.studioError || "").slice(0, 100),
  };
}

const command = (name, data = {}) => ({type: "tiny_liveboard/" + name, ...data});
const unsubscribe = async callback => {
  if (callback) {
    try { await callback() } catch {}
  }
};

export class DisplayConnection {
  constructor(board, onLayout) {
    this.board = board;
    this.onLayout = onLayout;
    this.connection = board._hass.connection;
    this.device = board.registeredDeviceId || deviceId();
    this.generation = 0;
    this.saved = {};
    this.editing = true;
    this.changed = () => {
      debugEvent("dashboard", "remote_connection", "disconnected");
      this.detach();
      this.board.invalidateGoogleBusy?.();
      this.onLayout(this.saved);
      this.board.updateToolbar?.();
    };
    this.ready = () => this.measure();
    this.connection.addEventListener("disconnected", this.changed);
    this.connection.addEventListener("ready", this.ready);
    this.heartbeat = setInterval(() => this.measure(), 5000);
    this.measure();
  }

  payload() {
    return {device: this.device, profile: this.board.activeProfile || "", metrics: deviceMetrics(this.board)};
  }

  async measure() {
    if (this.closed || this.superseded || this.pending || this.profileSwitch || this.connection.connected === false) return;
    const payload = this.payload();
    const signature = JSON.stringify(payload);
    if (this.stop && signature === this.lastMeasure && Date.now() - this.lastSeen < 20000) return;
    const generation = this.generation;
    this.pending = true;
    try {
      if (!this.stop) {
        const stop = await this.connection.subscribeMessage(event => {
          if (generation !== this.generation) return;
          if (event.selftest_probe) {
            void this.board._hass.callWS(command("selftest_ack", {
              device:this.device, token:event.selftest_probe, ui_build:selftestUIBuild,
              ...screenEvidence(navigator.userAgent),
            })).catch(()=>{});
            return;
          }
          if (event.open_debug) {
            if (this.board.openRemoteDiagnostics()) {
              void this.board._hass.callWS(command("debug_opened", {device: this.device, token: event.open_debug}))
                .catch(error => debugEvent("dashboard", "remote_debug", errorKind(error)));
            }
            return;
          }
          if (event.reload || event.superseded) {
            debugEvent("dashboard", "remote_subscription", event.superseded ? "superseded" : "reload");
            this.superseded = !!event.superseded;
            this.changed();
            return;
          }
          if (event.google_calendar_changed === true) {
            this.board.invalidateGoogleBusy?.();
            return;
          }
          if (event.control_switch) {
            void this.board.receiveControlSwitch?.(event.control_switch, this, generation)
              ?.catch(error => debugEvent("dashboard", "remote_switch", errorKind(error)));
            return;
          }
          if (this.profileSwitch?.profile === event.profile) {
            this.profileSwitch.event = event;
            return;
          }
          if (event.profile !== (this.board.activeProfile || "")) return;
          this.editing = event.editing !== false;
          if (this.editing) this.board.invalidateGoogleBusy?.();
          this.board.updateToolbar?.();
          this.saved = event.saved;
          if(event.layouts_reset)void this.board.syncConfig();
          const applied = this.onLayout({...event.saved, ...event.live});
          if (event.live) debugEvent("dashboard", "remote_preview", applied ? "applied" : "unchanged");
          else if (applied) debugEvent("dashboard", "remote_layout", "applied");
        }, command("client_watch", payload), {resubscribe: false});
        if (generation !== this.generation) {
          void unsubscribe(stop);
          return;
        }
        this.stop = stop;
        this.board.updateToolbar?.();
        debugEvent("dashboard", "remote_subscription", "confirmed");
      } else {
        await this.board._hass.callWS(command("client_measure", payload));
      }
      if (generation === this.generation) {
        this.lastMeasure = signature;
        this.lastSeen = Date.now();
      }
    } catch (error) {
      if (generation === this.generation) {
        this.changed();
        this.error = error?.code || "connection_error";
        debugEvent("dashboard", "remote_subscription", errorKind(error));
      }
    } finally {
      this.pending = false;
    }
  }

  async selectProfile(profile, apply, boardId, requestId) {
    if (!this.stop || this.closed || this.superseded || this.pending || this.profileSwitch ||
        this.connection.connected === false) throw Error("Skærmforbindelsen er ikke klar. Prøv igen.");
    if (this.editing) throw Error("Afslut live-redigeringen før du skifter LiveBoard.");
    const generation = this.generation, pending = {profile};
    this.profileSwitch = pending;
    this.board.invalidateGoogleBusy?.();
    const payload = this.payload();
    try {
      const result = await this.board._hass.callWS(command("client_switch", {
        ...payload, profile, expected_profile: payload.profile,
        ...(boardId ? {board_id: boardId} : {}),
        ...(requestId ? {request_id: requestId} : {}),
      }));
      if (generation !== this.generation) throw Error("Skærmforbindelsen blev afbrudt. Prøv igen.");
      const state = pending.event || result;
      if (state?.profile !== profile) throw Error("Skiftet kunne ikke bekræftes.");
      this.editing = state.editing !== false;
      apply({...state.saved, ...state.live});
      this.saved = state.saved || {};
      this.lastMeasure = JSON.stringify(this.payload());
      this.lastSeen = Date.now();
      if (requestId && generation === this.generation && this.board.activeProfile === profile) {
        try {
          await this.board._hass.callWS(command("control_applied", {device: this.device, request_id: requestId}));
        } catch (error) {
          debugEvent("dashboard", "remote_switch_receipt", errorKind(error));
        }
      }
    } finally {
      if (this.profileSwitch === pending) this.profileSwitch = null;
      this.board.updateToolbar?.();
    }
  }

  detach() {
    this.generation++;
    this.editing = true;
    void unsubscribe(this.stop);
    this.stop = null;
    this.lastMeasure = "";
  }

  close() {
    this.closed = true;
    clearInterval(this.heartbeat);
    this.connection.removeEventListener("disconnected", this.changed);
    this.connection.removeEventListener("ready", this.ready);
    this.detach();
  }
}

export class RemoteEdit {
  constructor(board, device, onEvent) {
    this.board = board;
    this.device = device;
    this.onEvent = onEvent;
    this.connection = board._hass.connection;
    this.lost = () => {
      debugEvent("studio", "remote_connection", "disconnected");
      this.finish({type: "closed", message: "Forbindelsen blev afbrudt. Start en ny live-session."});
    };
    this.connection.addEventListener("disconnected", this.lost);
  }

  async begin() {
    try {
      const stop = await this.connection.subscribeMessage(event => {
        if (this.closed) return;
        if (event.type === "begin") {
          debugEvent("studio", "remote_session", "started");
          this.token = event.token;
          this.keys = new Set(event.keys);
          this.keepalive = setInterval(() => this.send("remote_update").catch(this.lost), 5000);
          this.onEvent(event);
        } else if (event.type === "target") {
          this.onEvent(event);
        } else {
          this.finish(event);
        }
      }, command("remote_begin", {device: this.device}), {resubscribe: false});
      if (this.closed) void unsubscribe(stop);
      else this.stop = stop;
    } catch (error) {
      debugEvent("studio", "remote_session", errorKind(error));
      this.finish({type: "closed", message: error?.message || "Live-sessionen kunne ikke startes."});
    }
  }

  send(name, values) {
    const payload = {device: this.device, token: this.token};
    if (values) {
      payload.layout = Object.fromEntries(Object.entries(values).filter(([key]) => this.keys.has(key)));
    }
    return this.board._hass.callWS(command(name, payload));
  }

  preview(values) {
    if (!this.token || this.closed || this.saving) return;
    this.next = values;
    if (this.timer || this.sending) return;
    this.timer = setTimeout(() => this.flush(), 125);
  }

  async flush() {
    this.timer = null;
    if (this.closed || !this.next) return;
    const values = this.next;
    this.next = null;
    this.sending = true;
    try {
      await this.send("remote_update", values);
      debugEvent("studio", "remote_preview", "server_ack");
    } catch (error) {
      debugEvent("studio", "remote_preview", errorKind(error));
      if (error?.code === "invalid_layout") this.onEvent({type: "invalid", message: error.message});
      else this.lost();
    } finally {
      this.sending = false;
      if (!this.closed && this.next) this.preview(this.next);
    }
  }

  async save(values) {
    clearTimeout(this.timer);
    this.timer = null;
    this.next = null;
    this.saving = true;
    try {
      await this.send("remote_save", values);
      debugEvent("studio", "remote_save", "confirmed");
    } catch (error) {
      debugEvent("studio", "remote_save", errorKind(error));
      throw error;
    } finally {
      this.saving = false;
    }
  }

  cancel() {
    if (this.token && !this.closed) {
      void this.send("remote_cancel")
        .then(() => debugEvent("studio", "remote_cancel", "confirmed"))
        .catch(error => debugEvent("studio", "remote_cancel", errorKind(error)));
    }
    this.finish({type: "closed", message: "Ændringer annulleret."});
  }

  finish(event) {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    clearInterval(this.keepalive);
    this.connection.removeEventListener("disconnected", this.lost);
    void unsubscribe(this.stop);
    this.onEvent(event);
  }
}
