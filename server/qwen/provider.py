"""Optional Qwen provider for an operator-controlled GPU host. No downloads."""
import os
os.environ["HF_HUB_OFFLINE"] = "1"
os.environ["TRANSFORMERS_OFFLINE"] = "1"
import base64
import hashlib
import hmac
import io
import json
import math
import re
import wave
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

REVISIONS = {
    "actor": ("Qwen3-TTS-12Hz-1.7B-CustomVoice", "0c0e3051f131929182e2c023b9537f8b1c68adfe"),
    "design": ("Qwen3-TTS-12Hz-1.7B-VoiceDesign", "5ecdb67327fd37bb2e042aab12ff7391903235d3"),
    "clone": ("Qwen3-TTS-12Hz-1.7B-Base", "fd4b254389122332181a7c3db7f27e918eec64e3"),
}
LANGUAGES = ["English", "Japanese", "Chinese", "Korean", "German", "French", "Russian", "Portuguese", "Spanish", "Italian"]
SPEAKERS = ["Vivian", "Serena", "Ono_Anna", "Sohee"]

def verify_model(mode, entry):
    name, revision = REVISIONS[mode]
    if entry.get("name") != name or entry.get("revision") != revision:
        raise ValueError("Model identity or revision mismatch")
    root = Path(entry["path"]).resolve(strict=True)
    files = entry["files"]
    if not isinstance(files, dict) or not files:
        raise ValueError("File hashes required")
    actual = {str(p.relative_to(root)).replace("\\", "/") for p in root.rglob("*") if p.is_file()}
    if actual != set(files):
        raise ValueError("Model file inventory mismatch")
    for relative, expected in files.items():
        path = (root / relative).resolve(strict=True)
        if not path.is_relative_to(root) or not re.fullmatch(r"[a-f0-9]{64}", expected):
            raise ValueError("Invalid model manifest")
        digest = hashlib.sha256()
        with path.open("rb") as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                digest.update(chunk)
        if not hmac.compare_digest(digest.hexdigest(), expected):
            raise ValueError("Model integrity mismatch")
    return str(root)

def validate(data, enabled):
    if not isinstance(data, dict) or data.get("mode") not in enabled or data.get("consent") is not True:
        raise ValueError("Mode or consent invalid")
    text, direction = data.get("text"), data.get("direction")
    if not isinstance(text, str) or not text.strip() or len(text) > 180:
        raise ValueError("Invalid text")
    if not isinstance(direction, str) or len(direction) > 500:
        raise ValueError("Invalid direction")
    if data.get("language") not in LANGUAGES:
        raise ValueError("Unsupported language")
    if data["mode"] == "actor" and data.get("speaker") not in SPEAKERS:
        raise ValueError("Unsupported speaker")
    if data["mode"] == "clone":
        if direction:
            raise ValueError("Clone mode does not support instruction control")
        encoded = data.get("reference", "")
        if not isinstance(encoded, str) or len(encoded) > 6500000:
            raise ValueError("Invalid reference")
        raw = base64.b64decode(encoded, validate=True)
        with wave.open(io.BytesIO(raw), "rb") as wav:
            rate, frames = wav.getframerate(), wav.getnframes()
            if wav.getnchannels() != 1 or wav.getsampwidth() != 2 or not 8000 <= rate <= 48000 or not 1 <= frames / rate <= 15:
                raise ValueError("Invalid reference format")
        if data.get("adult_female_authorized") is not True:
            raise ValueError("Adult female voice authorization required")
        if not isinstance(data.get("transcript"), str) or not data["transcript"].strip() or len(data["transcript"]) > 500:
            raise ValueError("Reference transcript required")
    return data

