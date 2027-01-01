# Third-party notices

The root MIT License applies to first-party MOMO Studio code. It does not replace the licenses or terms for third-party software, models, voices, or other assets.

## Runtime and model components

- **Kokoro JS 1.2.1** — Apache-2.0. The license text is included at public/vendor/KOKORO-LICENSE.txt. Upstream: https://github.com/hexgrad/kokoro
- **Kokoro model** — the upstream model card declares Apache-2.0. Model weights are fetched from onnx-community/Kokoro-82M-v1.0-ONNX after user consent. Review the upstream terms for the exact model revision and any associated assets: https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX
- **Transformers.js** — Apache-2.0. Upstream: https://github.com/huggingface/transformers.js
- **phonemizer.js** — Apache-2.0. Upstream: https://github.com/xenova/phonemizer.js
- **eSpeak NG** — GPL-3.0-or-later. The license text is included at public/vendor/ESPEAK-COPYING.txt. Upstream source: https://github.com/espeak-ng/espeak-ng. Review corresponding-source and redistribution obligations for the exact distributed runtime before making a release.
- **ONNX Runtime Web 1.22.0-dev.20250409-89f8206ba4** — MIT. The license text is included at public/vendor/ONNXRUNTIME-LICENSE.txt. Upstream: https://github.com/microsoft/onnxruntime

## Development dependencies

Vite and its transitive dependencies are pinned in package-lock.json. Their upstream license terms remain applicable.

## Release review

A complete dependency and bundled-runtime license review, including corresponding-source obligations, remains a release gate. Preserve upstream license notices when replacing vendored runtimes or model assets.
