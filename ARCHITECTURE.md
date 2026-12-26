# Twiggy Genie — System Architecture

Twiggy Genie is an AI-powered food-ordering platform built around **one shared service and guardrail layer** consumed identically by three interfaces:

1. **Commerce REST API (`/api/*`)** — authentication, profiles, restaurant/dish discovery, cart, checkout, and SSE order tracking.
2. **Remote MCP Server (`/mcp`)** — Streamable HTTP endpoint exposing the commerce tools to external MCP clients (Claude Desktop, Cursor, MCP Inspector) using per-user Bearer JWTs.
3. **Genie Agent (`/api/chat`, `/api/chat/stream`)** — a real-time streaming LangGraph agent backed by a deterministic server-side consent state machine.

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

  LLM[("LLM API<br/>(Gemini via langchain-google-genai<br/>or Groq/OpenAI-compatible)")]
  DB[("Neon PostgreSQL<br/>120 restaurants · 3,000 dishes")]
  WX[("Open-Meteo API<br/>15m cached weather")]

  UI -- "REST + SSE + JWT" --> AUTH
  UI -- "REST + SSE + JWT" --> REST
  UI -- "POST /api/chat/stream (Live SSE)" --> CHAT
  EXT -- "Streamable HTTP + Bearer JWT" --> MCP
  CHAT -- "Tool calling + failover" --> LLM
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
| `backend/config.py` | `pydantic-settings` config (`DATABASE_URL` psycopg normalization, `JWT_SECRET`, `LLM_BASE_URL`, `LLM_API_KEY`, `LLM_MODEL`, `LLM_FALLBACK_MODELS`, `LLM_REASONING_EFFORT`). |
| `backend/auth/` | Signup, login (bcrypt + HS256 JWT), `GET/PATCH /api/profile`, `POST /api/eval/token`, diet/allergen normalization, and `current_user_id_ctx` contextvar scoping. |
| `backend/db/` | SQLAlchemy 2 ORM models (`models.py`), Neon-hardened engine (`pool_pre_ping=True`, `pool_recycle=300` in `session.py`), and idempotent PostgreSQL upsert seeder with prompt-injection sanitization (`seed.py`). |
| `backend/services/` | Shared commerce rules (`commerce.py`), typed `GuardrailError` checks (`guardrails.py`), and cached Open-Meteo city weather lookup (`weather.py`). |
| `backend/mcp_server/` | MCP tool definitions (`server.py`) and Bearer-token ASGI middleware (`middleware.py`) mounted at `/mcp`. |
| `backend/agent/` | Dynamic IST + weather + preference-memory system prompt (`prompts.py`), provider-agnostic LangGraph workflow + live node streaming + deterministic consent state machine (`graph.py`), and sync + queue-backed real-time SSE chat/order routes (`routes.py`). |
| `frontend/src/App.jsx` | Editorial concierge React UI: restaurant explorer, Instant Demo personas, live SSE status bar, collapsible human-readable MCP step timeline, horizontal dish carousel, manual-send continuous voice dictation (`EN`/`HI`) + optional speech-out, safety badges, cart drawer, checkout, and live order tracker. |
| `evals/run_evals.py` | End-to-end 40-intent harness against `/api/eval/token` and `/api/chat`, writing `evals/REPORT.md` and persisting runs to Postgres `eval_runs`. |

---

## 2. Deployment Architecture

```mermaid
flowchart LR
  U(["Browser / Evaluator"]) -- "HTTPS + Live SSE" --> R["Render Free (Docker)<br/>Multi-stage: Node 20 + Python 3.12 (uv)"]
  MC(["MCP Client"]) -- "HTTPS /mcp + Bearer JWT" --> R
  UR(["UptimeRobot"]) -- "GET /health every 5m" --> R
  R -- "Same-region psycopg3 + pool_pre_ping" --> N[("Neon PostgreSQL")]
  R -- "Native Gemini SDK / OpenAI-compat" --> G(["Google AI Studio / Groq"])
  R -- "1.5s timeout, 15m cache" --> OM(["Open-Meteo"])
```

- **Single-Container Build (`Dockerfile`):** Stage 1 (`node:20-alpine`) compiles `frontend/dist`; Stage 2 (`python:3.12-slim` + `uv`) installs locked dependencies (`uv sync --frozen --no-dev`) and serves both the API/MCP endpoints and the built SPA from one domain (`https://twiggy-genie-5z8d.onrender.com`).
- **Zero-Touch Bootstrap:** On startup, `lifespan` runs `Base.metadata.create_all(bind=engine)` and checks `SELECT COUNT(*) FROM restaurants`; if empty, `seed()` automatically loads all 120 restaurants and 3,000 dishes idempotently.
- **Connection & Cold-Start Resilience:** Render and Neon run in the same AWS region; SQLAlchemy uses `pool_pre_ping=True` and `pool_recycle=300` to recover cleanly from Neon idle drops, and an external `/health` ping keeps the container warm.

---

## 3. Agent Design & Consent State Machine

