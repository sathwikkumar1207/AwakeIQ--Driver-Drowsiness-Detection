export type SessionStatus = "SAFE" | "WARNING" | "DANGER";
export type EventSeverity = "warning" | "critical";

export interface DrowsinessEventRecord {
  id: string;
  timestamp: string;
  type: "Eyes Closed" | "Microsleep Alert";
  durationSeconds: number;
  severity: EventSeverity;
}

export interface SessionRecord {
  id: string;
  startedAt: string;
  durationSeconds: number;
  events: number;
  alerts: number;
  status: SessionStatus;
  recentEvents: DrowsinessEventRecord[];
}

const SESSIONS_KEY = "awakeiq.sessions.v1";
const SESSIONS_EVENT = "awakeiq:sessions-changed";
const MAX_STORED_SESSIONS = 50;
const EMPTY_SESSIONS: SessionRecord[] = [];

let cachedRaw: string | null = null;
let cachedSessions: SessionRecord[] = EMPTY_SESSIONS;

export function getSessionsSnapshot(): SessionRecord[] {
  if (typeof window === "undefined") return EMPTY_SESSIONS;
  const raw = window.localStorage.getItem(SESSIONS_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    if (!raw) {
      cachedSessions = EMPTY_SESSIONS;
    } else {
      try {
        const parsed = JSON.parse(raw);
        cachedSessions = Array.isArray(parsed) ? (parsed as SessionRecord[]) : EMPTY_SESSIONS;
      } catch {
        cachedSessions = EMPTY_SESSIONS;
      }
    }
  }
  return cachedSessions;
}

export function getServerSessionsSnapshot(): SessionRecord[] {
  return EMPTY_SESSIONS;
}

export function subscribeSessions(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(SESSIONS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SESSIONS_EVENT, handler);
  };
}

export function recordSession(session: SessionRecord): void {
  if (typeof window === "undefined") return;
  const existing = getSessionsSnapshot();
  const updated = [session, ...existing].slice(0, MAX_STORED_SESSIONS);
  const serialized = JSON.stringify(updated);
  window.localStorage.setItem(SESSIONS_KEY, serialized);
  cachedRaw = serialized;
  cachedSessions = updated;
  window.dispatchEvent(new Event(SESSIONS_EVENT));
}

export function clearSessions(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(SESSIONS_KEY);
  cachedRaw = null;
  cachedSessions = EMPTY_SESSIONS;
  window.dispatchEvent(new Event(SESSIONS_EVENT));
}

export function formatDuration(totalSeconds: number): string {
  const hrs = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  if (hrs > 0) {
    return `${hrs}h ${mins}m ${secs}s`;
  }
  if (mins > 0) {
    return `${mins}m ${secs}s`;
  }
  return `${secs}s`;
}
