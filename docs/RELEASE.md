# Release status

MOMO Studio v1.0.0 remains unreleased. The current application is a pre-release build; a public source repository or static preview does not establish production readiness.

## Verification completed

- 14 Node tests covering audio utilities, voice registry, device selection, gateway contracts, model storage, path traversal, and ZIP export.
- ESLint and TypeScript checks.
- Production Vite build with pinned runtime asset integrity verification.
- Browser checks for consent, navigation, import, waveform, effects, library, and responsive layout.
- Simulated Apple GPU, appearance, consent, and model-folder picker checks.
- Mock gateway browser contract checks. Output is synthetic.
- Five viewport captures with no model loaded.
- Five Python gateway contract tests.

## Open release gates

1. Real voice inference and listening validation for pronunciation, identity, and perceived quality.
2. Cold and warm performance measurements on the GTX 1660, supported Apple hardware, and representative phones.
3. Production GPU gateway operation, abuse controls, privacy review, and security testing.
4. Independent accessibility and security review.
5. Complete third-party runtime and license review, including corresponding-source obligations.
6. Production monitoring and incident-response procedures for any hosted inference service.

The Cloudflare Pages static client does not include a production Qwen gateway. Mock tests and synthetic fixtures do not satisfy voice-quality or production-inference gates.
