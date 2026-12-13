export type SensitivityLevel = "Low" | "Medium" | "High";
export type AlarmSoundType = "Beep" | "Car Horn" | "Voice Alert";

export interface AwakeSettings {
  sensitivity: SensitivityLevel;
  alarmSound: AlarmSoundType;
  volume: number;
  faceMesh: boolean;
  notifications: boolean;
}

export const SENSITIVITY_PRESETS: Record<
  SensitivityLevel,
  { earThreshold: number; alertDuration: number; description: string }
> = {
  Low: {
    earThreshold: 0.16,
    alertDuration: 3.0,
    description:
      "EAR threshold 0.16, triggers after 3.0s of sustained eye closure. Best for glasses or low-light environments.",
  },
  Medium: {
    earThreshold: 0.2,
    alertDuration: 1.5,
    description:
      "EAR threshold 0.20, triggers after 1.5s of eye closure. Balanced sensitivity recommended for most drives.",
  },
  High: {
    earThreshold: 0.25,
    alertDuration: 0.6,
    description:
      "EAR threshold 0.25, rapid trigger at 0.6s of eye closure. Best for late-night driving when fatigued.",
  },
};

export const DEFAULT_SETTINGS: AwakeSettings = {
  sensitivity: "Medium",
  alarmSound: "Voice Alert",
  volume: 80,
  faceMesh: true,
  notifications: false,
};

const STORAGE_KEY = "awakeiq.settings.v1";
const SETTINGS_EVENT = "awakeiq:settings-changed";

let cachedRaw: string | null = null;
let cachedSettings: AwakeSettings = DEFAULT_SETTINGS;

function parseSettings(raw: string | null): AwakeSettings {
  if (!raw) return DEFAULT_SETTINGS;
  try {
    const parsed = JSON.parse(raw) as Partial<AwakeSettings>;
    const sensitivity: SensitivityLevel =
      parsed.sensitivity === "Low" || parsed.sensitivity === "Medium" || parsed.sensitivity === "High"
        ? parsed.sensitivity
        : DEFAULT_SETTINGS.sensitivity;
    const alarmSound: AlarmSoundType =
      parsed.alarmSound === "Beep" || parsed.alarmSound === "Car Horn" || parsed.alarmSound === "Voice Alert"
        ? parsed.alarmSound
        : DEFAULT_SETTINGS.alarmSound;
    const volume =
      typeof parsed.volume === "number" && Number.isFinite(parsed.volume)
        ? Math.max(0, Math.min(100, Math.round(parsed.volume)))
        : DEFAULT_SETTINGS.volume;
    return {
      sensitivity,
      alarmSound,
      volume,
      faceMesh: typeof parsed.faceMesh === "boolean" ? parsed.faceMesh : DEFAULT_SETTINGS.faceMesh,
      notifications:
        typeof parsed.notifications === "boolean"
          ? parsed.notifications
          : DEFAULT_SETTINGS.notifications,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function getSettingsSnapshot(): AwakeSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSettings = parseSettings(raw);
  }
  return cachedSettings;
}

export function getServerSettingsSnapshot(): AwakeSettings {
  return DEFAULT_SETTINGS;
}

export function subscribeSettings(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = () => onStoreChange();
  window.addEventListener("storage", handler);
  window.addEventListener(SETTINGS_EVENT, handler);
  return () => {
    window.removeEventListener("storage", handler);
    window.removeEventListener(SETTINGS_EVENT, handler);
  };
}

export function saveSettings(settings: AwakeSettings): void {
  if (typeof window === "undefined") return;
  const serialized = JSON.stringify(settings);
  window.localStorage.setItem(STORAGE_KEY, serialized);
  cachedRaw = serialized;
  cachedSettings = settings;
  window.dispatchEvent(new Event(SETTINGS_EVENT));
}
