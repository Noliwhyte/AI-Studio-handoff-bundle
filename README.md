# CRT Trading Intelligence — Google AI Studio handoff

This repository is the handoff package for building the web/cloud application in Google AI Studio while preserving the existing local Python CRT/MT5 analysis engine.

Start with:
1. `START_HERE.md`
2. `AI_STUDIO_MASTER_PROMPT.md`
3. `docs/PROJECT_STATUS.md`

The Python project is in `python-agent/`. Its tests are run from that folder with `python -m pytest -q`.

**Architecture:** React + Node.js cloud application; separate Python FastAPI/MT5 agent on Windows; authenticated outbound agent-to-cloud bridge. The platform is signal-only. No broker order execution is permitted.
