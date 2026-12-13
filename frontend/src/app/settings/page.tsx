"use client";

import React, { useState, useSyncExternalStore } from "react";
import {
  Volume2,
  Settings2,
  Bell,
  ShieldAlert,
  Smartphone,
  Eye,
  Play,
  Save,
  CheckCircle2,
} from "lucide-react";
import {
  type AlarmSoundType,
  type AwakeSettings,
  type SensitivityLevel,
  SENSITIVITY_PRESETS,
  getServerSettingsSnapshot,
  getSettingsSnapshot,
  saveSettings,
  subscribeSettings,
} from "@/lib/settings";
import { playAlarmPreview } from "@/lib/alarm";

const SENSITIVITY_LEVELS: SensitivityLevel[] = ["Low", "Medium", "High"];

const ALARM_SOUNDS: { id: AlarmSoundType; label: string; desc: string }[] = [
  { id: "Beep", label: "Standard Beep", desc: "Sharp high-frequency digital pulse" },
  { id: "Car Horn", label: "Car Horn", desc: "Dual-tone urgent street horn alert" },
  { id: "Voice Alert", label: "Voice Alert", desc: '"Wake up! Drowsiness detected."' },
];

export default function SettingsPage() {
  const storedSettings = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    getServerSettingsSnapshot
  );

  const [draft, setDraft] = useState<AwakeSettings | null>(null);
  const [showSuccess, setShowSuccess] = useState(false);

  const current = draft ?? storedSettings;

  const updateDraft = (patch: Partial<AwakeSettings>) => {
    setDraft({ ...current, ...patch });
  };

  const handleToggleNotifications = async () => {
    const next = !current.notifications;
    if (next && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore browser permission errors
        }
      }
    }
    updateDraft({ notifications: next });
  };

  const handleSave = () => {
    saveSettings(current);
    setDraft(null);
    setShowSuccess(true);
    window.setTimeout(() => setShowSuccess(false), 3000);
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-8">
        <h1 className="font-heading text-3xl font-bold tracking-tight">Configuration</h1>
        <p className="text-text-muted mt-2">
          Customize AwakeIQ&apos;s detection thresholds, eye mesh overlay, and alert behavior.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Detection Settings */}
        <div className="md:col-span-7 space-y-8">
          <section className="bg-surface-1 rounded-2xl border border-surface-2 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6 border-b border-surface-2 pb-4">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Settings2 size={24} aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold">Detection Sensitivity</h2>
            </div>

            <p className="text-sm text-text-muted mb-4">
              Adjust how aggressively AwakeIQ monitors your Eye Aspect Ratio (EAR). Lower sensitivity
              reduces false alarms in tricky lighting.
            </p>

            {/* Segmented Control */}
            <div
              role="group"
              aria-label="Detection sensitivity preset"
              className="flex bg-surface-2 p-1 rounded-xl mb-6"
            >
              {SENSITIVITY_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-pressed={current.sensitivity === level}
                  onClick={() => updateDraft({ sensitivity: level })}
                  className={`flex-1 py-3 text-sm font-semibold rounded-lg transition-all cursor-pointer ${
                    current.sensitivity === level
                      ? "bg-surface-1 text-accent shadow-sm ring-1 ring-accent/40"
                      : "text-text-muted hover:text-text-primary"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>

            <div className="bg-surface-2/40 rounded-lg p-4 text-sm text-text-muted border border-surface-2/70">
              <p>
                <span className="text-accent font-bold">{current.sensitivity} Sensitivity:</span>{" "}
                {SENSITIVITY_PRESETS[current.sensitivity].description}
              </p>
            </div>
          </section>

          <section className="bg-surface-1 rounded-2xl border border-surface-2 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6 border-b border-surface-2 pb-4">
              <div className="p-2 bg-accent/10 rounded-lg text-accent">
                <Eye size={24} aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold">Display Preferences</h2>
            </div>

            <div className="flex items-center justify-between gap-4 py-2">
              <div>
                <h3 id="face-mesh-label" className="font-semibold text-text-primary">
                  Face Mesh Overlay
                </h3>
                <p className="text-sm text-text-muted mt-1">
                  Draw live eye landmark contours over the webcam feed
                </p>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={current.faceMesh}
                aria-labelledby="face-mesh-label"
                onClick={() => updateDraft({ faceMesh: !current.faceMesh })}
                className={`relative inline-flex h-7 w-14 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 ${
                  current.faceMesh ? "bg-accent" : "bg-surface-2"
                }`}
              >
                <span
                  className={`pointer-events-none absolute h-5 w-5 rounded-full bg-white shadow-md transform transition-transform duration-300 flex items-center justify-center ${
                    current.faceMesh ? "translate-x-8" : "translate-x-1"
                  }`}
                >
                  {current.faceMesh ? <span className="w-1.5 h-1.5 bg-accent rounded-full" /> : null}
                </span>
              </button>
            </div>
          </section>
        </div>

        {/* Alarm Settings */}
        <div className="md:col-span-5 space-y-8">
          <section className="bg-surface-1 rounded-2xl border border-surface-2 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-6 border-b border-surface-2 pb-4">
              <div className="p-2 bg-danger/10 rounded-lg text-danger">
                <Bell size={24} aria-hidden="true" />
              </div>
              <h2 className="text-xl font-bold">Alarm System</h2>
            </div>

            <fieldset className="space-y-4 mb-8">
              <legend className="text-sm font-semibold text-text-muted tracking-wider uppercase mb-2">
                Alarm Sound
              </legend>

              <div className="space-y-3">
                {ALARM_SOUNDS.map((sound) => {
                  const inputId = `alarm-sound-${sound.id.toLowerCase().replace(/\s+/g, "-")}`;
                  const selected = current.alarmSound === sound.id;
                  return (
                    <div
                      key={sound.id}
                      className={`flex items-center justify-between p-4 rounded-xl border-2 transition-all ${
                        selected
                          ? "border-accent bg-accent/10"
                          : "border-surface-2 bg-surface-1 hover:border-surface-2/80"
                      }`}
                    >
                      <label htmlFor={inputId} className="flex items-center cursor-pointer flex-1 pr-3">
                        <input
                          id={inputId}
                          type="radio"
                          name="alarmSound"
                          value={sound.id}
                          checked={selected}
                          onChange={() => updateDraft({ alarmSound: sound.id })}
                          className="sr-only"
                        />
                        <span
                          aria-hidden="true"
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center mr-4 shrink-0 ${
                            selected ? "border-accent" : "border-text-muted"
                          }`}
                        >
                          {selected ? <span className="w-2.5 h-2.5 rounded-full bg-accent" /> : null}
                        </span>
                        <span>
                          <span
                            className={`block font-semibold ${
                              selected ? "text-accent" : "text-text-primary"
                            }`}
                          >
                            {sound.label}
                          </span>
                          <span className="block text-xs text-text-muted mt-1">{sound.desc}</span>
                        </span>
                      </label>
                      <button
                        type="button"
                        aria-label={`Preview ${sound.label}`}
                        className="p-2.5 rounded-full bg-surface-2 text-text-primary hover:bg-accent hover:text-primary transition-colors shrink-0 cursor-pointer"
                        onClick={() => playAlarmPreview(sound.id, current.volume)}
                      >
                        <Play size={16} className="ml-0.5" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </fieldset>

            <div className="space-y-4 mb-8">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="alarm-volume"
                  className="text-sm font-semibold text-text-muted tracking-wider uppercase"
                >
                  Volume Level
                </label>
                <span className="font-mono font-bold text-accent">{current.volume}%</span>
              </div>

              <div className="flex items-center gap-4">
                <Volume2 size={20} className="text-text-muted shrink-0" aria-hidden="true" />

                <input
                  id="alarm-volume"
                  type="range"
                  min={0}
                  max={100}
                  value={current.volume}
                  onChange={(e) => updateDraft({ volume: parseInt(e.target.value, 10) })}
                  className="w-full h-2 rounded-lg cursor-pointer accent-accent"
                  style={{
                    background: `linear-gradient(to right, #14B8A6 0%, #14B8A6 ${current.volume}%, #102A4D ${current.volume}%, #102A4D 100%)`,
                  }}
                />

                <ShieldAlert size={20} className="text-danger shrink-0" aria-hidden="true" />
              </div>
              <p className="text-xs text-text-muted text-center mt-2">
                Preview your alarm volume before starting a drive.
              </p>
            </div>

            <div className="pt-4 border-t border-surface-2">
              <div className="flex items-center justify-between py-2 gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-surface-2 rounded-lg text-text-primary">
                    <Smartphone size={20} aria-hidden="true" />
                  </div>
                  <div>
                    <h3 id="notifications-label" className="font-semibold text-text-primary text-sm">
                      Browser Notifications
                    </h3>
                    <p className="text-xs text-text-muted">Alert when tab is in background</p>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={current.notifications}
                  aria-labelledby="notifications-label"
                  onClick={handleToggleNotifications}
                  className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-300 ${
                    current.notifications ? "bg-accent" : "bg-surface-2"
                  }`}
                >
                  <span
                    className={`pointer-events-none absolute h-4 w-4 rounded-full bg-white shadow-md transform transition-transform duration-300 ${
                      current.notifications ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* Save Action */}
      <div className="mt-8 pt-6 border-t border-surface-2 flex items-center justify-end gap-4">
        <div role="status" aria-live="polite">
          {showSuccess ? (
            <span className="text-safe flex items-center gap-2">
              <CheckCircle2 size={20} aria-hidden="true" />
              <span className="font-semibold">Settings Saved</span>
            </span>
          ) : null}
        </div>
        <button
          type="button"
          onClick={handleSave}
          className="flex items-center gap-2 bg-accent text-primary px-8 py-3 rounded-lg font-bold shadow-lg hover:bg-accent/90 hover:shadow-[0_0_15px_rgba(20,184,166,0.4)] transition-all active:scale-95 cursor-pointer"
        >
          <Save size={20} aria-hidden="true" />
          Save Configuration
        </button>
      </div>
    </div>
  );
}
