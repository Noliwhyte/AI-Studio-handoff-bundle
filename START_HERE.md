# Start here — Google AI Studio handoff

This bundle contains the master build prompt and the existing Python project. It is prepared for a **hybrid architecture**: Google AI Studio builds the React web application and Node.js cloud backend; the Python/MetaTrader 5 engine remains a separate service on the Windows PC.

## What's included

- `AI_STUDIO_MASTER_PROMPT.md` — full specification to paste into Google AI Studio Build mode.
- `python-agent/` — the existing Python project through Milestone 8, including the original corrected CRT source and its offline tests.
- `docs/PROJECT_STATUS.md` — what exists, what passed locally, and what is still pending.
- `.gitignore` — excludes secrets, Python cache files, logs and local runtime databases.

The local SQLite database was intentionally excluded. The code creates its database at runtime.

## Recommended import workflow

1. Extract this ZIP on your computer.
2. Create a **private GitHub repository** for this project.
3. Upload the contents of the extracted `CRT_AI_STUDIO_HANDOFF` folder to the repository root. Do not upload real `.env` files, API keys, broker passwords or runtime databases.
4. Open [Google AI Studio](https://aistudio.google.com/) and select **Build** for a web application.
5. In the prompt input's **Add files (+)** menu, select **Import from GitHub** and import the private repository. Google documents GitHub import for existing code in Build mode.
6. Open `AI_STUDIO_MASTER_PROMPT.md`, copy the complete prompt and submit it to the Build agent.
7. Ask the agent to inventory the repository before changing files, preserve `python-agent/crt_mt5_bot_corrected.py` exactly, and start with the frontend/cloud dashboard shell.
8. Connect Firebase only when the agent prompts you and you are ready to configure the Google Cloud project. Keep secrets in the platform's server-side Secrets panel.
9. Keep the Python agent on your Windows PC. Do not expect the hosted web app to access the local MT5 terminal directly.

## Python project checks

Open a terminal in `python-agent/`:

```powershell
python -m pip install -r requirements-agent.txt
python -m pytest -q
```

The MetaTrader5 Python package is optional for offline tests. On the Windows PC with the official MT5 desktop terminal installed, add it separately with `python -m pip install -r requirements-mt5-windows.txt`. The tests should run offline without a logged-in MT5 terminal because broker access is mocked or not required in the unit suite.

To run the existing local API for development:

```powershell
$env:TRADING_API_KEY = "replace-with-a-long-random-secret"
$env:TRADING_SIGNAL_DB = "data/signals.sqlite3"
python -m uvicorn api.app:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/docs` locally. Keep it bound to `127.0.0.1` during initial testing. Do not expose the local API publicly without a separately reviewed secure bridge.

## Important integration boundary

Google AI Studio Build's documented web-app stack is a React client plus a Node.js server-side runtime. The MT5/Python agent is a different process on the Windows PC. The intended data flow is:

`Exness MT5 desktop → local Python agent → authenticated outbound cloud bridge → Node.js cloud backend/Firestore → React dashboard`

The cloud service must not try to call the user's `localhost`, read the local SQLite file or obtain the Exness password.

## Release gates

Do not treat the dashboard preview as a completed trading system. Before demo operation, independently verify: original CRT parity, local MT5 connection, demo-account identity, symbol mappings and broker metadata, closed-candle retrieval, risk-sizing against account currency, spread/commission assumptions, bridge authentication, persistence/recovery and end-to-end signal updates. Keep automated order execution absent.
