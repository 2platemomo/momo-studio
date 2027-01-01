# MOMO Studio

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/momo-studio-logo-red-white.png" />
    <img src="docs/brand/momo-studio-logo-minimal.png" alt="MOMO Studio" width="720" />
  </picture>
</p>

[![CI](https://github.com/2platemomo/momo-studio/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/2platemomo/momo-studio/actions/workflows/ci.yml) · [Live preview](https://momo-studio-2platemomo.pages.dev)

MOMO Studio is a browser-based producer-tag voice and audio workspace by 2platemomo. It combines consent-based voice generation with local audio editing and export.

> **Release status:** MOMO Studio v1.0.0 is unreleased and in pre-release validation. A hosted preview does not indicate that voice quality, mobile performance, or production inference has been validated.

## Capabilities

- Generate English producer tags with preset voices through the Kokoro browser adapter.
- Audition voice presets after explicit consent to load model data.
- Import audio and edit takes in the browser with trimming and offline effects.
- Compare takes and export processed or dry PCM WAV, or a ZIP of selected takes.
- Select a local folder for WebGPU model files in supported browsers. Model files are integrity-checked and reused from that folder.
- Optionally connect to an operator-managed Qwen gateway for voice design and cloning workflows. The gateway is disabled unless an operator configures it.

## Requirements

- Node.js 22 or newer and npm.
- A current browser. WebGPU and user-selected folder access depend on browser and device support.
- Voice generation requires the relevant model assets. The first use downloads model data only after consent. CPU/WASM uses a smaller model. WebGPU uses the pinned FP32 model.
- The optional Qwen workflows require a separately managed gateway and local model snapshots. See [Gateway setup](docs/GATEWAY.md).

## Development

~~~powershell
npm ci
npm run dev
~~~

Open http://127.0.0.1:5175.

## Verification

~~~powershell
npm test
npm run lint
npm run typecheck
npm run build
node tests/browser.mjs
node tests/device-browser.mjs
node tests/remote-browser.mjs
node tests/capture-overhaul.mjs
python -m unittest discover -s tests -p test_qwen_contract.py
npm audit
~~~

Browser tests use synthetic audio and require Chrome. They verify UI and API contracts, not voice quality or real model inference.

## Deployment

The static client can be deployed to Cloudflare Pages after npm run build. For a direct upload, use Wrangler with dist as the output directory:

~~~powershell
npx wrangler pages deploy dist --project-name momo-studio-2platemomo
~~~

The live Pages address is https://momo-studio-2platemomo.pages.dev. Cloudflare assigns a unique pages.dev alias when a requested project name is unavailable.

The static site does not include a production Qwen gateway. Do not configure an operator gateway without reviewing authentication, origin restrictions, privacy, abuse handling, and compute costs.

## Privacy and security

Audio editing and take storage run in the browser. Model loading requires user consent. Optional gateway requests send user-provided text and, for authorized cloning, reference audio to the operator-managed endpoint. Review [Gateway setup](docs/GATEWAY.md) before enabling it.

Never commit model weights, API tokens, recordings, or generated personal data. See the [Security policy](SECURITY.md).

## Licensing

First-party project code is licensed under the [MIT License](LICENSE). Third-party code, runtime assets, models, and voices may have separate terms. See [Third-party notices](THIRD_PARTY_NOTICES.md) and each upstream model's license before use or redistribution.
