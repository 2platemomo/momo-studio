# Security and privacy

## Trust boundaries

The browser receives static application code and model files from a third-party host. The model registry fixes revisions, sizes and hashes. The inference worker verifies artifacts and limits model paths. Worker isolation protects responsiveness and is not a complete security sandbox. The app renders user text through DOM text nodes. Imported audio is decoded locally with size, duration and channel limits.

Cloudflare Pages headers restrict scripts, connections, framing and device access. WASM execution requires wasm-unsafe-eval. Check the deployed CSP with each supported browser. Static runtime code is vendored and must be reviewed when updated. npm audit covers the installed build dependencies and does not audit the vendored bundle.

## Privacy

Text, uploads and generated audio are kept in the browser. Model downloads reveal the client's network address to the model host. Saved takes are opt-in and can be deleted from Library. Downloads remain on disk until removed by the user. No cloning or remote upload is enabled.

## Before enabling cloning

Require explicit rights and consent, reference preview, duration and format checks, deletion and a documented abuse reporting process. A checkbox cannot establish identity. For any remote service, add authenticated ownership checks, bounded queues, rate limits, cost caps, isolated decoders and short retention. Never log raw voice or text. Prohibit unauthorized impersonation and sexualized minor-like voices.

## Incident response

Disable the affected model by removing its registry entry and redeploying a reviewed build. Roll back to the previous verified deployment. Preserve sanitized logs and investigate dependency and model hashes. Rotate any exposed credentials. Document affected users and remediation. This application has no configured remote credentials.