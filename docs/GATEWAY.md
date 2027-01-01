# Expressive compute setup

The optional Qwen provider runs on an operator-controlled GPU host. It is disabled by default. No GPU, credentials, paid provider or model files were provisioned here.

## GPU host

Use a separately audited Python/CUDA environment. The upstream package is qwen-tts 0.1.1 and declares transformers 4.57.3 and accelerate 1.12.0. Resolve and lock the complete platform-specific dependency set on the authorized host. No Python model dependencies are installed by the web build.

Provide trusted, materialized local snapshots of the pinned models listed in QUALITY.md. Verify their hashes against the trusted upstream revision before creating an inventory. The manifest builder records local hashes and cannot authenticate a snapshot's origin.

Run from the project root on the GPU host

    python -m server.qwen.make_manifest --actor <local-directory> --design <local-directory> --clone <local-directory> --output <outside-model-directory>/manifest.json

Set MOMO_QWEN_MANIFEST to that file and MOMO_QWEN_TOKEN to a strong secret of at least 32 characters. Run

    python -m server.qwen.provider

The provider binds to loopback port 8768 by default. MOMO_QWEN_PORT overrides it. It loads one model at a time and uses offline mode. It requires local tokenizer files and CUDA. A trusted HTTPS reverse proxy on the GPU host must forward the fixed /generate endpoint. Restrict access to the gateway and enforce process, memory and billing limits. GPU inference cancellation may continue after the client disconnects. An external process supervisor with hard timeouts is required before production.

## Local gateway

On the gateway machine, set MOMO_PROVIDER_URL to the authorized HTTPS /generate endpoint, MOMO_PROVIDER_TOKEN to the provider token, MOMO_PRINCIPALS to a JSON array of distinct id/token pairs, MOMO_ALLOWED_ORIGIN to http://127.0.0.1:5175, MOMO_MODES to the enabled comma-separated modes, and MOMO_MAX_JOBS to a positive job cap. Keep secrets in a process-scoped secret manager. Run node server/start.js. The gateway binds to loopback port 8767. MOMO_PORT and the Vite process's MOMO_GATEWAY_PORT can select a different port.

In the local Studio, open Settings and enter a principal token. The browser holds it in memory. A capability response enables the configured modes. Each generation asks before sending text or reference data. Public static builds do not expose the local gateway connection.

## Contract and limits

POST /jobs requires bearer auth, mode, text, direction, language, consent and a speaker for actor mode. Clone requires an authorized mono PCM16 WAV of 1–15 seconds and its transcript. Clone does not support direction. GET /capabilities reports configured modes. GET /jobs/{id} and GET /jobs/{id}/audio require ownership. DELETE /jobs/{id} cancels or deletes. Jobs expire in memory after five minutes.

The gateway limits concurrency, request rate, duration and job count. The job counter resets on restart. A provider-side monetary cap and durable accounting are required for paid compute. The gateway cannot guarantee a financial cap or terminate a GPU kernel. Review retention and abuse handling before enabling any upload.

Phrase direction splits at most four text segments into separate jobs with optional pauses. This is full generation per phrase, with short PCM fades at joins. Identity and prosody across joins require listening review. Design mode generates a new voice and does not promise identity consistency.

## Verification

The browser mock test exercises actor, design, clone, reference consent and phrase splitting with synthetic tone output. Python tests validate manifests and requests without importing Qwen. Real GPU inference and provider-side security testing remain pending.
## Hardware selection

CUDA selection uses the visible GPU with most free memory. Set MOMO_QWEN_MIN_FREE_GIB to adjust the default 4.5 GiB threshold. Supported newer CUDA devices use BF16, with FP16 for older devices including GTX 1660. Apple MPS is experimental and requires MOMO_QWEN_ALLOW_MPS=1 plus a sufficient reported memory budget. Actual model requirements can exceed the heuristic. GPU exhaustion returns an unavailable error. Physical CUDA and MPS inference remain unverified.
