# MOMO Studio V1 execution record

**Status:** PARTIAL / BLOCKED pending real-inference, licensing, voice-quality and release gates.  
**Scope:** Pre-launch V1 work in the existing repository. The current public deployment is a static preview.

## Baseline

- Repository: **2platemomo/momo-studio**, branch **main**, clean at start of this audit, commit **7ac1f63**.
- Public preview: https://momo-tagstudio.pages.dev. The deployed browser app loads successfully. The Pages site has no production inference gateway.
- Local verification: 14/14 Node tests passed. ESLint, TypeScript check, runtime-integrity build and npm audit passed. npm audit reported 0 vulnerabilities.
- Browser tests use synthetic audio. No speech model inference, native listening test, or physical Apple/mobile test has been completed.
- Benchmark harness baseline: 550 planned cases across 10 languages and 11 directions. It only prints a plan unless an authorized gateway and token are provided. No latency or quality result was measured.
- Build baseline: Vite output 52.10 kB JavaScript (17.61 kB gzip), 15.71 kB CSS (4.37 kB gzip), and 0.63 kB HTML (0.39 kB gzip). Inference runtime/model assets load separately.
- The device visible in this execution environment is NVIDIA GeForce GTX 1650 with 4096 MiB and driver 621.24. The owner has previously reported a GTX 1660. These are different hardware observations and will not be conflated.
- Current local voice catalog has three Kokoro presets. No preview audio is bundled. Their actual quality and adult-sounding presentation are unverified.

## Initial audit findings

1. MOMO Flash uses a pinned Kokoro JS 1.2.1 browser bundle, WASM Q8 by default and FP32 WebGPU when eligible. Model bytes are fetched only after consent and checked against pinned sizes and hashes. The 92,361,116-byte Q8 model and 325,532,232-byte FP32 model are not included in the repository.
2. App-level model persistence is implemented for a user-selected WebGPU folder. The worker disables Cache Storage and the WASM/Q8 path has no durable model cache. Large downloads are buffered for hashing, so peak memory exceeds the model file size.
3. Voice Design and Clone are disabled on the public production build. The optional Qwen gateway connection is development-only in the browser. A local Python provider exists but no model snapshot, public endpoint, or deployed GPU host is configured.
4. The current UI uses a light palette and abstract CSS art. The editor supports local import, playback, WAV export at 16/24-bit and 44.1/48 kHz resampling, and ZIP export. It does not provide beat analysis/audition, independent formant control, pitch correction, MP3/FLAC export, or a timeline.
5. Automated audio tests use synthetic fixtures. They verify file structure and DSP contracts but do not establish voice quality or real inference.
6. THIRD_PARTY_NOTICES.md identifies Apache, MIT and GPL components. Full bundled-runtime, corresponding-source and voice/model distribution review remains open.

## Verified upstream and hosting constraints

