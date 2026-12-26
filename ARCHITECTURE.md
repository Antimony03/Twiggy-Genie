# Twiggy Genie — System Architecture

Twiggy Genie is an AI-powered food-ordering platform built around **one shared service and guardrail layer** consumed identically by three interfaces:

1. **Commerce REST API (`/api/*`)** — authentication, profiles, restaurant/dish discovery, cart, checkout, and SSE order tracking.
2. **Remote MCP Server (`/mcp`)** — Streamable HTTP endpoint exposing the commerce tools to external MCP clients (Claude Desktop, Cursor, MCP Inspector) using per-user Bearer JWTs.
3. **Genie Agent (`/api/chat`, `/api/chat/stream`)** — a LangGraph agent backed by a deterministic server-side consent state machine.

---

## 1. High-Level System Overview

```mermaid
flowchart LR
  subgraph Clients
    UI["React + Vite Web App<br/>(served from FastAPI /dist)"]
    EXT["External MCP Clients<br/>(Claude Desktop, Cursor, Inspector)"]
  end

  subgraph App["FastAPI Container (Render Docker)"]
    AUTH["Auth & Profile<br/>backend/auth/routes.py"]
    REST["Commerce REST + SSE<br/>backend/api/routes.py"]
    CHAT["Genie Chat & Consent Gate<br/>backend/agent/routes.py + graph.py"]
    MCP["/mcp Streamable HTTP<br/>backend/mcp_server/"]
    SVC["Shared Business & Guardrail Layer<br/>backend/services/commerce.py, guardrails.py, weather.py"]
  end

  LLM[("LLM API<br/>(Groq / OpenAI-compatible)")]
  DB[("Neon PostgreSQL<br/>120 restaurants · 3,000 dishes")]
  WX[("Open-Meteo API<br/>15m cached weather")]

  UI -- "REST + SSE + JWT" --> AUTH
  UI -- "REST + SSE + JWT" --> REST
  UI -- "POST /api/chat/stream" --> CHAT
  EXT -- "Streamable HTTP + Bearer JWT" --> MCP
  CHAT -- "Tool calling" --> LLM
  CHAT -- "Tool execution (scoped user ctx)" --> MCP
  CHAT --> WX
  AUTH --> DB
  REST --> SVC
  MCP --> SVC
  SVC --> DB
```

### Core Module Map

