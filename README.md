# AwakeIQ — Intelligent Fatigue & Microsleep Shield

> **Stay Focused. Stay Safe.**  
> A real-time, local-first AI driver drowsiness and microsleep detection platform powered by **MediaPipe Face Landmarker**, **OpenCV**, **FastAPI WebSockets**, **Next.js 16**, and the **Web Audio / Speech Synthesis APIs**.

---

## Table of Contents

- [Overview](#overview)
- [GitHub Repository Summary & Metadata](#github-repository-summary--metadata)
- [Skills & Technology Stack](#skills--technology-stack)
- [Key Features](#key-features)
- [System Architecture](#system-architecture)
- [Computer Vision & EAR Detection Pipeline](#computer-vision--ear-detection-pipeline)
  - [Eye Aspect Ratio (EAR) Formula](#eye-aspect-ratio-ear-formula)
  - [Drowsiness State Machine](#drowsiness-state-machine)
  - [Sensitivity Presets](#sensitivity-presets)
- [Application Routes & User Experience](#application-routes--user-experience)
- [API & WebSocket Protocol Reference](#api--websocket-protocol-reference)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
  - [Prerequisites](#prerequisites)
  - [1. Clone the Repository](#1-clone-the-repository)
  - [2. Backend Setup (FastAPI + MediaPipe)](#2-backend-setup-fastapi--mediapipe)
  - [3. Frontend Setup (Next.js)](#3-frontend-setup-nextjs)
- [Environment Configuration](#environment-configuration)
- [Live Deployment (Render + Vercel)](#live-deployment-render--vercel)
- [Verification & Testing](#verification--testing)
- [Privacy & Safety Notice](#privacy--safety-notice)
- [Troubleshooting](#troubleshooting)
- [Live Links](#live-links)
- [License](#license)

---

## Overview

Driver fatigue and microsleep episodes are among the leading preventable causes of road accidents. Even a **1.5–2 second** lapse in visual attention at highway speeds covers tens of meters without awareness.

**AwakeIQ** solves this with a low-latency, privacy-preserving webcam monitoring pipeline:

1. The browser captures live webcam frames (`640×480`) and streams JPEG snapshots over a persistent **WebSocket** connection every `150ms`.
2. A **FastAPI** backend decodes each frame with **OpenCV** and **NumPy**, then runs **Google MediaPipe Face Landmarker** to locate facial landmarks in real time.
3. AwakeIQ computes the **Eye Aspect Ratio (EAR)** across 6 anatomical landmarks per eye and drives a deterministic state machine (`SAFE` → `DROWSY` → `ALERT`) with configurable thresholds and a post-acknowledgment cooldown window.
4. The **Next.js** cockpit HUD renders live EAR gauges, optional mirrored eye-mesh landmark overlays, escalating multi-mode alarms (**Web Audio API** synthesized tones & **SpeechSynthesis** voice warnings), optional background **Browser Notifications**, and local-first **Session History** telemetry.

All video processing happens **in memory on your local machine**—no video frames or facial data are ever uploaded to external cloud servers or persisted to disk.

---

## GitHub Repository Summary & Metadata

If you are setting up the repository **About** section or showcasing AwakeIQ in a portfolio:

- **Suggested Description:**  
  `Real-time AI driver drowsiness and microsleep detection system using MediaPipe Face Landmarker, OpenCV, FastAPI WebSockets, Next.js 16, and Web Audio smart alerts.`
- **Suggested Topics / Tags:**  
  `driver-drowsiness-detection` · `computer-vision` · `mediapipe` · `opencv` · `fastapi` · `websockets` · `nextjs` · `react` · `typescript` · `tailwindcss` · `eye-aspect-ratio` · `web-audio-api` · `real-time-ai`

---

## Skills & Technology Stack

### Computer Vision & AI Inference
- **Google MediaPipe (`mediapipe`)** — `FaceLandmarker` task pipeline (`face_landmarker.task`) for 468+ facial landmark extraction and eye-contour tracking
- **OpenCV (`opencv-python`)** — Frame decoding (`cv2.imdecode`), color-space conversion (`BGR` → `RGB`), and JPEG buffer handling
- **NumPy (`numpy`)** — Vectorized Euclidean distance calculations for Eye Aspect Ratio (EAR) telemetry
- **Biometric Signal Processing** — Real-time EAR computation, temporal eye-closure duration tracking, hysteresis/cooldown grace windows

### Backend & Real-Time Communication
- **Python 3.11+** — Type-annotated backend architecture (`typing`, `asyncio`, `unittest`)
- **FastAPI** — Asynchronous REST endpoints (`/`, `/health`), CORS middleware, and stateful WebSocket server (`/ws`)
- **Uvicorn (`uvicorn[standard]`) & WebSockets (`websockets`)** — High-concurrency ASGI server and full-duplex binary/text frame streaming
- **JSON Control Plane** — Live dynamic threshold reconfiguration (`config` / `config_ack`) and alert reset (`reset` / `reset_ack`) over the active WebSocket

### Frontend & Interactive HUD
- **Next.js 16 (App Router)** — Multi-route React web application (`/`, `/monitor`, `/dashboard`, `/settings`)
- **React 19** — `useSyncExternalStore` reactive local stores, `useRef` frame-loop orchestration, `useCallback` / `useEffect` lifecycle management
- **TypeScript 5** — Strict static typing across WebSocket payloads, settings schemas, and session telemetry records
- **Tailwind CSS v4** — Custom `@theme inline` dark-cockpit design tokens, semantic status colors (`safe`, `warning`, `danger`), and responsive layout
- **Lucide React** — Crisp vector iconography across navigation, HUD gauges, and analytics cards

### Browser & Web Platform APIs
- **WebRTC / MediaDevices (`getUserMedia`)** — Front-facing webcam capture and clean stream track teardown
- **HTML5 Canvas (`2D Context`)** — Hidden offscreen JPEG frame capture (`toDataURL`) and mirrored live eye-contour mesh rendering
- **Web Audio API (`AudioContext`)** — Zero-asset procedural sound synthesis (`square` digital beep, dual-oscillator `sawtooth` car horn, `triangle` alert chime)
- **Web Speech API (`window.speechSynthesis`)** — Spoken `"Wake up! Drowsiness detected."` voice intervention
- **Browser Notifications API** — Background-tab critical alerts when monitoring runs behind another window
- **Web Storage API (`localStorage`)** — Cross-tab synchronized preferences (`awakeiq.settings.v1`) and local drive history (`awakeiq.sessions.v1`)

### Accessibility & Engineering Practices
- **WCAG / ARIA Patterns** — `role="alertdialog"`, `aria-modal="true"`, `inert` background locking during critical alerts, `aria-live="polite"` status regions, `prefers-reduced-motion`, and `:focus-visible` indicators
- **Automated Testing & Quality Gates** — Backend `unittest` suite with `MagicMock` / `patch` for deterministic state-machine and WebSocket testing, ESLint 9, and Next.js production build verification

---

## Key Features

- **Low-Latency WebSocket Pipeline**: Captures frames every `150ms` in the browser and streams base64-encoded JPEGs to FastAPI, automatically reconnecting every `2s` if the backend restarts.
- **Real-Time Eye Aspect Ratio (EAR) Gauge**: Live vertical progress gauge with a dashed threshold marker and color-coded numeric readout (`--` when no face is detected).
- **Live Eye Mesh Overlay**: Toggleable HTML5 Canvas overlay that draws the 6-point left and right eye contours and vertices directly over the mirrored webcam feed, tinted teal (`SAFE`), amber (`DROWSY`), or crimson (`ALERT`).
- **Three-Stage Escalation & Cooldown**:
  - `SAFE` → Green status pill
  - `DROWSY` → Amber warning pulse when EAR drops below threshold
  - `ALERT` → Full-screen high-contrast `Drowsiness Detected` modal with continuous audio alarm until the driver clicks **`I'm Awake`** (triggering a `1.5s` reset cooldown)
- **Configurable Sensitivity Presets**: Switch seamlessly between `Low`, `Medium`, and `High` presets in `/settings`; updates push live to the backend over WebSocket.
- **Multi-Mode Smart Alarm Engine**: Choose `Standard Beep`, `Car Horn`, or `Voice Alert`, calibrate volume (`0–100%`), test audio directly in `/settings` or `/monitor`, and optionally enable background browser notifications.
- **Local-First Session Telemetry Dashboard**: Automatically records completed monitoring sessions (`>= 2s` or with recorded events/alerts) to `localStorage`, computing KPIs (Total Sessions, Total Alerts, Average Session Duration, Safe Drive Rate) alongside a Recorded Sessions table and Recent Events timeline.

---

## System Architecture

```mermaid
flowchart LR
    subgraph Browser["Browser (Next.js 16 + React 19)"]
        Cam["Webcam (getUserMedia 640x480)"] --> Capture["Offscreen Canvas (JPEG @ 150ms)"]
        Capture -->|"Base64 Frame / JSON Config"| WSClient["WebSocket Client"]
        WSClient -->|"State, EAR, Landmarks"| HUD["Monitor HUD (/monitor)"]
        HUD --> Mesh["Mirrored Canvas Eye Mesh"]
        HUD --> Alarm["Web Audio + SpeechSynthesis + Notifications"]
        HUD -->|"End Session"| Storage["localStorage (Sessions & Settings)"]
        Storage --> Dash["Dashboard (/dashboard)"]
        Settings["Settings (/settings)"] -->|"Sync & Live Config"| WSClient
    end

    subgraph Backend["Local AI Service (FastAPI + Python)"]
        WSServer["WS /ws & HTTP /health"] --> Decode["OpenCV + NumPy Frame Decoder"]
        Decode --> MP["MediaPipe FaceLandmarker"]
        MP --> EAR["EAR Calculator (6 pts / eye)"]
        EAR --> SM["Drowsiness State Machine (SAFE / DROWSY / ALERT)"]
        SM -->|"JSON Detection Payload"| WSServer
    end

    WSClient <-->|"ws://localhost:8000/ws"| WSServer
```

---

## Computer Vision & EAR Detection Pipeline

### Eye Aspect Ratio (EAR) Formula

AwakeIQ extracts 6 specific landmark coordinates from MediaPipe's Face Mesh for each eye:

- **Left Eye Indices:** `[362, 385, 387, 263, 373, 380]`
- **Right Eye Indices:** `[33, 160, 158, 133, 153, 144]`

For landmarks $p_1, p_2, p_3, p_4, p_5, p_6$ ordered as `[outer, upper-outer, upper-inner, inner, lower-inner, lower-outer]`, the Eye Aspect Ratio is computed as:

$$\text{EAR} = \frac{\lVert p_2 - p_6 \rVert + \lVert p_3 - p_5 \rVert}{2 \cdot \lVert p_1 - p_4 \rVert}$$

The detector averages `left_ear` and `right_ear` (`avg_ear`) rounded to 4 decimal places. When the eyes are open, EAR remains relatively stable (~`0.25–0.40`); when the eyelids close, the vertical distances collapse toward zero while the horizontal eye width stays constant, causing EAR to drop sharply.

### Drowsiness State Machine

```mermaid
stateDiagram-v2
    [*] --> SAFE
    SAFE --> DROWSY: avg_ear < ear_threshold
    DROWSY --> SAFE: avg_ear >= ear_threshold OR no face detected
    DROWSY --> ALERT: closed_duration >= alert_duration
    ALERT --> SAFE: User clicks "I'm Awake" (reset + 1.5s cooldown) OR eyes reopen
```

- **Safe Bounds Clamping:** Backend `DrowsinessDetector.configure()` clamps `ear_threshold` to `[0.10, 0.40]` and `alert_duration` to `[0.3, 10.0]` seconds.
- **Cooldown Grace Window:** Acknowledging an alert sends `{"type": "reset"}` to the server, clearing `eyes_closed_since` and activating a `1.5s` cooldown (`cooldown_until`) so normal post-alert blinking does not immediately re-trigger the alarm.

### Sensitivity Presets

| Preset | EAR Threshold | Closure Duration | Recommended Use Case |
| :--- | :---: | :---: | :--- |
| **Low** | `0.16` | `3.0s` | Glasses wearers, bright glare, or low-light environments |
| **Medium** *(Default)* | `0.20` | `1.5s` | Balanced everyday driving conditions |
| **High** | `0.25` | `0.6s` | Late-night highway driving or high-fatigue risk |

---

## Application Routes & User Experience

| Route | Purpose | Highlights |
| :--- | :--- | :--- |
| `/` | **Landing Page** | Hero CTA, 3-step *How It Works* walkthrough, 6-card feature showcase |
| `/monitor` | **Live Monitoring Cockpit** | Fullscreen HUD, mirrored webcam + eye mesh, vertical EAR gauge, session timer, `Test Audio`, `END SESSION`, critical `alertdialog` |
| `/dashboard` | **Session History & Telemetry** | 4 KPI summary cards, Recorded Sessions table (`Safe` / `Warning` / `Danger`), Recent Events timeline, `Clear History` |
| `/settings` | **Configuration** | Sensitivity segmented control, Face Mesh toggle, Alarm Sound selector with live preview, Volume slider (`0–100%`), Browser Notifications toggle |

---

## API & WebSocket Protocol Reference

### HTTP Endpoints (`backend/main.py`)

- **`GET /`** — Service discovery payload:
  ```json
  {
    "service": "awakeiq-backend",
    "status": "ok",
    "health": "/health",
    "ws": "/ws",
    "docs": "/docs"
  }
  ```
- **`GET /health`** — Health and model readiness check:
  ```json
  {
    "status": "ok",
    "service": "awakeiq-backend",
    "model_loaded": true
  }
  ```

### WebSocket Endpoint (`WS /ws`)

Each client connection initializes an isolated `DrowsinessDetector` instance that is cleanly released on disconnect.

#### Client → Server Messages

1. **Frame Payload (Text):** Base64-encoded JPEG string (with or without `data:image/jpeg;base64,` prefix).
2. **Update Configuration (JSON):**
   ```json
   {
     "type": "config",
     "ear_threshold": 0.2,
     "alert_duration": 1.5
   }
   ```
3. **Acknowledge / Reset Alert (JSON):**
   ```json
   { "type": "reset" }
   ```

#### Server → Client Responses

1. **Detection Result (on frame):**
   ```json
   {
     "state": "SAFE",
     "ear": 0.3124,
     "face_detected": true,
     "closed_duration": 0.0,
     "landmarks": {
       "left_eye": [[0.6123, 0.4210], "..."],
       "right_eye": [[0.3812, 0.4205], "..."]
     }
   }
   ```
   When no face is detected or a frame cannot be decoded:
   ```json
   {
     "state": "SAFE",
     "ear": null,
     "face_detected": false,
     "closed_duration": 0.0,
     "landmarks": null
   }
   ```
2. **Control Acknowledgements / Errors:**
   - `{"type": "config_ack", "ear_threshold": 0.2, "alert_duration": 1.5}`
   - `{"type": "reset_ack", "state": "SAFE"}`
   - `{"type": "error", "message": "Invalid JSON message"}`

---

## Project Structure

```text
AwakeIQ/
├── backend/                          # FastAPI + MediaPipe EAR inference service
│   ├── Dockerfile                    # Production container (installs deps & fetches model)
│   ├── .dockerignore                 # Docker build context exclusions
│   ├── main.py                       # HTTP (/, /health) & WebSocket (/ws) server
│   ├── detection.py                  # EAR calculation & DrowsinessDetector state machine
│   ├── requirements.txt              # Python dependencies
│   ├── .env.example                  # Backend environment variable template
│   ├── face_landmarker.task          # MediaPipe FaceLandmarker model (git-ignored)
│   └── tests/
│       └── test_detection.py         # Unit tests for EAR math, state machine, and API
├── frontend/                         # Next.js 16 + React 19 + Tailwind CSS v4 app
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx              # Home / landing page
│   │   │   ├── layout.tsx            # Root layout, fonts (Inter & Space Grotesk), metadata
│   │   │   ├── globals.css           # Tailwind v4 theme tokens & accessibility rules
│   │   │   ├── monitor/page.tsx      # Live webcam cockpit, EAR gauge, alarm modal
│   │   │   ├── dashboard/page.tsx    # Session history KPIs, table & events timeline
│   │   │   └── settings/page.tsx     # Sensitivity, eye mesh, alarm & notification settings
│   │   ├── components/
│   │   │   ├── Navbar.tsx            # Sticky responsive header (hidden on /monitor)
│   │   │   └── Footer.tsx            # Application footer (hidden on /monitor)
│   │   └── lib/
│   │       ├── alarm.ts              # Web Audio oscillator synthesizer & SpeechSynthesis
│   │       ├── sessions.ts           # localStorage session history store & formatters
│   │       └── settings.ts           # localStorage settings store & sensitivity presets
│   ├── .env.example                  # Frontend environment variable template
│   ├── next.config.ts                # Next.js configuration
│   ├── eslint.config.mjs             # ESLint 9 configuration
│   ├── postcss.config.mjs            # PostCSS / Tailwind v4 plugin configuration
│   ├── tsconfig.json                 # TypeScript compiler configuration
│   └── package.json                  # Frontend scripts & dependencies
├── .gitignore                        # Root git ignore rules
├── LICENSE                           # MIT License
├── render.yaml                       # Render Blueprint for Docker Web Service
└── README.md                         # Project documentation
```

---

## Getting Started

### Prerequisites

- **Python** `3.10+` (tested with Python `3.11`)
- **Node.js** `20+` and **npm**
- A working **webcam** and modern desktop/laptop browser (Chrome, Edge, Firefox) with camera and audio permissions

### 1. Clone the Repository

```bash
git clone https://github.com/sathwikkumar1207/AwakeIQ--Driver-Drowsiness-Detection.git
cd AwakeIQ--Driver-Drowsiness-Detection
```

### 2. Backend Setup (FastAPI + MediaPipe)

**Windows (PowerShell):**

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

**macOS / Linux:**

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

#### Download the MediaPipe Face Landmarker Model

`backend/face_landmarker.task` is excluded from Git due to its binary size. Download the official MediaPipe `face_landmarker` float16 task bundle and place it inside `backend/face_landmarker.task`:

```powershell
# PowerShell (inside backend/)
Invoke-WebRequest -Uri "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task" -OutFile "face_landmarker.task"
```

```bash
# macOS / Linux (inside backend/)
curl -L -o face_landmarker.task https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task
```

Start the FastAPI server:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

Verify the backend is healthy by opening [http://localhost:8000/health](http://localhost:8000/health) — it should report `"model_loaded": true`.

### 3. Frontend Setup (Next.js)

In a separate terminal:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser and click **Start Monitoring**.

---

## Environment Configuration

Both services work out of the box locally with sensible defaults, and include `.env.example` templates:

### Backend (`backend/.env.example`)

```env
HOST=0.0.0.0
PORT=8000
CORS_ORIGINS=http://localhost:3000,http://127.0.0.1:3000
```

### Frontend (`frontend/.env.example`)

Copy `frontend/.env.example` to `frontend/.env.local` if connecting to a custom backend URL:

```env
NEXT_PUBLIC_WS_URL=ws://localhost:8000/ws
```

---

## Live Deployment (Render + Vercel)

AwakeIQ splits cleanly into a **Dockerized FastAPI WebSocket backend** (on Render) and a **Next.js frontend** (on Vercel):

### 1. Deploy Backend on Render
1. Open [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service**).
2. Connect the GitHub repo `sathwikkumar1207/AwakeIQ--Driver-Drowsiness-Detection`.
3. Render automatically reads `render.yaml` and builds `backend/Dockerfile` (which installs OpenCV/MediaPipe system libraries, downloads `face_landmarker.task`, and exposes `/health` and `/ws`).
4. Once live, note your backend URL (e.g., `https://awakeiq-backend.onrender.com`). Its WebSocket endpoint is `wss://awakeiq-backend.onrender.com/ws`.

### 2. Deploy Frontend on Vercel
1. Import `sathwikkumar1207/AwakeIQ--Driver-Drowsiness-Detection` in [Vercel](https://vercel.com/new) (or run `vercel --prod` from `frontend/`).
2. Set **Root Directory** to `frontend`.
3. Add the environment variable:
   ```env
   NEXT_PUBLIC_WS_URL=wss://<your-render-service>.onrender.com/ws
   ```
4. Deploy. *(Optional: update `CORS_ORIGINS` on Render to your `https://<your-app>.vercel.app` URL.)*

---

## Verification & Testing

### Backend Unit Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

Covers:
- Open vs. closed eye EAR calculation & zero-horizontal-distance edge cases
- Full `SAFE` → `DROWSY` → `ALERT` state transitions and post-reset cooldown behavior
- Sensitivity clamping bounds (`configure()`)
- Frame decoding (`_decode_frame`), `/health` readiness, and `/ws` JSON control handshake

### Frontend Lint & Production Build

```bash
cd frontend
npm run lint
npm run build
```

---

## Privacy & Safety Notice

- **Local-First Processing:** Webcam frames are captured in browser memory, analyzed on your local FastAPI backend, and immediately discarded. Neither video nor facial landmarks are recorded or transmitted externally.
- **Safety Disclaimer:** AwakeIQ is an assistive fatigue-awareness and educational computer-vision project. It is **not** a certified automotive safety system and should never replace responsible driving habits, rest breaks, or OEM driver-monitoring hardware.

---

## Troubleshooting

| Symptom | Likely Cause & Fix |
| :--- | :--- |
| **`AI CONNECTED` badge shows `DISCONNECTED`** | Ensure the FastAPI server is running on port `8000` (`uvicorn main:app --reload --port 8000`) and `NEXT_PUBLIC_WS_URL` matches `ws://localhost:8000/ws`. |
| **`FileNotFoundError: MediaPipe FaceLandmarker model not found`** | Download `face_landmarker.task` into `backend/face_landmarker.task` as described in [Backend Setup](#2-backend-setup-fastapi--mediapipe). |
| **No sound plays during an alert** | Click anywhere inside `/monitor` or press **Test Audio** so the browser unlocks `AudioContext`, and verify your volume in `/settings` is above `0%`. |
| **False alerts while wearing glasses or in dim light** | Switch Sensitivity to **Low** (`EAR 0.16`, `3.0s`) in `/settings` and ensure even front lighting on your face. |
| **Camera unavailable error** | Grant webcam permissions in browser site settings and ensure no other application holds an exclusive lock on the camera. |

---

## Live Links

- **Live Web App (Vercel):** [https://awakeiq.vercel.app](https://awakeiq.vercel.app)
- **Live AI Backend Health (Render):** [https://awakeiq-backend.onrender.com/health](https://awakeiq-backend.onrender.com/health)
- **WebSocket Inference Endpoint:** `wss://awakeiq-backend.onrender.com/ws`

> **Note:** The Render free-tier backend may sleep after ~15 minutes of inactivity and take ~30–50 seconds to wake on the first connection; `/monitor` automatically reconnects once ready.

---

## License

This project is licensed under the **MIT License** — see the [LICENSE](LICENSE) file for full details.
