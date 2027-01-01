# Architecture

## Decisions

### Static shell

Vite builds a dependency-light JavaScript shell. Static delivery keeps the baseline usable without a paid service or an account. Native DOM controls and Web Audio provide the editing interface. The runtime is lazy-loaded in a dedicated worker.

### Model loading

The worker imports the Kokoro 1.2.1 browser distribution and uses WASM. The registry pins the Hugging Face repository revision and exact byte counts and hashes for the model, tokenizer and five voices. Downloads are checked before being returned to the library. Small JSON files use Git blob SHA-1 identifiers and large files use SHA-256. The worker rejects unregistered model paths and remote destinations. No persistent model cache is used by the application. Browser HTTP caching of static assets remains possible.

The upstream browser distribution bundles Transformers.js and phonemizer. Its bundled runtime references a local ONNX Runtime WASM module. The model bytes are downloaded only after explicit consent. The current implementation buffers each artifact for Web Crypto verification. This increases peak memory beyond the download size. Streaming hash verification and low-memory behavior need further measurement.

### Editing

An AudioBuffer retains the dry source. OfflineAudioContext renders deterministic processing, including EQ, saturation, compression, de-essing, telephone filtering, delay, reverb, reverse reverb, stereo doubling and stutter. Pitch changes are coupled to playback speed. PCM export supports 16 and 24 bits and optional resampling to 44.1 or 48 kHz. Resampling does not add source fidelity.

### Storage

Generated takes live in memory until explicitly saved to IndexedDB or exported. The local library stores WAV blobs. There is no server or telemetry. Deletion removes the stored entries. Browser backups and downloaded files remain under user control.

## Research

- [Kokoro JS](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md) documents browser WASM and preset voices. The selected [ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX) reports Apache-2.0. Revision and artifact hashes are in src/registry.js. This integration needs a real inference acceptance run.
- [Pocket TTS](https://github.com/kyutai-labs/pocket-tts) reports CPU streaming and reference cloning. Browser availability is advertised upstream. Its actual artifact, access requirements, quality and memory use remain to be evaluated for this app. No Pocket weights were downloaded.
- [Qwen3-TTS](https://github.com/QwenLM/Qwen3-TTS) documents separate Base, CustomVoice and VoiceDesign variants. A validated browser path has not been established here. Remote GPU integration needs an authorized provider and spend cap.
- [Experimental Kokoro cloning](https://huggingface.co/mrfakename/kokoro-cloning-v1-ONNX) has an Apache-2.0 model card. Encoder provenance, compatibility and cloning quality remain unverified.
- [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) constrain individual static assets. The model is hosted separately. Static runtime files are below 25 MiB.

## Capacity estimates

At 92,361,116 bytes per model and 522,240 bytes per voice, 100,000 cold sessions with one voice require approximately 9.29 TB of transfer, excluding runtime assets. These are arithmetic estimates. Hosting quotas and redistribution rights must be confirmed before launch. Remote GPU costs depend on measured seconds per request, concurrency and provider rates. No paid infrastructure is configured.