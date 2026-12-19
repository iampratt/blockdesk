# Clean-Room Behavior Specs (`re/specs/`)

This directory holds clean-room behavior specifications produced from REA analysis and permitted public documentation.

Rules:
- Every tool analyzed with REA must first have a cleared row in `docs/RE_LOG.md`.
- Raw REA evidence bundles belong in `re/evidence/<tool>/` (gitignored, never committed).
- Specs here describe **features, data flow, algorithms in plain words, UI layout, and API shapes** only.
- **No** pasted decompiled code, **no** pasted minified code, **no** copied brand/text/assets.
- Implementation agents read only this directory and public docs.