- Kokoro JS documents browser execution through WASM and WebGPU. The selected Kokoro ONNX model card declares Apache-2.0. This does not replace provenance/listening review for each voice pack or verify generated voice quality. Sources: [Kokoro JS](https://github.com/hexgrad/kokoro/blob/main/kokoro.js/README.md), [Kokoro ONNX model](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX).
- Qwen3-TTS repository code and the 1.7B Base model card declare Apache-2.0. The inspected Base repository is about 4.54 GB. The supplied provider pins local snapshots but has not been run against real weights here. Sources: [Qwen3-TTS repository](https://github.com/QwenLM/Qwen3-TTS), [Qwen3-TTS 1.7B Base](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base).
- ResembleAI Chatterbox Turbo model card declares MIT, describes a 350M model and native paralinguistic tags, and includes a watermarker. Its current snapshot is about 4.04 GB and Turbo inference uses a reference audio prompt. No browser/device integration or inference was tested. Source: [Chatterbox Turbo model card](https://huggingface.co/ResembleAI/chatterbox-turbo).
- Hugging Face ZeroGPU currently documents 5 minutes/day for a free authenticated account and 2 minutes/day for unauthenticated users. This is not a sustainable public inference guarantee. Over-quota use can consume paid credits, so the project will not silently rely on it. Source: [ZeroGPU quotas and limits](https://huggingface.co/docs/hub/main/en/spaces-zerogpu).
- Browser folder selection uses showDirectoryPicker, which has limited browser availability and requires a secure context. Device-memory signals are coarse and cannot substitute for physical-device tests. Sources: [MDN directory picker](https://developer.mozilla.org/en-US/docs/Web/API/Window/showDirectoryPicker), [MDN deviceMemory](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/deviceMemory).

## Decisions

- Preserve the current static Cloudflare Pages deployment, Git remote, tested Quick Tag path, data-consent flow and audio editing behavior.
- Keep V1 naming. Do not publish model weights or add paid APIs, hidden uploads, fabricated preview audio, or unverified voice counts.
- Treat public Voice Design, Clone and Expression as blocked until a real, authorized and sustainable execution path is verified. Keep the production UI truthful about unavailable services.
- Measure model performance only after an authorized real inference route exists. Do not convert synthetic browser timings into speech latency claims.
- Maintain the root MIT license for first-party code and keep third-party/brand assets under clearly documented separate terms.

## Bounded implementation checklist

- [x] Audit repository, routes, engines, storage, export, tests, deployment and initial CI state.
- [x] Record baseline test/build results, hardware and unmeasured inference status.
- [x] Verify first-choice model cards, licenses, artifact size constraints and free hosted-compute quotas.
- [x] Apply a bounded public V1 studio polish while preserving local Quick Tag and editing. The supplied red-and-white logo is shipped in the app, the producer-facing heading and delivery panel copy are clearer, and Night is the default on non-Apple devices while Apple follows System.
- [ ] Add real inference and audio/export acceptance tests only where actual model/runtime assets are available and authorized.
- [ ] Evaluate supported device-local execution and an actually sustainable free path for advanced engines.
- [ ] Complete listening, accessibility, security and license reviews.
- [ ] Run final production smoke tests and update this evidence record with commit and deployment IDs.

## Implementation and verification in this pass

- Added the supplied red-and-white MOMO Studio wordmark to the application and refreshed the tracked preview screenshot. The original asset remains in docs/brand and is documented separately from the MIT code license.
- Applied a dark producer workspace palette and kept Apple devices on their System appearance by default. Renamed the former Voice controls panel to Voice & delivery and removed its abstract placeholder art.
- Clarified that Voice Design and Voice Clone are not configured in the public preview. No model or inference path was added by these UI changes.
- Updated desktop, simulated Apple/device and mock-gateway browser assertions for the intentional V1 copy and branding changes.
- Production build after UI changes: 52.09 kB JavaScript (17.63 kB gzip), 18.10 kB CSS (4.77 kB gzip), 0.63 kB HTML (0.39 kB gzip). Three pinned runtime assets verified.
- Desktop browser smoke test passed consent, navigation, import, waveform, effects, library and mobile-width checks. Simulated Apple appearance, GPU, consent and folder controls passed. The mock gateway contract passed for actor, design and consented clone. These checks do not include model inference or hardware listening.
## Commands and baseline outcomes

- npm.cmd test — PASS, 14 tests.
- npm.cmd run lint — PASS.
- npm.cmd run typecheck — PASS.
- npm.cmd run build — PASS; three pinned runtime assets verified.
- node.exe tests/benchmark.mjs — PLAN ONLY, 550 cases. No gateway request was made.
- npm.cmd audit — PASS, 0 vulnerabilities (last reported from the current lockfile).
- GitHub Actions for main — PASS on the pre-audit app/docs commit. CI and browser mocks do not substitute for inference acceptance.

## Publication record

- GitHub main includes the tested V1 branding commit 08418e1. CI completed successfully for that commit: https://github.com/2platemomo/momo-studio/actions/runs/53261359652.
- Cloudflare Pages deployment 7de344b8 is live at https://momo-tagstudio.pages.dev. The deployment-specific URL is https://7de344b8.momo-tagstudio.pages.dev.
- Both URLs returned HTTP 200 after deployment and served the V1 JavaScript bundle containing the supplied logo path and MOMO Studio V1 heading.
- This publication remains a static preview. The release status is PARTIAL / BLOCKED until the pending inference, voice-quality, licensing and feature gates are satisfied.
## Pending evidence and release blockers

- No authorized real-model inference or native listening evidence for Kokoro, Qwen, or Chatterbox.
- No 30-voice auditioned catalog, genuine voice previews, or voice-asset provenance/usage clearance.
- No sustainable free public inference service for Clone/Design/Expression. ZeroGPU free quotas are too limited to guarantee public access.
- No deployed production gateway, provider retention evidence, real deletion test, provider deadline enforcement, or hosted abuse/cost controls.
- BeatSense/key analysis, timeline placement, actual beat audition, formant shift, pitch correction and MP3/FLAC output are not implemented.
- No representative mobile device or Apple GPU performance, physical 1660 measurements, human voice-quality review, or external accessibility/security audit.
- Complete third-party redistribution and corresponding-source review remains open.

A Cloudflare static deployment may be a public preview while these gates remain open. It is not a completed MOMO Studio V1 release.