def select_device(torch):
    """Select a visible GPU by free memory. No automatic CPU fallback."""
    minimum = float(os.environ.get("MOMO_QWEN_MIN_FREE_GIB", "4.5")) * 1024**3
    if not math.isfinite(minimum) or minimum <= 0:
        raise ValueError("Invalid GPU memory threshold")
    if torch.cuda.is_available():
        candidates = []
        for index in range(torch.cuda.device_count()):
            with torch.cuda.device(index):
                free, _ = torch.cuda.mem_get_info()
                major, _ = torch.cuda.get_device_capability(index)
                bf16 = major >= 8 and torch.cuda.is_bf16_supported()
                candidates.append((free, index, bf16))
        if candidates:
            free, index, bf16 = max(candidates, key=lambda item: item[0])
            if free >= minimum:
                return f"cuda:{index}", torch.bfloat16 if bf16 else torch.float16
    if os.environ.get("MOMO_QWEN_ALLOW_MPS") == "1" and getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        if hasattr(torch.mps, "recommended_max_memory") and hasattr(torch.mps, "current_allocated_memory"):
            free = torch.mps.recommended_max_memory() - torch.mps.current_allocated_memory()
            if free >= minimum:
                return "mps", torch.float16
    raise RuntimeError("gpu_unavailable")

class Engine:
    def __init__(self, manifest):
        self.paths = {mode: verify_model(mode, entry) for mode, entry in manifest.items()}
        self.mode = None
        self.model = None

    def generate(self, data):
        try:
            return self._generate(data)
        except RuntimeError as error:
            if "out of memory" in str(error).lower():
                self.model = None
                self.mode = None
                import gc
                import torch
                gc.collect()
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
                raise RuntimeError("gpu_unavailable") from error
            raise

    def _generate(self, data):
        import torch
        import soundfile as sf
        from qwen_tts import Qwen3TTSModel
        mode = data["mode"]
        if self.mode != mode:
            self.model = None
            self.mode = None
            import gc
            gc.collect()
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
            device, dtype = select_device(torch)
            try:
                self.model = Qwen3TTSModel.from_pretrained(
                    self.paths[mode], device_map=device, dtype=dtype,
                    attn_implementation="sdpa", local_files_only=True,
                )
            except torch.cuda.OutOfMemoryError as error:
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
                raise RuntimeError("gpu_unavailable") from error
            self.mode = mode
        kwargs = {"text": data["text"], "language": data["language"]}
        if mode == "actor":
            wavs, rate = self.model.generate_custom_voice(**kwargs, speaker=data["speaker"], instruct=data["direction"])
        elif mode == "design":
            wavs, rate = self.model.generate_voice_design(**kwargs, instruct=data["direction"])
        else:
            raw = base64.b64decode(data["reference"], validate=True)
            import numpy as np
            with wave.open(io.BytesIO(raw), "rb") as wav:
                rate = wav.getframerate()
                samples = np.frombuffer(wav.readframes(wav.getnframes()), dtype="<i2").astype("float32") / 32768
            wavs, rate = self.model.generate_voice_clone(**kwargs, ref_audio=(samples, rate), ref_text=data["transcript"])
        out = io.BytesIO()
        sf.write(out, wavs[0], rate, format="WAV", subtype="PCM_16")
        result = out.getvalue()
        if len(result) > 12000000:
            raise ValueError("Output exceeds limit")
        return result

def serve():
    token = os.environ["MOMO_QWEN_TOKEN"]
    if len(token) < 32:
        raise ValueError("A strong provider token is required")
    manifest = json.loads(Path(os.environ["MOMO_QWEN_MANIFEST"]).read_text(encoding="utf-8"))
    if not manifest or any(mode not in REVISIONS for mode in manifest):
        raise ValueError("Invalid manifest modes")
    engine = Engine(manifest)

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass
        def do_POST(self):
            if self.path != "/generate" or not hmac.compare_digest(self.headers.get("Authorization", ""), "Bearer " + token):
                self.send_error(401)
                return
            try:
                size = int(self.headers.get("Content-Length", "0"))
                if not 0 < size <= 6600000:
                    raise ValueError("Invalid size")
                data = validate(json.loads(self.rfile.read(size)), engine.paths)
                output = engine.generate(data)
                self.send_response(200)
                self.send_header("Content-Type", "audio/wav")
                self.send_header("Cache-Control", "no-store")
                self.send_header("Content-Length", str(len(output)))
                self.end_headers()
                self.wfile.write(output)
            except RuntimeError as error:
                self.send_error(503 if str(error) == "gpu_unavailable" else 500, "Generation unavailable")
            except Exception:
                self.send_error(500, "Generation failed")
    HTTPServer(("127.0.0.1", int(os.environ.get("MOMO_QWEN_PORT", "8768"))), Handler).serve_forever()

if __name__ == "__main__":
    serve()
