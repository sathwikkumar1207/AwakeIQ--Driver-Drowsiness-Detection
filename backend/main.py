import base64
import binascii
import json
import os

import cv2
import numpy as np
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from detection import DrowsinessDetector, MODEL_PATH

app = FastAPI(title="AwakeIQ Backend", version="1.0.0")

cors_origins_env = os.getenv("CORS_ORIGINS", "*")
allow_origins = (
    ["*"]
    if cors_origins_env.strip() == "*"
    else [origin.strip() for origin in cors_origins_env.split(",") if origin.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=allow_origins != ["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    return {
        "service": "awakeiq-backend",
        "status": "ok",
        "health": "/health",
        "ws": "/ws",
        "docs": "/docs",
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "service": "awakeiq-backend",
        "model_loaded": os.path.exists(MODEL_PATH),
    }


def _decode_frame(payload: str) -> np.ndarray | None:
    """Decode a base64 image string (with optional data-URL prefix) into a BGR frame."""
    encoded = payload.split(",", 1)[1] if "," in payload else payload
    try:
        img_bytes = base64.b64decode(encoded, validate=True)
    except (binascii.Error, ValueError):
        return None
    if not img_bytes:
        return None
    np_arr = np.frombuffer(img_bytes, dtype=np.uint8)
    return cv2.imdecode(np_arr, cv2.IMREAD_COLOR)


@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    detector = DrowsinessDetector()

    try:
        while True:
            data = await ws.receive_text()
            stripped = data.lstrip()

            if stripped.startswith("{"):
                try:
                    msg = json.loads(stripped)
                except json.JSONDecodeError:
                    await ws.send_text(json.dumps({"type": "error", "message": "Invalid JSON message"}))
                    continue

                msg_type = msg.get("type")
                if msg_type == "config":
                    detector.configure(
                        ear_threshold=msg.get("ear_threshold"),
                        alert_duration=msg.get("alert_duration"),
                    )
                    await ws.send_text(
                        json.dumps(
                            {
                                "type": "config_ack",
                                "ear_threshold": detector.ear_threshold,
                                "alert_duration": detector.alert_duration,
                            }
                        )
                    )
                elif msg_type == "reset":
                    detector.reset()
                    await ws.send_text(json.dumps({"type": "reset_ack", "state": "SAFE"}))
                continue

            frame = _decode_frame(data)
            if frame is None:
                await ws.send_text(
                    json.dumps(
                        {
                            "state": "SAFE",
                            "ear": None,
                            "face_detected": False,
                            "closed_duration": 0.0,
                            "landmarks": None,
                        }
                    )
                )
                continue

            result = detector.process_frame(frame)
            await ws.send_text(json.dumps(result))

    except WebSocketDisconnect:
        pass
    finally:
        detector.close()