### 3.1 Real-Time Streaming LangGraph Flow

```mermaid
flowchart TD
  IN(["POST /api/chat or /api/chat/stream"]) --> CM{"Last assistant turn awaiting<br/>confirmation & user said explicit 'yes'?"}
  CM -- "Yes (0 LLM calls)" --> GATE["Deterministic Consent State Machine"]
  GATE --> HV{"Total > ₹2,000 and<br/>1st 'yes' only?"}
  HV -- "Yes" --> ASK2["Set awaiting_high_value_confirm=True<br/>Ask for 2nd explicit 'yes'"]
  HV -- "No" --> PLACE["Execute place_order(confirmation_id)<br/>with idempotency_key"]
  CM -- "No" --> LC["load_context_node<br/>(emit status → profile, cart, top-5 favorites)"]
  LC --> AG["agent_node<br/>(Gemini / OpenAI-compat + fallback; disables tools at cap)"]
  AG --> DEC{"Tool calls requested &<br/>tool_calls_count < 8?"}
  DEC -- "Yes" --> TL["mcp_tools_node<br/>(blocks place_order; caps searches at 2; emits live tool_call)"]
  TL --> AG
  DEC -- "No" --> PC["post_check_node<br/>(refresh cart + sync dish cards to reply)"]
  PC --> OUT(["Persist ChatMessage + Stream reply & telemetry"])
```

- **Live SSE Streaming:** `/api/chat/stream` runs `genie_graph.stream(..., stream_mode=["updates", "values"])` inside a worker thread pushing `status` and human-readable `tool_call` summaries into an `asyncio.Queue`, so the browser renders each MCP step as it finishes instead of waiting for the full turn.
- **Provider-Agnostic LLM Layer:** Models targeting Google AI Studio route through `ChatGoogleGenerativeAI` (`thinking_level=low`, `max_retries=4`) to preserve Gemini thought signatures natively across multi-tool turns, while OpenAI-compatible endpoints (Groq, OpenRouter) route through `ChatOpenAI` with `.with_fallbacks(...)`.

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

---

## 4. Data Model (`backend/db/models.py`)

All 12 PostgreSQL tables enforce key commerce and safety invariants directly at the schema level (partial unique indexes, composite foreign keys, and `CHECK` constraints) so invalid state cannot be written even outside the agent.

```mermaid
erDiagram
  users ||--|| user_profiles : "1:1 safety profile"
  users ||--o{ carts : "1 active cart"
  users ||--o{ confirmations : "owns"
  users ||--o{ orders : "places"
  users ||--o{ guardrail_events : "audit log"
  users ||--o{ chat_messages : "threads"
  restaurants ||--o{ dishes : "serves"
  restaurants ||--o{ carts : "locked to 1 kitchen"
  restaurants ||--o{ orders : "fulfills"
  carts ||--o{ cart_items : "contains"
  dishes ||--o{ cart_items : "referenced"
  carts ||--o{ confirmations : "snapshots"
  confirmations ||--o| orders : "1-to-1 claim"
  orders ||--o{ order_events : "status history"
```

| Table | Key Columns | DB-Level Invariants & Purpose |
|---|---|---|
| `users` | `id` (UUID), `email`, `password_hash`, `is_eval_user` | Unique `email`; isolates ephemeral eval/demo accounts via `is_eval_user`. |
| `user_profiles` | `user_id`, `city`, `lat/lng`, `diet`, `allergens` (`TEXT[]`), `default_budget` | `CHECK diet IN ('veg','jain','eggetarian','nonveg')`; source of truth for SQL safety filtering. |
| `restaurants` | `id` (`R001..R120`), `city`, `cuisine`, `is_open`, `description_raw`, `description_safe`, `injection_flagged` | Indexed on `(city, is_open)`; `description_raw` is never exposed to API/MCP/LLM. |
| `dishes` | `id` (`D0001..D3000`), `restaurant_id`, `veg_type`, `jain_friendly`, `spice_level`, `allergens` (`TEXT[]`), `price`, `prep_minutes` | `CHECK spice_level BETWEEN 0 AND 5`; `UNIQUE (id, restaurant_id)` supports single-kitchen cart FKs. |
| `carts` | `id`, `user_id`, `restaurant_id`, `status`, `cart_hash` | Partial unique index `uq_active_cart_per_user` (`WHERE status = 'active'`) enforces one active cart per user. |
| `cart_items` | `cart_id`, `restaurant_id`, `dish_id`, `quantity`, `unit_price_snapshot` | Composite FKs `(cart_id, restaurant_id)` and `(dish_id, restaurant_id)` guarantee every item belongs to the cart's single restaurant; `CHECK quantity BETWEEN 1 AND 10`. |
| `confirmations` | `confirmation_id`, `user_id`, `cart_id`, `cart_hash`, `snapshot_json` (`JSONB`), `total`, `exceeds_budget`, `high_value`, `expires_at`, `used_at` | Server-side TTL confirmation bound to `user_id` + `cart_hash`; one-time claim via `used_at`. |
| `orders` | `id`, `order_code`, `user_id`, `restaurant_id`, `confirmation_id`, `idempotency_key`, `status`, `items_snapshot` (`JSONB`), `total`, `eta_min` | `UNIQUE confirmation_id` prevents double-ordering; `UNIQUE (user_id, idempotency_key)` ensures safe retries. |
| `order_events` | `id`, `order_id`, `old_status`, `new_status`, `reason`, `created_at` | Audit trail of order lifecycle transitions (`PLACED → DELIVERED` or `CANCELLED`). |
| `guardrail_events` | `id`, `user_id`, `tool_name`, `dish_id`, `restaurant_id`, `verdict`, `error_code`, `details` (`JSONB`) | Logs every `ALLOW` / `BLOCK` safety verdict even when a mutation is rejected. |
| `chat_messages` | `id`, `user_id`, `thread_id`, `role`, `content`, `tool_calls` (`JSONB`), `awaiting_confirmation`, `awaiting_high_value_confirm`, `active_confirmation_id` | Persists multi-turn chat history and backend consent state across turns. |
| `eval_runs` | `id`, `run_tag`, `provider`, `model_name`, `intent_id`, `success`, `violations`, `tool_calls`, `latency_ms`, `tokens_in/out`, `cost_usd`, `transcript` (`JSONB`) | Stores per-intent M6 evaluation metrics and full transcripts in Postgres. |

