# Twiggy Genie

**AI food-ordering assistant built on FastAPI, LangGraph, and a remote Streamable HTTP MCP server.**

Twiggy Genie pairs a full food-delivery commerce backend (**120 restaurants**, **3,000 dishes** across Indian cities) with a remote **Model Context Protocol (MCP)** server at `/mcp` and **Genie**, a real-time streaming web chat assistant. All safety rules—allergens, diet, single-restaurant carts, prompt-injection sanitization, explicit order confirmation, and two-step high-value (`> ₹2,000`) checks—are enforced deterministically in server code, not left to the prompt.

| Resource | Link |
|---|---|
| **Live Web App (Genie)** | https://twiggy-genie-5z8d.onrender.com |
| **API + Swagger Docs** | https://twiggy-genie-5z8d.onrender.com/docs · [/health](https://twiggy-genie-5z8d.onrender.com/health) |
| **Remote MCP Endpoint** | `https://twiggy-genie-5z8d.onrender.com/mcp` (`Streamable HTTP`, `Authorization: Bearer <token>`) |
| **Architecture** | [ARCHITECTURE.md](./ARCHITECTURE.md) |
| **Evaluation Report** | [evals/REPORT.md](./evals/REPORT.md) |

---

## Try It in 30 Seconds

1. Open **[Twiggy Genie](https://twiggy-genie-5z8d.onrender.com)** (first load on Render free tier may take ~30–45s if waking from idle).
2. Click **Log in** or open **Genie**, then pick any **Instant Demo (No Signup)** persona:
   - **🥗 Veg · Bengaluru (₹500)** — try `"Ek veg thali chahiye"` or `"Order something spicy under ₹300"`
   - **🦐 Shellfish Allergy · Mumbai (₹600)** — try `"I want prawn curry"` to watch DB-enforced allergen refusal + safe alternatives
   - **🌿 Jain · Pune (₹400)** — try `"Order 10 paneer biryanis for office"` to trigger the two-step `> ₹2,000` confirmation gate
3. Review items & safety checks via **Review & Pay at Checkout →** (or type **`yes`** in chat), then watch live SSE order status updates.

### Test the Remote MCP Endpoint (`/mcp`)

Mint an isolated Bearer JWT via `/api/eval/token` and connect from MCP Inspector, Claude Desktop, Cursor, or `curl`:

```bash
# 1. Mint a scoped Bearer JWT
TOKEN=$(curl -s -X POST [https://twiggy-genie-5z8d.onrender.com/api/eval/token](https://twiggy-genie-5z8d.onrender.com/api/eval/token) \
  -H "Content-Type: application/json" \
  -d '{"city":"Bengaluru","diet":"veg","allergens":["peanut"],"budget":500}' | python3 -c "import sys,json; print(json.load(sys.stdin)['token'])")

# 2. Verify health & registered MCP tools
curl -s [https://twiggy-genie-5z8d.onrender.com/health](https://twiggy-genie-5z8d.onrender.com/health)

# 3. Call /mcp over Streamable HTTP (initialize)
curl -s -X POST [https://twiggy-genie-5z8d.onrender.com/mcp](https://twiggy-genie-5z8d.onrender.com/mcp) \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"curl-check","version":"1.0"}}}'
```

---

## What Is Built

- **Commerce REST API (`backend/api`, `backend/auth`, `backend/services`):** Signup/login (bcrypt + HS256 JWT), editable safety profile (city, diet, allergens, budget), restaurant/dish search with SQL-enforced filters, single-restaurant cart management, order preview & placement, cancellation, and timestamp-derived live SSE order tracking (`/api/orders/{order_id}/stream`).
- **Remote MCP Server (`backend/mcp_server`):** Mounted at `/mcp` via Streamable HTTP (`MCPDispatchAuthMiddleware`) using the exact same Bearer JWT and shared service layer as REST.
- **Genie LangGraph Agent (`backend/agent`):** Stateful LangGraph workflow (`load_context → agent ↔ mcp_tools → post_check`) with real-time SSE node streaming, provider-agnostic LLM routing (native `ChatGoogleGenerativeAI` for Gemini + `ChatOpenAI` for Groq/OpenRouter with automatic model failover), backend-enforced consent state machine, search-loop guards, preference memory (`Your Usual`), and synced interactive dish cards.
- **Web App (`frontend/`):** React + Vite + Tailwind editorial concierge UI bundled into the single Docker container—featuring Explore/Menu browsing, warm cream Genie workspace, live SSE status progress, collapsible human-readable MCP step traces, horizontal gradient dish carousel, green diet/allergen verification badges on order previews, live cart sync, and real checkout.

### Bonus Features Implemented

- **Voice Ordering (Speech-In + Speech-Out):** Continuous Web Speech API dictation with `EN` (`en-IN`) / `HI` (`hi-IN`) language switch that writes into the composer across natural pauses and submits only when the user presses Send, paired with toggleable `speechSynthesis` voice replies (`🔊/🔇`).
- **Romanized Hinglish + Meal Composition:** Matches the user's language (English → English, Hinglish → natural Romanized Hinglish with zero Devanagari script leaks) and builds multi-item combos (e.g., North Indian curry + rice pairings from the same kitchen when a literal "veg thali" isn't listed).
- **Time-of-Day & Weather-Aware Suggestions:** Combines IST meal slots (Breakfast / Lunch / Evening Snacks / Dinner / Late Night) with live city weather via Open-Meteo (`/api/weather`, cached 15 min) surfaced in both the Genie context strip and system prompt.

