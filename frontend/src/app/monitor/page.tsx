"use client";

import React, { useState, useEffect, useRef, useCallback, useSyncExternalStore } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Clock,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  VideoOff,
  Volume2,
  Eye,
} from "lucide-react";
import {
  SENSITIVITY_PRESETS,
  getServerSettingsSnapshot,
  getSettingsSnapshot,
  subscribeSettings,
} from "@/lib/settings";
import { stopVoiceAlerts, triggerAlarmPulse } from "@/lib/alarm";
import { type DrowsinessEventRecord, recordSession } from "@/lib/sessions";

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? "ws://localhost:8000/ws";
const FRAME_INTERVAL_MS = 150;

type MonitorStatus = "SAFE" | "DROWSY" | "ALERT";

interface EyeLandmarks {
  left_eye: [number, number][];
  right_eye: [number, number][];
}

interface DetectionPayload {
  state?: MonitorStatus;
  ear?: number | null;
  face_detected?: boolean;
  closed_duration?: number;
  landmarks?: EyeLandmarks | null;
}

export default function MonitorPage() {
  const router = useRouter();
  const settings = useSyncExternalStore(
    subscribeSettings,
    getSettingsSnapshot,
    getServerSettingsSnapshot
  );
  const preset = SENSITIVITY_PRESETS[settings.sensitivity];

  const [status, setStatus] = useState<MonitorStatus>("SAFE");
  const [sessionSeconds, setSessionSeconds] = useState(0);
  const [ear, setEar] = useState<number | null>(null);
  const [faceDetected, setFaceDetected] = useState(false);
  const [alertsTriggered, setAlertsTriggered] = useState(0);
  const [eyesClosedEvents, setEyesClosedEvents] = useState(0);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  const videoRef = useRef<HTMLVideoElement>(null);
  const captureCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameLoopRef = useRef<number | null>(null);
  const prevStatusRef = useRef<MonitorStatus>("SAFE");
  const audioCtxRef = useRef<AudioContext | null>(null);
  const alarmIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const awakeButtonRef = useRef<HTMLButtonElement>(null);

  const sessionStartedAtRef = useRef<string>(new Date().toISOString());
  const sessionEventsRef = useRef<DrowsinessEventRecord[]>([]);
  const drowsyCountRef = useRef(0);
  const alertCountRef = useRef(0);
  const sessionSecondsRef = useRef(0);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const getAudioCtx = useCallback(() => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioContext();
    }
    if (audioCtxRef.current.state === "suspended") {
      void audioCtxRef.current.resume();
    }
    return audioCtxRef.current;
  }, []);

  const stopAlarm = useCallback(() => {
    if (alarmIntervalRef.current) {
      clearInterval(alarmIntervalRef.current);
      alarmIntervalRef.current = null;
    }
    stopVoiceAlerts();
  }, []);

  const startAlarm = useCallback(() => {
    stopAlarm();
    const ctx = getAudioCtx();
    const fire = () => {
      const { alarmSound, volume } = settingsRef.current;
      triggerAlarmPulse(ctx, alarmSound, volume);
    };
    fire();
    alarmIntervalRef.current = setInterval(fire, 650);
  }, [getAudioCtx, stopAlarm]);

  // Start/stop alarm and focus alert dialog when status enters/exits ALERT
  useEffect(() => {
    if (status === "ALERT") {
      startAlarm();
      awakeButtonRef.current?.focus();
    } else {
      stopAlarm();
    }
    return () => stopAlarm();
  }, [status, startAlarm, stopAlarm]);

  // Session timer
  useEffect(() => {
    const timer = setInterval(() => {
      setSessionSeconds((s) => {
        const next = s + 1;
        sessionSecondsRef.current = next;
        return next;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const drawLandmarks = useCallback(
    (landmarks: EyeLandmarks | null | undefined, currentState: MonitorStatus) => {
      const overlay = overlayCanvasRef.current;
      const video = videoRef.current;
      if (!overlay || !video) return;

      if (video.videoWidth > 0 && video.videoHeight > 0) {
        if (overlay.width !== video.videoWidth || overlay.height !== video.videoHeight) {
          overlay.width = video.videoWidth;
          overlay.height = video.videoHeight;
        }
      }

      const ctx = overlay.getContext("2d");
      if (!ctx) return;
      ctx.clearRect(0, 0, overlay.width, overlay.height);

      if (!settingsRef.current.faceMesh || !landmarks) return;

      const strokeColor =
        currentState === "ALERT"
          ? "#FF3B5C"
          : currentState === "DROWSY"
            ? "#FBBF24"
            : "#14B8A6";

      ctx.strokeStyle = strokeColor;
      ctx.fillStyle = "#F8FAFC";
      ctx.lineWidth = 2;

      const drawEye = (points: [number, number][]) => {
        if (!points.length) return;
        ctx.beginPath();
        points.forEach(([nx, ny], idx) => {
          const x = nx * overlay.width;
          const y = ny * overlay.height;
          if (idx === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.stroke();

        for (const [nx, ny] of points) {
          ctx.beginPath();
          ctx.arc(nx * overlay.width, ny * overlay.height, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      };

      drawEye(landmarks.left_eye);
      drawEye(landmarks.right_eye);
    },
    []
  );

  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    const canvas = captureCanvasRef.current;
    if (!video || !canvas || video.readyState < 2) return null;

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.7);
  }, []);

  const startFrameLoop = useCallback(() => {
    const send = () => {
      const ws = wsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        const frame = captureFrame();
        if (frame) ws.send(frame);
      }
      frameLoopRef.current = window.setTimeout(send, FRAME_INTERVAL_MS);
    };
    send();
  }, [captureFrame]);

  // Send live sensitivity config whenever connected or sensitivity changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(
        JSON.stringify({
          type: "config",
          ear_threshold: preset.earThreshold,
          alert_duration: preset.alertDuration,
        })
      );
    }
  }, [wsConnected, preset.earThreshold, preset.alertDuration]);

  // Connect WebSocket
  useEffect(() => {
    let ws: WebSocket;
    let reconnectTimer: ReturnType<typeof setTimeout>;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      try {
        ws = new WebSocket(WS_URL);
      } catch {
        setWsConnected(false);
        return;
      }

      ws.onopen = () => {
        setWsConnected(true);
        wsRef.current = ws;
        const activePreset = SENSITIVITY_PRESETS[settingsRef.current.sensitivity];
        ws.send(
          JSON.stringify({
            type: "config",
            ear_threshold: activePreset.earThreshold,
            alert_duration: activePreset.alertDuration,
          })
        );
        startFrameLoop();
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data) as DetectionPayload & { type?: string };
          if (data.type) return;

          const nextState: MonitorStatus = data.state ?? "SAFE";
          const prev = prevStatusRef.current;

          const appendEvent = (
            type: DrowsinessEventRecord["type"],
            severity: DrowsinessEventRecord["severity"]
          ) => {
            const entry: DrowsinessEventRecord = {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              timestamp: new Date().toISOString(),
              type,
              durationSeconds: data.closed_duration ?? 0,
              severity,
            };
            sessionEventsRef.current = [entry, ...sessionEventsRef.current].slice(0, 25);
          };

          if (nextState === "DROWSY" && prev !== "DROWSY") {
            drowsyCountRef.current += 1;
            setEyesClosedEvents(drowsyCountRef.current);
            appendEvent("Eyes Closed", "warning");
          }

          if (nextState === "ALERT" && prev !== "ALERT") {
            alertCountRef.current += 1;
            setAlertsTriggered(alertCountRef.current);
            appendEvent("Microsleep Alert", "critical");

            if (
              settingsRef.current.notifications &&
              typeof window !== "undefined" &&
              "Notification" in window &&
              Notification.permission === "granted" &&
              document.hidden
            ) {
              new Notification("AwakeIQ Critical Alert", {
                body: "Drowsiness detected! Please focus or pull over safely.",
              });
            }
          }

          prevStatusRef.current = nextState;
          setStatus(nextState);
          setFaceDetected(Boolean(data.face_detected));
          setEar(typeof data.ear === "number" ? data.ear : null);
          drawLandmarks(data.landmarks, nextState);
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        setWsConnected(false);
        wsRef.current = null;
        if (frameLoopRef.current) clearTimeout(frameLoopRef.current);
        if (!disposed) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      disposed = true;
      clearTimeout(reconnectTimer);
      if (frameLoopRef.current) clearTimeout(frameLoopRef.current);
      if (ws) ws.close();
    };
  }, [drawLandmarks, startFrameLoop]);

  // Start camera
  useEffect(() => {
    let cancelled = false;

    const startCamera = async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480, facingMode: "user" },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
        setCameraReady(true);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Camera access denied";
        setCameraError(message);
      }
    };

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleAcknowledgeAlert = () => {
    stopAlarm();
    prevStatusRef.current = "SAFE";
    setStatus("SAFE");
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: "reset" }));
    }
  };

  const handleEndSession = () => {
    stopAlarm();
    const duration = sessionSecondsRef.current;
    const alerts = alertCountRef.current;
    const events = drowsyCountRef.current;

    if (duration >= 2 || events > 0 || alerts > 0) {
      recordSession({
        id: `${Date.now()}`,
        startedAt: sessionStartedAtRef.current,
        durationSeconds: duration,
        events,
        alerts,
        status: alerts > 0 ? "DANGER" : events > 0 ? "WARNING" : "SAFE",
        recentEvents: sessionEventsRef.current,
      });
    }
    router.push("/dashboard");
  };

  const formatTime = (totalSeconds: number) => {
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    return `${hrs > 0 ? hrs.toString().padStart(2, "0") + ":" : ""}${mins
      .toString()
      .padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  };

  const getStatusConfig = () => {
    switch (status) {
      case "SAFE":
        return {
          color: "text-safe",
          bg: "bg-safe/20",
          border: "border-safe",
          shadow: "shadow-[0_0_20px_rgba(34,197,94,0.28)]",
          label: "SAFE",
          Icon: ShieldCheck,
        };
      case "DROWSY":
        return {
          color: "text-warning",
          bg: "bg-warning/20",
          border: "border-warning",
          shadow: "shadow-[0_0_20px_rgba(251,191,36,0.45)] animate-pulse",
          label: "DROWSY - STAY ALERT",
          Icon: AlertTriangle,
        };
      case "ALERT":
        return {
          color: "text-danger",
          bg: "bg-danger/20",
          border: "border-danger",
          shadow: "shadow-[0_0_30px_rgba(255,59,92,0.75)] animate-pulse",
          label: "CRITICAL ALERT",
          Icon: ShieldAlert,
        };
    }
  };

  const sc = getStatusConfig();
  const StatusIcon = sc.Icon;
  const threshold = preset.earThreshold;
  const effectiveEar = ear ?? 0;
  const earPercentage = ear === null ? 0 : Math.min((effectiveEar / 0.5) * 100, 100);

  return (
    <div
      className="fixed inset-0 bg-primary flex flex-col overflow-hidden text-text-primary"
      onPointerDown={() => getAudioCtx()}
    >
      <div
        className="flex flex-col flex-1 overflow-hidden"
        inert={status === "ALERT" ? true : undefined}
      >
        {/* Top Bar */}
        <header className="flex justify-between items-center px-4 md:px-6 py-4 border-b border-surface-2 bg-surface-1/60 z-10 shrink-0 gap-3">
          <Link href="/" className="font-heading text-xl font-bold tracking-tight flex items-center gap-2">
            Awake<span className="text-accent">IQ</span>
          </Link>

          <div className="flex items-center gap-3 bg-surface-2 px-5 py-2 rounded-full border border-surface-2">
            <Clock size={16} className="text-accent" aria-hidden="true" />
            <span className="font-mono text-lg font-medium tracking-wider">
              {formatTime(sessionSeconds)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const ctx = getAudioCtx();
                triggerAlarmPulse(ctx, settings.alarmSound, settings.volume);
              }}
              aria-label="Test alarm audio"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-surface-2 bg-surface-2/60 hover:bg-surface-2 text-xs font-medium text-text-muted hover:text-text-primary transition-colors cursor-pointer"
            >
              <Volume2 size={14} aria-hidden="true" />
              Test Audio
            </button>
            <button
              type="button"
              onClick={handleEndSession}
              className="px-5 py-2 border-2 border-danger text-danger hover:bg-danger hover:text-white rounded-md font-bold transition-colors text-sm cursor-pointer"
            >
              END SESSION
            </button>
          </div>
        </header>

        {/* Main Content */}
        <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col lg:flex-row gap-6 overflow-y-auto lg:overflow-hidden">
          {/* Left/Center Area: Feed & Stats */}
          <div className="flex-1 flex flex-col gap-5 min-h-0">
            {/* Status Badge */}
            <div className="flex justify-center shrink-0" role="status" aria-live="polite">
              <div
                className={`px-7 py-2 md:py-2.5 rounded-full border-2 ${sc.border} ${sc.bg} ${sc.shadow} transition-all duration-300 backdrop-blur-sm`}
              >
                <div className="flex items-center gap-3">
                  <StatusIcon className={`w-5 h-5 ${sc.color}`} aria-hidden="true" />
                  <span className={`font-black tracking-widest text-base md:text-lg ${sc.color}`}>
                    {sc.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Webcam Feed Box */}
            <div
              className={`relative flex-1 min-h-[260px] bg-black rounded-2xl border-2 ${
                status === "SAFE"
                  ? "border-accent/40 shadow-[0_0_40px_rgba(20,184,166,0.12)]"
                  : status === "DROWSY"
                    ? "border-warning shadow-[0_0_50px_rgba(251,191,36,0.22)]"
                    : "border-danger shadow-[0_0_50px_rgba(255,59,92,0.4)]"
              } flex items-center justify-center overflow-hidden transition-all duration-500`}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />

              {/* Live Eye Landmark Mesh Overlay */}
              <canvas
                ref={overlayCanvasRef}
                className="absolute inset-0 w-full h-full object-cover scale-x-[-1] pointer-events-none"
              />

              {/* Hidden canvas for frame capture */}
              <canvas ref={captureCanvasRef} className="hidden" />

              {/* Camera error fallback */}
              {cameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-surface-1/90 gap-4">
                  <VideoOff className="w-16 h-16 text-danger" aria-hidden="true" />
                  <p className="text-text-muted text-sm text-center px-8">
                    Camera unavailable: {cameraError}
                  </p>
                </div>
              ) : null}

              {/* Alert pulse overlay */}
              <div
                aria-hidden="true"
                className={`absolute inset-0 pointer-events-none ${
                  status === "ALERT" ? "bg-danger/15 animate-pulse" : ""
                }`}
              />

              {/* Top Left Feed Label */}
              <div className="absolute top-4 left-4 bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-md border border-surface-2 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`w-2 h-2 rounded-full ${cameraReady ? "bg-safe animate-pulse" : "bg-danger"}`}
                />
                <span className="text-xs font-mono font-medium text-text-primary">
                  {cameraReady ? (faceDetected ? "FACE LOCKED" : "CAMERA ACTIVE") : "NO CAMERA"}
                </span>
              </div>

              {/* Top Right Connection + Mesh Badges */}
              <div className="absolute top-4 right-4 flex items-center gap-2">
                {settings.faceMesh ? (
                  <div className="bg-black/70 backdrop-blur-md px-2.5 py-1.5 rounded-md border border-surface-2 flex items-center gap-1.5">
                    <Eye size={13} className="text-accent" aria-hidden="true" />
                    <span className="text-xs font-mono text-text-muted">MESH</span>
                  </div>
                ) : null}
                <div className="bg-black/70 backdrop-blur-md px-3 py-1.5 rounded-md border border-surface-2 flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className={`w-2 h-2 rounded-full ${wsConnected ? "bg-safe" : "bg-danger animate-pulse"}`}
                  />
                  <span className="text-xs font-mono font-medium text-text-primary">
                    {wsConnected ? "AI CONNECTED" : "DISCONNECTED"}
                  </span>
                </div>
              </div>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-3 gap-4 shrink-0">
              <div className="bg-surface-1 border border-surface-2 rounded-xl p-4 flex flex-col justify-center">
                <span className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">
                  Sensitivity
                </span>
                <span className="text-xl md:text-2xl font-mono font-bold text-accent">
                  {settings.sensitivity}
                </span>
              </div>
              <div className="bg-surface-1 border border-surface-2 rounded-xl p-4 flex flex-col justify-center relative overflow-hidden group">
                <span className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">
                  Drowsy Events
                </span>
                <span className="text-xl md:text-2xl font-bold font-mono">{eyesClosedEvents}</span>
                <Activity
                  aria-hidden="true"
                  className="absolute right-4 bottom-4 text-warning/15 group-hover:text-warning/30 transition-colors w-10 h-10"
                />
              </div>
              <div className="bg-surface-1 border border-surface-2 rounded-xl p-4 flex flex-col justify-center relative overflow-hidden group">
                <span className="text-text-muted text-xs font-semibold uppercase tracking-wider mb-1">
                  Total Alerts
                </span>
                <span className="text-xl md:text-2xl font-bold font-mono text-danger">
                  {alertsTriggered}
                </span>
                <ShieldAlert
                  aria-hidden="true"
                  className="absolute right-4 bottom-4 text-danger/15 group-hover:text-danger/30 transition-colors w-10 h-10"
                />
              </div>
            </div>
          </div>

          {/* Right Area: EAR Panel */}
          <aside className="w-full lg:w-72 bg-surface-1 rounded-2xl border border-surface-2 p-6 flex flex-col shrink-0">
            <div className="mb-6">
              <h2 className="font-heading font-bold text-lg mb-1">EAR Metrics</h2>
              <p className="text-xs text-text-muted">Eye Aspect Ratio live gauge</p>
            </div>

            <div className="flex-1 min-h-[180px] flex flex-row items-center justify-center gap-8 py-4 relative">
              <div className="relative h-full w-24 bg-surface-2 rounded-[2rem] p-2 flex flex-col-reverse shadow-inner border border-black/50">
                {/* Threshold Marker */}
                <div
                  className="absolute left-0 right-0 border-t-2 border-warning z-10 border-dashed"
                  style={{ bottom: `${(threshold / 0.5) * 100}%` }}
                >
                  <div className="absolute right-full mr-2 transform translate-y-[-50%] text-xs font-mono font-bold text-warning whitespace-nowrap">
                    {threshold.toFixed(2)}
                  </div>
                </div>

                {/* Dynamic Fill Bar */}
                <div
                  className={`w-full rounded-[1.5rem] transition-all duration-200 ease-out relative overflow-hidden ${
                    ear !== null && ear < threshold
                      ? "bg-danger shadow-[0_0_15px_rgba(255,59,92,0.5)]"
                      : "bg-safe shadow-[0_0_15px_rgba(34,197,94,0.3)]"
                  }`}
                  style={{ height: `${earPercentage}%` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />
                  <div className="absolute top-0 left-0 right-0 h-1 bg-white/40" />
                </div>
              </div>
            </div>

            <div className="mt-6 text-center bg-surface-2 rounded-lg py-4 border border-surface-2 shadow-inner">
              <span className="text-xs text-text-muted font-semibold uppercase tracking-widest block mb-1">
                {faceDetected ? "Current Value" : "No Face Detected"}
              </span>
              <span
                className={`text-4xl font-mono font-bold transition-colors ${
                  ear === null
                    ? "text-text-muted"
                    : ear < threshold
                      ? "text-danger"
                      : "text-safe"
                }`}
              >
                {ear === null ? "--" : ear.toFixed(2)}
              </span>
            </div>
          </aside>
        </div>
      </div>

      {/* Full Screen Alarm Dialog */}
      {status === "ALERT" ? (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="alert-dialog-title"
          className="fixed inset-0 z-50 bg-danger/92 backdrop-blur-md flex flex-col items-center justify-center"
        >
          <div className="absolute inset-0 bg-black/20 animate-pulse mix-blend-overlay pointer-events-none" />

          <div className="relative flex flex-col items-center">
            <AlertTriangle className="text-white w-28 h-28 mb-8 animate-bounce" aria-hidden="true" />
            <h1
              id="alert-dialog-title"
              className="text-white text-5xl md:text-7xl font-black mb-12 tracking-widest text-center px-4 drop-shadow-[0_0_20px_rgba(0,0,0,0.5)] uppercase font-heading"
            >
              Drowsiness
              <br />
              Detected
            </h1>
            <button
              ref={awakeButtonRef}
              type="button"
              onClick={handleAcknowledgeAlert}
              className="px-12 py-5 bg-white text-danger text-2xl font-bold rounded-full shadow-[0_0_40px_rgba(255,255,255,0.4)] hover:scale-105 active:scale-95 transition-all duration-300 uppercase tracking-widest border-4 border-white/50 cursor-pointer"
            >
              I&apos;m Awake
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
