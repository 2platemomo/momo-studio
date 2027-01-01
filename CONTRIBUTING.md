# Contributing

Thank you for helping improve MOMO Studio.

## Before submitting a change

- Keep model weights, voice recordings, credentials, and generated personal data out of commits.
- Preserve model pinning, integrity checks, consent prompts, and third-party notices when changing voice runtimes.
- Clearly label synthetic fixtures. Do not present mocked output as real inference or benchmark data.
- Keep documentation aligned with the tested behavior and supported deployment architecture.

## Local checks

Install dependencies with npm ci, then run the checks relevant to your change:

~~~powershell
npm test
npm run lint
npm run typecheck
npm run build
python -m unittest discover -s tests -p test_qwen_contract.py
~~~

Browser tests require Chrome and use synthetic audio. Run the browser checks when changing user flows, device selection, or audio behavior.
