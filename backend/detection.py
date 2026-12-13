import math
import os
import threading
import time
from typing import Any

import cv2
import mediapipe as mp
import numpy as np

# MediaPipe Face Mesh landmark indices for eyes
# Left eye: 6 points (outer, upper-outer, upper-inner, inner, lower-inner, lower-outer)
LEFT_EYE = [362, 385, 387, 263, 373, 380]
# Right eye: 6 points
RIGHT_EYE = [33, 160, 158, 133, 153, 144]

DEFAULT_EAR_THRESHOLD = 0.20
DEFAULT_ALERT_DURATION = 1.5  # seconds

MODEL_PATH = os.path.join(os.path.dirname(__file__), "face_landmarker.task")

_LANDMARKER_LOCK = threading.Lock()
_SHARED_LANDMARKERS: dict[str, mp.tasks.vision.FaceLandmarker] = {}


def get_shared_landmarker(model_path: str = MODEL_PATH) -> mp.tasks.vision.FaceLandmarker:
    """Return a cached CPU FaceLandmarker instance for the given model path."""
    resolved = os.path.abspath(model_path)
    with _LANDMARKER_LOCK:
        landmarker = _SHARED_LANDMARKERS.get(resolved)
        if landmarker is None:
            if not os.path.exists(resolved):
                raise FileNotFoundError(
                    f"MediaPipe FaceLandmarker model not found at '{resolved}'. "
                    "Download face_landmarker.task into the backend/ directory."
                )
            options = mp.tasks.vision.FaceLandmarkerOptions(
                base_options=mp.tasks.BaseOptions(
                    model_asset_path=resolved,
                    delegate=mp.tasks.BaseOptions.Delegate.CPU,
                ),
                running_mode=mp.tasks.vision.RunningMode.IMAGE,
                num_faces=1,
                min_face_detection_confidence=0.5,
                min_face_presence_confidence=0.5,
                min_tracking_confidence=0.5,
            )
            landmarker = mp.tasks.vision.FaceLandmarker.create_from_options(options)
            _SHARED_LANDMARKERS[resolved] = landmarker
        return landmarker


def compute_ear(landmarks: Any, eye_indices: list[int]) -> float:
    """Compute Eye Aspect Ratio for one eye from 6 landmark points.

    EAR = (||p2-p6|| + ||p3-p5||) / (2 * ||p1-p4||)
    """
    pts = np.array([(landmarks[i].x, landmarks[i].y) for i in eye_indices], dtype=np.float64)
    vertical_1 = float(np.linalg.norm(pts[1] - pts[5]))
    vertical_2 = float(np.linalg.norm(pts[2] - pts[4]))
    horizontal = float(np.linalg.norm(pts[0] - pts[3]))
    if horizontal == 0.0:
        return 0.0
    return (vertical_1 + vertical_2) / (2.0 * horizontal)


def _extract_eye_points(landmarks: Any, eye_indices: list[int]) -> list[list[float]]:
    """Return rounded normalized [x, y] coordinates for an eye contour."""
    return [[round(float(landmarks[i].x), 4), round(float(landmarks[i].y), 4)] for i in eye_indices]


class DrowsinessDetector:
    """Tracks Eye Aspect Ratio (EAR) over time to detect drowsiness and microsleep alerts."""

    def __init__(
        self,
        ear_threshold: float = DEFAULT_EAR_THRESHOLD,
        alert_duration: float = DEFAULT_ALERT_DURATION,
        model_path: str = MODEL_PATH,
    ) -> None:
        self.landmarker = get_shared_landmarker(model_path)
        self.ear_threshold = DEFAULT_EAR_THRESHOLD
        self.alert_duration = DEFAULT_ALERT_DURATION
        self.configure(ear_threshold=ear_threshold, alert_duration=alert_duration)
        self.eyes_closed_since: float | None = None
        self.cooldown_until: float = 0.0

    def configure(
        self,
        ear_threshold: float | None = None,
        alert_duration: float | None = None,
    ) -> None:
        """Update detection sensitivity bounds safely."""
        if ear_threshold is not None and math.isfinite(ear_threshold):
            self.ear_threshold = max(0.10, min(0.40, float(ear_threshold)))
        if alert_duration is not None and math.isfinite(alert_duration):
            self.alert_duration = max(0.3, min(10.0, float(alert_duration)))

    def reset(self, cooldown_seconds: float = 1.5) -> None:
        """Acknowledge an active alert and grant a short grace window."""
        self.eyes_closed_since = None
        self.cooldown_until = time.monotonic() + max(0.0, cooldown_seconds)

    def close(self) -> None:
        """Detach per-session references without closing the shared FaceLandmarker."""
        self.landmarker = None

    def process_frame(self, frame: np.ndarray) -> dict[str, Any]:
        """Process a BGR frame and return detection state, EAR, and eye landmarks."""
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
        with _LANDMARKER_LOCK:
            result = self.landmarker.detect(mp_image)

        if not result.face_landmarks:
            self.eyes_closed_since = None
            return {
                "state": "SAFE",
                "ear": None,
                "face_detected": False,
                "closed_duration": 0.0,
                "landmarks": None,
            }

        landmarks = result.face_landmarks[0]
        left_ear = compute_ear(landmarks, LEFT_EYE)
        right_ear = compute_ear(landmarks, RIGHT_EYE)
        avg_ear = round((left_ear + right_ear) / 2.0, 4)

        now = time.monotonic()
        closed_duration = 0.0

        if now < self.cooldown_until:
            self.eyes_closed_since = None
            state = "SAFE"
        elif avg_ear < self.ear_threshold:
            if self.eyes_closed_since is None:
                self.eyes_closed_since = now
            closed_duration = round(now - self.eyes_closed_since, 2)
            state = "ALERT" if closed_duration >= self.alert_duration else "DROWSY"
        else:
            self.eyes_closed_since = None
            state = "SAFE"

        return {
            "state": state,
            "ear": avg_ear,
            "face_detected": True,
            "closed_duration": closed_duration,
            "landmarks": {
                "left_eye": _extract_eye_points(landmarks, LEFT_EYE),
                "right_eye": _extract_eye_points(landmarks, RIGHT_EYE),
            },
        }
