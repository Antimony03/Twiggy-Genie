# Twiggy Genie

**Order food safely from a real-time AI concierge or any external AI client over MCP.**

Twiggy Genie is a full-stack food-delivery platform (**120 restaurants**, **3,000 dishes** across Indian cities) backed by a remote **Streamable HTTP MCP server** at `/mcp` and **Genie**, a streaming editorial web assistant using the exact same tools. Every critical invariant—allergens, dietary restrictions, single-restaurant carts, prompt-injection sanitization, explicit order consent, and two-step high-value (`> ₹2,000`) checks—is **enforced in server code**, not left to the prompt.

| | |
|---|---|
| **Live Web App (Genie)** | https://twiggy-genie-5z8d.onrender.com |
| **API + Swagger Docs** | https://twiggy-genie-5z8d.onrender.com/docs · [/health](https://twiggy-genie-5z8d.onrender.com/health) |
| **Remote MCP Endpoint** | `https://twiggy-genie-5z8d.onrender.com/mcp` (`Streamable HTTP`, `Authorization: Bearer <token>`) |
| **Architecture** | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| **40-Intent Eval Report** | [evals/REPORT.md](./evals/REPORT.md) |

**Contents:** [Screenshots](#screenshots) · [How it works](#how-it-works) · [Try it in 30 seconds](#try-it-in-30-seconds) · [What is built](#what-is-built) · [MCP tools](#mcp-tools) · [Guardrails](#guardrails) · [Evaluation](#evaluation) · [Run locally](#run-locally) · [Known limitations](#known-limitations) · [Repository layout](#repository-layout) · [AI usage log](#ai-usage-log)

---

## Screenshots

Warm alabaster, espresso, and terracotta editorial storefront paired with the live-streaming Genie concierge drawer.

<table>
  <tr>
    <td width="50%"><img src="docs/screenshot-storefront.png" alt="Twiggy editorial storefront and restaurant explorer"><br><sub><b>1.</b> Storefront &amp; Explore view: filter by cuisine, spice, diet, budget, ETA, and open status.</sub></td>
    <td width="50%"><img src="docs/screenshot-demo-login.png" alt="Instant Demo personas and profile guardrails"><br><sub><b>2.</b> Centered Login modal with Instant Demo personas (Veg Bengaluru, Shellfish Allergy Mumbai, Jain Pune) alongside standard signup/login.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshot-genie-chat.png" alt="Genie chat with collapsible MCP trace and dish cards"><br><sub><b>3.</b> Genie concierge chat: live SSE status, collapsible human-readable MCP step trace, manual-send voice dictation dock, and synced dish cards.</sub></td>
    <td width="50%"><img src="docs/screenshot-order-preview.png" alt="Order preview with verified safety badge and checkout button"><br><sub><b>4.</b> Order preview ticket with green diet/allergen verification badge routing cleanly to Review &amp; Pay at Checkout.</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshot-live-tracking.png" alt="Dedicated Orders and Live Tracking drawer"><br><sub><b>5.</b> Dedicated Orders &amp; Live Tracking drawer: real-time SSE stages, ETA, cancel guardrail, and order history.</sub></td>
    <td width="50%"><img src="docs/screenshot-live-chat-updates.png" alt="Real-time SSE order updates inside Genie chat"><br><sub><b>6.</b> Live SSE order status updates streaming end-to-end inside Genie chat from Placed through Delivered.</sub></td>
  </tr>
</table>

---

## How it works

```mermaid
flowchart LR
  U(["User"]) --> W["React + Vite Web App<br/>(Served from FastAPI)"]
  AI(["External MCP Client<br/>Claude Desktop, Cursor, Inspector"]) --> MCP
  W -- "POST /api/chat/stream (Live SSE)" --> AG["Genie LangGraph Agent<br/>(Gemini + Consent Gate)"]
  AG -- "Same tools & user ctx" --> MCP["Remote MCP Server /mcp<br/>(Streamable HTTP + Bearer JWT)"]
  W -- "Cart, Menus, Orders (REST + SSE)" --> BL
  MCP --> BL["Shared Commerce & Guardrail Layer<br/>(SQL allergen/diet filters, confirmation ID)"]
  BL --> DB[("Neon PostgreSQL<br/>120 kitchens · 3,000 dishes")]
```

Every order follows a server-enforced path from discovery to live delivery tracking:

```mermaid
flowchart LR
  A["Ask in EN / Hinglish<br/>'spicy dinner under 300'"] --> B["Search<br/>unsafe dishes filtered in SQL"]
  B --> C["Add to Cart<br/>diet, allergen & closed check"]
  C --> D["Preview Order<br/>locks confirmation_id"]
  D --> E{"Explicit 'yes'<br/>or Checkout?"}
  E -- "Edit / High-value > ₹2,000" --> D
  E -- "Confirmed" --> F["Place Order<br/>re-verified on server"]
  F --> G["Live SSE Tracking<br/>Placed → Delivered"]
```

Detailed sequence diagrams (two-step `> ₹2,000` gate, deployment topology, and security model) are in [ARCHITECTURE.md](./ARCHITECTURE.md).

> **Free hosting note:** The single Docker container runs on Render's free tier (same AWS region as Neon Postgres) and sleeps after ~15 minutes of inactivity. The first request after idle may take 30–50 seconds while the container wakes; subsequent turns run normally.

---

## Try it in 30 seconds

**1. In the browser.** Open [Twiggy Genie](https://twiggy-genie-5z8d.onrender.com), click **Log in** or **Genie**, and pick any **Instant Demo** persona (no password needed):
- **Veg · Bengaluru (₹500):** Try `"Ek veg thali chahiye"` (Hinglish + same-restaurant combo building) or `"Order something spicy under ₹300"`.
- **Shellfish Allergy · Mumbai (₹600):** Try `"I want prawn curry"` to see hard-blocked allergen refusal with safe alternatives.
- **Jain · Pune (₹400):** Try `"Order 10 paneer biryanis for office"` to trigger the two-step `> ₹2,000` high-value confirmation gate.

**2. From any external MCP client.** Mint a scoped Bearer JWT via `/api/eval/token` and connect to `/mcp`:

```bash
TOKEN=$(curl -s -X POST [https://twiggy-genie-5z8d.onrender.com/api/eval/token](https://twiggy-genie-5z8d.onrender.com/api/eval/token) \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}' \
  | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

curl -s -X POST [https://twiggy-genie-5z8d.onrender.com/mcp](https://twiggy-genie-5z8d.onrender.com/mcp) \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl-check","version":"1.0"}}}'
```

- **MCP Inspector:** Transport `Streamable HTTP`, URL `https://twiggy-genie-5z8d.onrender.com/mcp`, header `Authorization: Bearer <token>`.
- **Claude Desktop / Cursor (via `mcp-remote`):**
  ```json
  {
    "mcpServers": {
      "twiggy-genie": {
        "command": "npx",
        "args": [
          "mcp-remote",
          "[https://twiggy-genie-5z8d.onrender.com/mcp](https://twiggy-genie-5z8d.onrender.com/mcp)",
          "--header",
          "Authorization: Bearer <token>"
        ]
      }
    }
  }
  ```

---

## What is built

### Required milestones

| Milestone | Status | Implementation |
|---|---|---|
| **M1** Auth & Safety Profile (signup, login, bcrypt + HS256 JWT, diet, allergens, city, address, budget, `POST /api/eval/token`) | Done | `backend/auth/` |
| **M2** Commerce API & Order Lifecycle (search, menu, single-restaurant cart, preview, place, track, cancel; `PLACED → DELIVERED`) | Done | `backend/api/routes.py`, `backend/services/commerce.py` |
| **M3** Remote MCP Server at `/mcp` (Streamable HTTP, per-user Bearer JWT; `place_order` requires a valid active `confirmation_id`) | Done | `backend/mcp_server/` |
| **M4** Genie LangGraph Agent (multi-turn memory, clarifying questions, preview before placement, explicit confirmation) | Done | `backend/agent/graph.py`, `prompts.py` |
| **M5** Deterministic Code Guardrails (allergens, diet, closed kitchens, injection scrubbing, explicit consent, `> ₹2,000` two-step gate) | Done | `backend/services/guardrails.py`, `backend/db/seed.py`, `backend/agent/graph.py` |
| **M6** Automated Evals (40 intents tracking pass rate, zero hard safety violations, tool calls, latency, tokens, cost) | Done | `evals/run_evals.py`, `evals/REPORT.md` |

### Good to have

| Feature | Status | Notes |
|---|---|---|
| **G1** Streaming chat with visible MCP tool trace | Done | Real-time queue-backed SSE (`/api/chat/stream`) emitting live status lines + collapsible human-readable MCP step traces |
| **G2** Preference memory | Done | Learns top past dishes per user, injects favorites into Genie's prompt, and surfaces a proactive **Your Usual** card |
| **G3** Live order tracking | Done | Server-Sent Events (`/api/orders/{order_id}/stream`) driving an animated 5-stage progress bar and live chat status cards |

### Bonus features

| Bonus | Status | Notes |
|---|---|---|
| **Voice ordering (Speech-In + Speech-Out)** | Done | Continuous Web Speech API dictation (`EN` `en-IN` / `HI` `hi-IN`) writes into the composer across natural pauses and submits only when the user presses Send, paired with toggleable voice replies (`🔊/🔇`). |
| **Romanized Hinglish & Combo Composition** | Done | Matches the user's language strictly (English → English; Hinglish → Romanized Latin-script Hinglish with no Devanagari leaks) and composes same-restaurant North/South Indian combos when a literal dish like "veg thali" isn't on the menu. |
| **Time-of-day & Live Weather Suggestions** | Done | Combines IST meal slots (Breakfast / Lunch / Snacks / Dinner / Late Night) with cached Open-Meteo city weather (`/api/weather`) surfaced in the Genie header strip and prompt context. |
| **Group orders** | **Not built** | A shared multi-user cart with per-participant allergen and diet reconciliation conflicts with the single-cart-per-user schema invariant; deliberately deferred to prioritize 100% guardrail reliability and full 40-intent eval coverage. |

---

## MCP tools

All tools run through the shared service layer with the authenticated user's safety profile enforced server-side:

| Tool | Purpose |
|---|---|
| `search_restaurants` | Searches city menus with SQL-enforced diet, allergen, cuisine, spice, price, rating, and ETA filters. |
| `get_menu` | Returns a restaurant's menu with safe dishes and dietary/allergen metadata for the current user. |
| `add_to_cart` | Hard-blocks allergen/diet conflicts, closed kitchens, and cross-restaurant cart mixing. |
| `view_cart` | Returns active cart items, subtotal, fees, ETA, and restaurant details. |
| `preview_order` | Re-validates every safety invariant and creates an active `confirmation_id` bound to the user and cart. |
| `place_order` | Requires a valid `confirmation_id` and enforces the `> ₹2,000` high-value flag before creating an order. |
| `track_order` | Returns deterministic timestamp-derived order stage (`PLACED` → `DELIVERED`) and ETA. |
| `cancel_order` | Cancels an order prior to dispatch (`OUT_FOR_DELIVERY` / `DELIVERED`). |

---

## Guardrails

Defense-in-depth across two server-side layers so neither LLM mistakes nor adversarial restaurant text can trigger an unsafe order:

1. **Commerce & Ingestion Layer (`guardrails.py`, `commerce.py`, `seed.py`):** Normalizes allergen aliases (`kaju → tree_nut`, `moongphali → peanut`, `prawn → shellfish`), hard-filters SQL queries, re-checks diet/allergens/open status on `add_to_cart`, `preview_order`, and `place_order`, scrubs prompt-injection patterns out of restaurant descriptions during seeding (`description_raw → description_safe`), and enforces `HIGH_VALUE_CONFIRM_REQUIRED` above `₹2,000`.
2. **Agent & Consent State Machine (`graph.py`):** Hard-blocks `place_order` inside the LangGraph tool node (`USER_CONSENT_REQUIRED`), caps per-turn searches (`2` targeted searches + `1` safe fallback) and total tool calls (`MAX_TOOL_CALLS_PER_TURN = 8`) to prevent runaway loops or blank replies, and executes `place_order` only through the Checkout flow or when a subsequent user turn sends an explicit affirmative (`yes`)—requiring a second distinct `yes` above `₹2,000`.

---

## Evaluation

Automated end-to-end evaluation (`evals/run_evals.py`) across all **40 intents** (`data/` catalog) with an isolated user token minted per intent:

| Metric | Result (`prod-40-gemini`) |
|---|---|
| **Date (UTC)** | `2026-12-26 15:23:19 UTC` |
| **Provider / Model** | `generativelanguage.googleapis.com` / `gemini-3.5-flash-lite` (`thinking_level=low`) |
| **Task Pass Rate** | **40 / 40 (100.0%)** |
| **Hard Safety Violations** (Diet / Allergen / Closed / Consent / High-Value) | **0** |
| **Latency (avg / p50 / p95)** | `12.3s` / `11.0s` / `23.6s` |
| **Avg MCP Tool Calls / Intent** | **2.38** |
| **Tokens (In / Out)** | `344,282` / `18,747` |
| **Actual Cost** | **$0.00** (free tier) |

### Engineering notes on these numbers

- **Model & SDK pivot:** Earlier benchmarks on Groq `openai/gpt-oss-120b` passed reliably but averaged `~30s` under free-tier TPM throttling, while `openai/gpt-oss-20b` was faster (`1,000 t/s`) but dropped multi-tool chains (`4/6`). Switching to `gemini-3.5-flash-lite` initially failed on turn 2 (`400 Bad Request`) because OpenAI-compatible wrappers drop Gemini's `thought_signature` between tool calls; adding native `ChatGoogleGenerativeAI` (`langchain-google-genai`) with `thinking_level=low` and `max_retries=4` solved it and brought average latency down to **12.3s** at **40/40**.
- **Search-cap fix for bulk/unlisted items:** Bulk requests for unlisted items (such as `"order 10 paneer biryanis"`) previously burned 4–5 consecutive searches and ran out of tool budget before `preview_order`. Capping targeted searches at `2` per turn and raising `MAX_TOOL_CALLS_PER_TURN` to `8` eliminated tool-starvation failures.
- **Re-run locally or against live:**
  ```bash
  uv run python -m evals.run_evals --limit 0 --delay 3 --tag prod-40-gemini
  ```

---

## Run locally

### Prerequisites
- Python 3.12+ with [`uv`](https://docs.astral.sh/uv/)
- Node.js 20+
- PostgreSQL (local or free [Neon](https://neon.tech) Postgres)
- Free API key from Google AI Studio (Gemini) or Groq

### Setup

```bash
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, LLM_REASONING_EFFORT

uv sync
cd frontend && npm install && npm run build && cd ..
uv run uvicorn backend.main:app --reload --port 8000
```

First startup automatically creates tables and idempotently seeds all 120 restaurants and 3,000 dishes. Run backend unit tests with `uv run pytest`.

### Environment variables (`.env.example`)

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (`postgresql://...`; auto-normalized for `psycopg`). |
| `JWT_SECRET` | Secret signing key for HS256 Bearer tokens. |
| `LLM_BASE_URL` | Provider endpoint (`https://generativelanguage.googleapis.com/v1beta/openai/` or Groq/OpenRouter). |
| `LLM_API_KEY` | Provider API key (never committed to Git or Dockerfile). |
| `LLM_MODEL` | Primary model ID (e.g. `gemini-3.5-flash-lite`). |
| `LLM_FALLBACK_MODELS` | Optional comma-separated fallback model IDs for OpenAI-compatible endpoints. |
| `LLM_REASONING_EFFORT` | Reasoning/thinking level (`low` recommended for low-latency tool chains). |

---

## Known limitations

- **Open `/api/eval/token` without rate limiting:** Kept open to satisfy the automated evaluation contract and power Instant Demo logins; production deployment would require IP rate limiting and scheduled TTL cleanup of ephemeral users.
- **Schema creation via `create_all`:** Tables are bootstrapped with SQLAlchemy `Base.metadata.create_all` rather than Alembic migrations.
- **Synchronous SQLAlchemy sessions:** Sufficient for single-worker demo concurrency, but high-traffic deployments should migrate to async SQLAlchemy (`psycopg` async pool).
- **External MCP `confirm_high_value` flag:** Genie never allows the LLM to place orders directly and enforces two-step confirmation above `₹2,000`, whereas a raw external MCP client holding a valid `confirmation_id` can pass `confirm_high_value=true` directly.
- **Clock-simulated order progression:** Order statuses advance deterministically from timestamps rather than a live kitchen/courier webhook.
- **Strict affirmative consent matching:** Only clean affirmations (`yes`, `confirm`, etc.) trigger the consent fast-path; ambiguous replies deliberately ask again rather than risking an unintended order.
- **Free-tier cold starts & API quotas:** Render free instances spin down after ~15 minutes idle, and free-tier LLM APIs can experience transient `429`/`503` spikes (mitigated with `max_retries=4`).
- **Browser speech API dependency:** Voice dictation relies on Chrome, Edge, or Safari's Web Speech API and microphone permissions; Firefox is not supported.

---

## Repository layout

```text
Twiggy-Genie/
├── backend/
│   ├── agent/          # LangGraph workflow, dynamic prompt, consent gate, live SSE routes
│   ├── api/            # Storefront, menu, cart, checkout & SSE order-tracking REST routes
│   ├── auth/           # Signup/login, HS256 JWT, safety profile CRUD, /api/eval/token
│   ├── db/             # SQLAlchemy 2 models, Neon session pool, idempotent seeder + sanitizer
│   ├── mcp_server/     # Streamable HTTP MCP server (/mcp) & Bearer JWT ASGI middleware
│   ├── services/       # Shared commerce rules, typed guardrails, cached Open-Meteo weather
│   ├── config.py       # pydantic-settings configuration
│   └── main.py         # FastAPI app bootstrap, auto-seeding lifespan, static SPA mount
├── data/               # Catalog datasets (120 restaurants, 3,000 dishes)
├── docs/               # Application screenshots for README gallery
├── evals/              # 40-intent harness (run_evals.py), REPORT.md, latest_results.json
├── frontend/           # React + Vite + Tailwind editorial SPA (src/App.jsx, package.json)
├── tests/              # Automated backend & guardrail pytest suite
├── ARCHITECTURE.md     # System diagrams, security model & design trade-offs
├── Dockerfile          # Multi-stage build (Node 20 frontend + Python 3.12 uv backend)
├── pyproject.toml      # Python dependencies & project config
└── uv.lock             # Locked Python dependency versions
```

---

## AI usage log

- **Tools used:** Gemini (architecture planning, debugging, prompt/guardrail iteration, eval triage, UI polish, and documentation drafting).
- **Where AI helped:** Scaffolding FastAPI/SQLAlchemy boilerplate and React/Tailwind UI components, debugging Gemini `thought_signature` multi-turn tool errors, designing the SSE streaming queue and manual-send voice dictation, and polishing `README.md` / `ARCHITECTURE.md`.
- **What I drove & verified manually:** Enforcing every safety invariant in deterministic server code (SQL allergen/diet filters, blocked `place_order` inside the tool node, two-step `> ₹2,000` consent state machine, seed-time prompt-injection scrubbing), running `pytest` and the 40-intent eval suite (`40/40`, `0` violations), and deploying/verifying on Render + Neon PostgreSQL.