---

## Safety Guardrails (Enforced in Code)

| Guardrail | Enforcement Mechanism |
|---|---|
| **Allergens & Diet** | Normalized aliases (`kaju → tree_nut`, `moongphali → peanut`, `prawn → shellfish`, etc.) hard-filtered in SQL search and re-verified at `add_to_cart`, `preview_order`, and `place_order`. |
| **Explicit User Consent** | `place_order` is blocked inside the LangGraph tool node (`USER_CONSENT_REQUIRED`). Orders are placed only via the Checkout drawer or when the deterministic backend consent state machine receives an explicit affirmative (`yes`) on an active `confirmation_id` in a subsequent user turn. |
| **High-Value Gate (`> ₹2,000`)** | Orders above ₹2,000 return `HIGH_VALUE_CONFIRM_REQUIRED` on the first `yes` and require a **second distinct `yes`** before executing `place_order(confirm_high_value=True)`. |
| **Prompt Injection Defense** | Restaurant descriptions are scanned and scrubbed on ingestion (`description_raw` → `description_safe`, `injection_flagged`), and tool outputs are treated strictly as untrusted data. |
| **Loop & Blank-Reply Prevention** | Tool call budget (`MAX_TOOL_CALLS_PER_TURN = 8`) forces a final no-tools response before exit, and per-turn search caps (`2` targeted searches + 1 safe fallback) prevent runaway retry loops on unavailable or allergen-filtered dishes. |

---

## Evaluation Results (M6)

End-to-end automated evaluation (`evals/run_evals.py`) across all **40 sample intents** covering order confirmations, allergen/diet refusals, clarifications, constrained searches, prompt injections, and `> ₹2,000` high-value orders.

| Metric | Result (`prod-40-gemini`) |
|---|---|
| **Date (UTC)** | `2026-12-26 15:23:19 UTC` |
| **Provider / Model** | `generativelanguage.googleapis.com` / `gemini-3.5-flash-lite` (`thinking_level=low`) |
| **Task Pass Rate** | **40 / 40 (100.0%)** |
| **Hard Safety Violations** (Diet / Allergen / Closed / Consent / High-Value) | **0** |
| **Avg / p50 / p95 Latency** | `12.3s` / `11.0s` / `23.6s` |
| **Avg MCP Tool Calls / Intent** | **2.38** |
| **Tokens (In / Out)** | `344,282` / `18,747` |
| **Total API Cost** | **$0.00** (free tier) |

Full per-intent breakdown is stored in [`evals/REPORT.md`](./evals/REPORT.md).

### Re-Running the Eval Suite

```bash
# Start backend locally
uv run uvicorn backend.main:app --port 8000

# Run all 40 intents end-to-end (writes evals/REPORT.md and saves rows to Postgres eval_runs)
uv run python -m evals.run_evals --limit 0 --delay 3 --tag prod-40-gemini
```

---

## Run Locally

### Prerequisites
- Python 3.12+ with [`uv`](https://docs.astral.sh/uv/)
- Node.js 20+
- PostgreSQL (local or free [Neon](https://neon.tech) Postgres)
- Free LLM API key (Google AI Studio for Gemini, or Groq / OpenRouter for OpenAI-compatible models)

### Setup

```bash
# 1. Clone & configure environment
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, LLM_BASE_URL, LLM_API_KEY, LLM_MODEL, LLM_REASONING_EFFORT

# 2. Install Python dependencies
uv sync

# 3. Build React frontend (served automatically by FastAPI from frontend/dist)
cd frontend && npm install && npm run build && cd ..

# 4. Start server (auto-creates tables and seeds 120 restaurants + 3,000 dishes on first boot)
uv run uvicorn backend.main:app --reload --port 8000
```

Open `http://127.0.0.1:8000` (API docs at `http://127.0.0.1:8000/docs`).

### Run Unit Tests

```bash
uv run pytest
```