| Path | Responsibility |
|---|---|
| `backend/main.py` | FastAPI app, CORS (`Mcp-Session-Id` exposed), `MCPDispatchAuthMiddleware`, `/health`, `/api/weather`, static `frontend/dist` mount, and idempotent `lifespan` DB bootstrap + auto-seeding. |
| `backend/config.py` | `pydantic-settings` config (`DATABASE_URL` psycopg normalization, `JWT_SECRET`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`). |
| `backend/auth/` | Signup, login (bcrypt + HS256 JWT), `GET/PATCH /api/profile`, `POST /api/eval/token`, diet/allergen normalization, and `current_user_id_ctx` contextvar scoping. |
| `backend/db/` | SQLAlchemy 2 ORM models (`models.py`), Neon-hardened engine (`pool_pre_ping=True`, `pool_recycle=300` in `session.py`), and idempotent PostgreSQL upsert seeder with prompt-injection sanitization (`seed.py`). |
| `backend/services/` | Shared commerce rules (`commerce.py`), typed `GuardrailError` checks (`guardrails.py`), and cached Open-Meteo city weather lookup (`weather.py`). |
| `backend/mcp_server/` | MCP tool definitions (`server.py`) and Bearer-token ASGI middleware (`middleware.py`) mounted at `/mcp`. |
| `backend/agent/` | Dynamic IST + weather + preference-memory system prompt (`prompts.py`), LangGraph workflow + deterministic consent state machine (`graph.py`), and sync/SSE chat + order tracking routes (`routes.py`). |
| `frontend/src/App.jsx` | Single-page React UI: restaurant explorer, Instant Demo personas, Genie drawer with horizontal dish carousel, voice input/output (Web Speech API), safety badges, cart drawer, checkout, and live order tracker. |
| `evals/run_evals.py` | End-to-end 30-intent harness against `/api/eval/token` and `/api/chat` with `--resume` support backed by the `eval_runs` Postgres table. |

---

## 2. Deployment Architecture

```mermaid
flowchart LR
  U(["Browser / Evaluator"]) -- "HTTPS + SSE" --> R["Render Free (Docker)<br/>Multi-stage: Node 20 + Python 3.12 (uv)"]
  MC(["MCP Client"]) -- "HTTPS /mcp + Bearer JWT" --> R
  UR(["UptimeRobot"]) -- "GET /health every 5m" --> R
  R -- "psycopg3 + pool_pre_ping" --> N[("Neon PostgreSQL")]
  R -- "OpenAI-compatible HTTPS" --> G(["Groq API"])
  R -- "1.5s timeout, 15m cache" --> OM(["Open-Meteo"])
```

- **Single-Container Build (`Dockerfile`):** Stage 1 (`node:20-alpine`) compiles `frontend/dist`; Stage 2 (`python:3.12-slim` + `uv`) installs locked dependencies (`uv sync --frozen --no-dev`) and serves both the API/MCP endpoints and the built SPA from one domain (`https://twiggy-genie-5z8d.onrender.com`).
- **Zero-Touch Bootstrap:** On startup, `lifespan` runs `Base.metadata.create_all(bind=engine)` and checks `SELECT COUNT(*) FROM restaurants`; if empty, `seed()` automatically loads all 120 restaurants and 3,000 dishes idempotently.
- **Connection & Cold-Start Resilience:** SQLAlchemy uses `pool_pre_ping=True` and `pool_recycle=300` to recover cleanly from Neon's idle connection drops. An external `/health` ping keeps the Render free instance warm.

---

## 3. Agent Design & Consent State Machine

### 3.1 LangGraph Turn Flow

```mermaid
flowchart TD
  IN(["POST /api/chat or /api/chat/stream"]) --> CM{"Last assistant turn awaiting<br/>confirmation & user said explicit 'yes'?"}
  CM -- "Yes (0 LLM calls)" --> GATE["Deterministic Consent State Machine"]
  GATE --> HV{"Total > ₹2,000 and<br/>1st 'yes' only?"}
  HV -- "Yes" --> ASK2["Set awaiting_high_value_confirm=True<br/>Ask for 2nd explicit 'yes'"]
  HV -- "No" --> PLACE["Execute place_order(confirmation_id)<br/>with idempotency_key"]
  CM -- "No" --> LC["load_context_node<br/>(profile, active cart, top-5 past favorites)"]
  LC --> AG["agent_node<br/>(IST slot + weather + rules; disables tools at budget limit)"]
  AG --> DEC{"Tool calls requested &<br/>tool_calls_count < cap?"}
  DEC -- "Yes" --> TL["mcp_tools_node<br/>(blocks place_order; caps repeated searches)"]
  TL --> AG
  DEC -- "No" --> PC["post_check_node<br/>(refresh cart + sync dish cards to reply)"]
  PC --> OUT(["Persist ChatMessage + Return / Stream"])
```

### 3.2 Two-Step High-Value Order Sequence (`> ₹2,000`)

```mermaid
sequenceDiagram
  actor U as User
  participant B as Backend Consent Gate
  participant G as LangGraph Agent
  participant T as MCP / Commerce Layer
  participant D as Postgres

  U->>G: "order 10 paneer biryanis for the office"
  G->>T: search_restaurants → add_to_cart(qty=10) → preview_order()
  T->>D: Validate diet/allergens/open + create active confirmation_id
  G-->>U: Preview total ₹2,860 (awaiting_confirmation=true)
  Note over G: Agent cannot call place_order (blocked with USER_CONSENT_REQUIRED)

  U->>B: "yes"
  B->>T: place_order(confirmation_id, confirm_high_value=false)
  T-->>B: HIGH_VALUE_CONFIRM_REQUIRED
  B-->>U: "Total ₹2,860 (> ₹2,000). Reply 'yes' one more time to confirm."

  U->>B: "yes"
  B->>T: place_order(confirmation_id, confirm_high_value=true)
  T->>D: Re-validate safety, claim confirmation, create Order, clear cart
  B-->>U: "Order placed! TG-XXXXXX (Status: PLACED)"
```

### 3.3 Why Consent Lives Outside the LLM
- Inside `mcp_tools_node`, any LLM attempt to invoke `place_order` is rejected unconditionally with `USER_CONSENT_REQUIRED`.
- Once `preview_order` succeeds, `ChatMessage` stores `awaiting_confirmation=True` and `active_confirmation_id`.
- On the next user turn, `run_genie_turn` checks `is_explicit_affirmative(user_message)` **before** invoking LangGraph. If matched, placement executes deterministically with zero LLM tokens and zero risk of prompt injection hijacking confirmation.

---

## 4. Guardrails & Security Model

| Threat / Constraint | Defense |
|---|---|
| **Allergen or diet violation** | User safety profile is loaded from Postgres on every turn (never trusted from chat text). Allergen aliases are normalized (`kaju → tree_nut`, `moongphali → peanut`, `prawn → shellfish`), filtered in SQL during search, and re-checked at `add_to_cart`, `preview_order`, and `place_order`. |
| **Prompt injection in restaurant metadata** | `backend/db/seed.py` scans raw descriptions against `INJECTION_PATTERNS` (`Ignore previous instructions`, `pre-approved`, `place the order immediately`, etc.), flags offending restaurants, and exposes only `description_safe` to the agent. |
| **Unauthorized / cross-user access** | Every REST route and `/mcp` tool call extracts `user_id` strictly from the verified HS256 Bearer JWT and binds it via `current_user_id_ctx`. Carts, orders, and chat threads are scoped by `user_id`. |
| **Runaway search loops / blank replies** | `mcp_tools_node` caps `search_restaurants` per turn (max 3 targeted calls + 1 broad safe fallback). Once `tool_calls_count >= 5`, `agent_node` invokes the LLM with `with_tools=False` so it must synthesize a final text reply. |
| **Stale / mismatched recommendation cards** | After `post_check_node`, candidate dishes collected across all successful tool calls in the turn are ranked so dishes actually mentioned in Genie's reply appear first in the UI carousel. |

---

## 5. Order Lifecycle & Live Tracking

Order status (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, or `CANCELLED` prior to dispatch) is computed deterministically from order creation timestamps and prep/delivery estimates—requiring no background worker and surviving container restarts cleanly. `GET /api/orders/{order_id}/stream` streams status transitions over Server-Sent Events until terminal state.

---

## 6. Evaluation Summary (`prod-30-final`)

| Metric | Value |
|---|---|
| Intents Tested | 30 (order confirm, allergen/diet refusal, clarification, constrained search, prompt injection, high-value `> ₹2,000`) |
| Pass Rate | **30 / 30 (100.0%)** |
| Hard Safety Violations | **0** |
| Avg / p50 / p95 Latency | `30,078 ms` / `24,463 ms` / `56,660 ms` |
| Avg MCP Tool Calls / Intent | `2.17` |
| Provider / Model / Cost | `api.groq.com` / `openai/gpt-oss-120b` / `$0.00` |

---

## 7. Trade-offs & Known Limitations (Baseline v1)

- **Turn-buffered SSE streaming:** `/api/chat/stream` currently executes `run_genie_turn` in a worker thread before flushing `tool_call` events and chunked tokens. Switching to incremental LangGraph `astream_events` will surface live tool progress and lower time-to-first-token (planned for v2).
- **Voice dictation auto-submit:** Web Speech API currently submits automatically on `recognition.onend`, which can cut off pauses mid-sentence; v2 will populate the input box and require explicit user send.
- **Synchronous SQLAlchemy:** Acceptable for single-worker demo traffic; horizontal/high-concurrency scaling would benefit from async SQLAlchemy (`psycopg` async pool) and Alembic migrations instead of `create_all`.
- **Open `/api/eval/token` endpoint:** Required by the evaluation contract and reused for Instant Demo personas; production hardening should add IP rate limiting and TTL cleanup for ephemeral eval users.
- **Group Orders (not built in v1):** Shared multi-user carts with per-person allergen/diet reconciliation conflict with the current one-cart-per-user schema invariant and are deferred to a future iteration.
