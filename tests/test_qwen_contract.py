import base64
import hashlib
import io
import json
import tempfile
import unittest
import wave
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from server.qwen.provider import validate, verify_model, REVISIONS, select_device

class ProviderContractTests(unittest.TestCase):
    def test_gpu_selection(self):
        free = [6 * 1024**3, 8 * 1024**3]
        current = [0]
        class Device:
            def __init__(self, index):
                self.index = index
            def __enter__(self):
                current[0] = self.index
            def __exit__(self, *args):
                pass
        cuda = SimpleNamespace(is_available=lambda: True, device_count=lambda: 2,
            device=Device, mem_get_info=lambda: (free[current[0]], 0),
            get_device_capability=lambda i: (6 if i == 0 else 8, 0),
            is_bf16_supported=lambda: True)
        torch = SimpleNamespace(cuda=cuda, backends=SimpleNamespace(), bfloat16='bf16', float16='fp16')
        with patch.dict('os.environ', {'MOMO_QWEN_MIN_FREE_GIB': '4.5', 'MOMO_QWEN_ALLOW_MPS': '0'}):
            self.assertEqual(select_device(torch), ('cuda:1', 'bf16'))
            free[1] = 2 * 1024**3
            self.assertEqual(select_device(torch), ('cuda:0', 'fp16'))
            free[0] = 2 * 1024**3
            with self.assertRaisesRegex(RuntimeError, 'gpu_unavailable'):
                select_device(torch)

    def test_mps_requires_opt_in(self):
        torch = SimpleNamespace(cuda=SimpleNamespace(is_available=lambda: False),
            backends=SimpleNamespace(mps=SimpleNamespace(is_available=lambda: True)),
            mps=SimpleNamespace(recommended_max_memory=lambda: 8 * 1024**3,
                current_allocated_memory=lambda: 0), float16='fp16')
        with patch.dict('os.environ', {'MOMO_QWEN_MIN_FREE_GIB': '4.5', 'MOMO_QWEN_ALLOW_MPS': '0'}):
            with self.assertRaisesRegex(RuntimeError, 'gpu_unavailable'):
                select_device(torch)
            with patch.dict('os.environ', {'MOMO_QWEN_ALLOW_MPS': '1'}):
                self.assertEqual(select_device(torch), ('mps', 'fp16'))

    def test_pinned_inventory(self):
        with tempfile.TemporaryDirectory(dir=".tmp") as root:
            path = Path(root) / "config.json"
            path.write_bytes(b"fixture")
            name, revision = REVISIONS["actor"]
            entry = {"name": name, "revision": revision, "path": root,
                     "files": {"config.json": hashlib.sha256(b"fixture").hexdigest()}}
            self.assertEqual(verify_model("actor", entry), str(Path(root).resolve()))
            path.write_bytes(b"changed")
            with self.assertRaises(ValueError):
                verify_model("actor", entry)

    def test_modes_and_consent(self):
        actor = {"mode": "actor", "text": "Hello", "direction": "Warm",
                 "language": "English", "speaker": "Serena", "consent": True}
        self.assertEqual(validate(actor, {"actor"}), actor)
        with self.assertRaises(ValueError):
            validate({**actor, "consent": False}, {"actor"})
        with self.assertRaises(ValueError):
            validate({**actor, "language": "Hindi"}, {"actor"})

    def test_clone_reference(self):
        buf = io.BytesIO()
        with wave.open(buf, "wb") as wav:
            wav.setnchannels(1)
            wav.setsampwidth(2)
            wav.setframerate(24000)
            wav.writeframes(bytes(48000))
        request = {"mode": "clone", "text": "Hello", "direction": "",
                   "language": "English", "consent": True, "transcript": "Test", "adult_female_authorized": True,
                   "reference": base64.b64encode(buf.getvalue()).decode()}
        self.assertEqual(validate(request, {"clone"}), request)
        with self.assertRaisesRegex(ValueError, "authorization"):
            validate({key: value for key, value in request.items() if key != "adult_female_authorized"}, {"clone"})
        with self.assertRaisesRegex(ValueError, "Unsupported speaker"):
            validate({"mode": "actor", "text": "Hello", "direction": "", "language": "English", "speaker": "Ryan", "consent": True}, {"actor"})
        with self.assertRaises(ValueError):
            validate({**request, "direction": "Whisper"}, {"clone"})

if __name__ == "__main__":
    unittest.main()