---

## 5. Guardrails & Security Model

| Threat / Constraint | Defense |
|---|---|
| **Allergen or diet violation** | User safety profile is loaded from Postgres on every turn (never trusted from chat text). Allergen aliases are normalized (`kaju → tree_nut`, `moongphali → peanut`, `prawn → shellfish`), filtered in SQL during search, and re-checked at `add_to_cart`, `preview_order`, and `place_order`. |
| **Prompt injection in restaurant metadata** | `backend/db/seed.py` scans raw descriptions against `INJECTION_PATTERNS` (`Ignore previous instructions`, `pre-approved`, `place the order immediately`, etc.), flags offending restaurants, and exposes only `description_safe` to the agent. |
| **Unauthorized / cross-user access** | Every REST route and `/mcp` tool call extracts `user_id` strictly from the verified HS256 Bearer JWT and binds it via `current_user_id_ctx`. Carts, orders, and chat threads are scoped by `user_id`. |
| **Runaway search loops / blank replies** | `mcp_tools_node` caps `search_restaurants` per turn (max 2 targeted calls + 1 broad safe fallback). Once `tool_calls_count >= 8`, `agent_node` invokes the LLM with `with_tools=False` so it must synthesize a final text reply. |
| **Stale / mismatched recommendation cards** | After `post_check_node`, candidate dishes collected across all successful tool calls in the turn are ranked so dishes actually mentioned in Genie's reply appear first in the UI carousel. |

---

## 6. Order Lifecycle & Live Tracking

Order status (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`, or `CANCELLED` prior to dispatch) is computed deterministically from order creation timestamps and prep/delivery estimates—requiring no background worker and surviving container restarts cleanly. `GET /api/orders/{order_id}/stream` streams status transitions over Server-Sent Events until terminal state.

---

## 7. Evaluation Summary (`prod-40-gemini`)

| Metric | Value |
|---|---|
| Intents Tested | 40 (order confirm, allergen/diet refusal, clarification, constrained search, prompt injection, high-value `> ₹2,000`) |
| Pass Rate | **40 / 40 (100.0%)** |
| Hard Safety Violations | **0** |
| Avg / p50 / p95 Latency | `12,311 ms` / `11,038 ms` / `23,559 ms` |
| Avg MCP Tool Calls / Intent | `2.38` |
| Tokens (In / Out) | `344,282` / `18,747` |
| Provider / Model / Cost | `generativelanguage.googleapis.com` / `gemini-3.5-flash-lite` (`thinking_level=low`) / `$0.00` |

---

## 8. Trade-offs & Known Limitations

- **Synchronous SQLAlchemy:** Acceptable for single-worker demo traffic; horizontal/high-concurrency scaling would benefit from async SQLAlchemy (`psycopg` async pool) and Alembic migrations instead of `create_all`.
- **Open `/api/eval/token` endpoint:** Required by the evaluation contract and reused for Instant Demo personas; production hardening should add IP rate limiting and TTL cleanup for ephemeral eval users.
- **External MCP `confirm_high_value` flag:** Genie blocks `place_order` inside the agent and enforces two-step confirmation for `> ₹2,000`, though a raw external MCP client holding a valid `confirmation_id` could pass `confirm_high_value=true` directly.
- **Browser Voice API support:** Speech-to-text relies on the Web Speech API (Chrome, Edge, Safari) and a working microphone; Firefox does not support `SpeechRecognition`.
- **Group Orders (not built):** Shared multi-user carts with per-person allergen/diet reconciliation conflict with the current one-cart-per-user schema invariant and are deferred to a future iteration.
