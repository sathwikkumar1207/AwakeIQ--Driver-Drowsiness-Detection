import asyncio
import base64
import json
from types import SimpleNamespace
import unittest
from unittest.mock import MagicMock, patch

import cv2
from fastapi import WebSocketDisconnect
import numpy as np

from detection import DrowsinessDetector, LEFT_EYE, RIGHT_EYE, compute_ear
from main import _decode_frame, health, websocket_endpoint


def _make_landmarks(eye_opening: float) -> list[SimpleNamespace]:
    """Create 468 dummy landmarks with controlled eye vertical opening."""
    pts = [SimpleNamespace(x=0.5, y=0.5) for _ in range(468)]
    for eye in (LEFT_EYE, RIGHT_EYE):
        # [outer, upper-outer, upper-inner, inner, lower-inner, lower-outer]
        pts[eye[0]] = SimpleNamespace(x=0.2, y=0.5)
        pts[eye[3]] = SimpleNamespace(x=0.4, y=0.5)  # horizontal = 0.2
        half = eye_opening / 2.0
        pts[eye[1]] = SimpleNamespace(x=0.26, y=0.5 - half)
        pts[eye[5]] = SimpleNamespace(x=0.26, y=0.5 + half)
        pts[eye[2]] = SimpleNamespace(x=0.34, y=0.5 - half)
        pts[eye[4]] = SimpleNamespace(x=0.34, y=0.5 + half)
    return pts


class _FakeWebSocket:
    def __init__(self, incoming: list[str]):
        self._incoming = list(incoming)
        self.accepted = False
        self.sent: list[dict] = []

    async def accept(self):
        self.accepted = True

    async def receive_text(self) -> str:
        if not self._incoming:
            raise WebSocketDisconnect()
        return self._incoming.pop(0)

    async def send_text(self, text: str):
        self.sent.append(json.loads(text))


class TestComputeEar(unittest.TestCase):
    def test_open_vs_closed_ear(self):
        open_landmarks = _make_landmarks(0.08)  # EAR = (0.08 + 0.08) / (2 * 0.2) = 0.40
        closed_landmarks = _make_landmarks(0.02)  # EAR = (0.02 + 0.02) / (2 * 0.2) = 0.10

        self.assertAlmostEqual(compute_ear(open_landmarks, LEFT_EYE), 0.40, places=4)
        self.assertAlmostEqual(compute_ear(closed_landmarks, RIGHT_EYE), 0.10, places=4)

    def test_zero_horizontal_returns_zero(self):
        pts = [SimpleNamespace(x=0.5, y=0.5) for _ in range(468)]
        self.assertEqual(compute_ear(pts, LEFT_EYE), 0.0)


class TestDrowsinessDetector(unittest.TestCase):
    def test_state_transitions_and_reset(self):
        detector = DrowsinessDetector(ear_threshold=0.25, alert_duration=1.5)
        mock_landmarker = MagicMock()
        detector.landmarker = mock_landmarker

        frame = np.zeros((48, 48, 3), dtype=np.uint8)

        # No face detected
        mock_landmarker.detect.return_value = SimpleNamespace(face_landmarks=[])
        res = detector.process_frame(frame)
        self.assertEqual(res["state"], "SAFE")
        self.assertFalse(res["face_detected"])
        self.assertIsNone(res["ear"])

        # Open eyes -> SAFE
        mock_landmarker.detect.return_value = SimpleNamespace(
            face_landmarks=[_make_landmarks(0.08)]
        )
        with patch("detection.time.monotonic", return_value=10.0):
            res = detector.process_frame(frame)
        self.assertEqual(res["state"], "SAFE")
        self.assertTrue(res["face_detected"])
        self.assertAlmostEqual(res["ear"], 0.40, places=4)
        self.assertIsNotNone(res["landmarks"])

        # Closed eyes at t=11.0 -> DROWSY
        mock_landmarker.detect.return_value = SimpleNamespace(
            face_landmarks=[_make_landmarks(0.02)]
        )
        with patch("detection.time.monotonic", return_value=11.0):
            res = detector.process_frame(frame)
        self.assertEqual(res["state"], "DROWSY")
        self.assertEqual(res["closed_duration"], 0.0)

        # Still closed at t=12.6 (1.6s >= 1.5s) -> ALERT
        with patch("detection.time.monotonic", return_value=12.6):
            res = detector.process_frame(frame)
        self.assertEqual(res["state"], "ALERT")
        self.assertAlmostEqual(res["closed_duration"], 1.6, places=2)

        # Reset grants cooldown -> SAFE even if blink frame still low
        with patch("detection.time.monotonic", return_value=13.0):
            detector.reset(cooldown_seconds=1.5)
        with patch("detection.time.monotonic", return_value=13.5):
            res = detector.process_frame(frame)
        self.assertEqual(res["state"], "SAFE")

    def test_configure_clamps_values(self):
        detector = DrowsinessDetector()
        detector.configure(ear_threshold=0.99, alert_duration=0.01)
        self.assertEqual(detector.ear_threshold, 0.40)
        self.assertEqual(detector.alert_duration, 0.3)
        detector.close()


class TestBackendApi(unittest.TestCase):
    def test_health_and_decode_frame(self):
        body = asyncio.run(health())
        self.assertEqual(body["status"], "ok")
        self.assertEqual(body["service"], "awakeiq-backend")
        self.assertTrue(body["model_loaded"])

        self.assertIsNone(_decode_frame("not-valid-base64!!!"))
        blank = np.zeros((16, 16, 3), dtype=np.uint8)
        ok, buf = cv2.imencode(".jpg", blank)
        self.assertTrue(ok)
        data_url = "data:image/jpeg;base64," + base64.b64encode(buf.tobytes()).decode("ascii")
        decoded = _decode_frame(data_url)
        self.assertIsNotNone(decoded)
        self.assertEqual(decoded.shape[:2], (16, 16))

    def test_websocket_controls_and_invalid_frame(self):
        ws = _FakeWebSocket(
            [
                json.dumps({"type": "config", "ear_threshold": 0.22, "alert_duration": 2.0}),
                json.dumps({"type": "reset"}),
                "not-valid-base64!!!",
            ]
        )
        asyncio.run(websocket_endpoint(ws))
        self.assertTrue(ws.accepted)
        self.assertEqual(len(ws.sent), 3)
        self.assertEqual(ws.sent[0]["type"], "config_ack")
        self.assertAlmostEqual(ws.sent[0]["ear_threshold"], 0.22)
        self.assertAlmostEqual(ws.sent[0]["alert_duration"], 2.0)
        self.assertEqual(ws.sent[1], {"type": "reset_ack", "state": "SAFE"})
        self.assertEqual(ws.sent[2]["state"], "SAFE")
        self.assertFalse(ws.sent[2]["face_detected"])


if __name__ == "__main__":
    unittest.main()
