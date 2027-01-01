# Quality and acceptance status

## Product verification

The interface contains three preset voices. Kokoro IDs are drawn from its female af_ and bf_ groups documented by the [upstream voice list](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md). Qwen CustomVoice exposes Vivian, Serena, Ono_Anna and Sohee, identified as female in the [Qwen CustomVoice model card](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice). Requests reject its built-in male speakers. No voice inference was run in this environment, so identity, adult-sounding delivery, naturalness, accents and emotional quality remain unverified. A clone request requires an explicit user assertion that the authorized reference is an adult woman's voice. This is an authorization check, not automatic age or gender detection.

![Current desktop UI](overhaul-1440.png)

![A take with its visible Play control](preview-control.png)

The preview screenshot uses a locally imported synthetic test waveform. The Play take button is adjacent to the waveform.

The current screenshots are generated at widths 320, 390, 768, 1440 and 1920. Browser checks use Windows headless Chrome and synthetic audio. The former 3D character illustration and its Three.js animation scene have been removed. The visual treatment uses CSS gradients and glass-like forms.

## Inference

The Kokoro browser adapter is pinned and verifies artifacts against SHA-256 or Git blob identifiers. First use asks for consent before a model transfer. WASM is the default. WebGPU FP32 remains experimental. Chromium browsers with the File System Access API can save verified downloads to an explicitly selected folder. The GPU picker is required before download and currently scoped to a browser session. If the current browser cannot access a chosen folder, generation stays blocked on GPU and CPU/WASM remains available. Artifact size and cryptographic integrity are checked before file writes and before reading stored copies. There has been no actual local model inference, physical Apple GPU test, listening comparison, or native-speaker review.

The optional Qwen gateway uses pinned snapshot identities, exact local-file SHA-256 checks, offline-only loading, authentication, bounded request size and configurable free-VRAM selection. CUDA chooses the adapter with greatest free memory. Supported hardware uses BF16, otherwise FP16. Apple MPS is opt-in. Model files and physical GPU inference were not verified here.

## Performance

No speech-generation latency claims are accepted without real cold and warm inference. Browser timings use synthetic PCM and do not characterize speech generation. WAV and bounded ZIP exports are tested with synthetic audio.

## Security and remaining gates

The gateway binds to loopback by default, authenticates requests, limits payloads and job count, validates bounded mono PCM16 WAV, confines local model directories and loads offline. Production still needs a separated GPU host, enforced process deadlines, final-origin CSP/CORS review, monitoring and independent security review of vendor code.

Native listening, real inference, authorized voice recordings, real GPU tests, final deployment, live-origin security review, vendored dependency audit, physical Safari/Firefox/mobile, and external accessibility testing have not been performed. This workspace is not release ready.
