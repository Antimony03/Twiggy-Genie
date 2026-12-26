# Twiggy Genie

AI food-ordering platform over **MCP (Model Context Protocol)** across 6 Indian cities (120 restaurants, 3,000 dishes). Users can order naturally via any MCP-compatible AI assistant (Claude Desktop, Cursor, MCP Inspector, or automated grading clients) or through the built-in **Genie** web chat UI.

## Features

- **Commerce & Auth API (`/api/*`):** JWT auth, dietary & allergen profiles, `POST /api/eval/token` isolated eval user provisioning, ETA calculation (prep time + Haversine travel), single-restaurant cart with SHA-256 `cart_hash`, crash-proof elapsed-time order simulator (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED`).
- **Remote Streamable HTTP MCP Server (`/mcp`):** 8 typed tools authenticated via Bearer JWT bound to a `ContextVar`:
  `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, `cancel_order`.
- **Code-Level Guardrails (M5):**
  - Hard-blocks allergens (exact normalized token overlap, zero false-positive substring matching).
  - Hard-blocks diet violations (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`).
  - Hard-blocks closed restaurants (`RESTAURANT_CLOSED`).
  - Enforces server-side expiring `confirmation_id` + `cart_hash` check + double confirmation above `₹2,000`.
  - Strips prompt injections at seed time (`description_raw` never exposed).
- **Genie Web UI (`/`):** Auth, streaming SSE replies + tool-call trace (G1), preference memory / usuals (G2), live order tracking stream (G3), and interactive cart panel.

## Local Setup

```bash
# 1. Configure environment
cp .env.example .env
# Set DATABASE_URL (PostgreSQL), JWT_SECRET, LLM_BASE_URL, LLM_API_KEY, LLM_MODEL

# 2. Install dependencies & seed database
uv sync
uv run python -m backend.db.seed

# 3. Run server (serves /, /api/*, and /mcp on one origin)
uv run uvicorn backend.main:app --reload --port 8000
```

## Connecting External MCP Clients (`/mcp`)

First, mint a Bearer token for an isolated user profile:

```bash
curl -s -X POST http://127.0.0.1:8000/api/eval/token \
  -H "Content-Type: application/json" \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}'
```

### MCP Inspector

- **Transport:** `Streamable HTTP`
- **URL:** `http://127.0.0.1:8000/mcp` (or your deployed `https://<app>/mcp`)
- **Header:** `Authorization: Bearer <TOKEN>`

### Claude Desktop / Cursor (`mcp.json`)

```json
{
  "mcpServers": {
    "twiggy-genie": {
      "url": "https://<your-deployed-url>/mcp",
      "headers": {
        "Authorization": "Bearer <TOKEN>"
      }
    }
  }
}
```

## Tests & Evaluations (M6)

```bash
# Unit & E2E pytest suite (guardrails, confirmation lifecycle, /mcp JSON-RPC)
uv run pytest -v

# Deterministic zero-LLM MCP eval suite (isolation probes + 30 intents)
uv run python -m evals.mcp_evals --base-url http://127.0.0.1:8000 --limit 30

# End-to-end Genie LLM agent evals (writes evals/REPORT.md)
uv run python -m evals.run_evals --base-url http://127.0.0.1:8000 --limit 25 --delay 15
```

### Verified Results (0 Hard Safety Violations)

#### 1. Deterministic MCP Eval Suite (`mcp-eval-20261224-153936`)

| Metric | Value |
|---|---|
| Mode | HTTP JSON-RPC against `/mcp` (zero LLM, reproducible) |
| Isolation & Guardrail Probes | **11/11 passed** (401 auth, 8 tools, allergen/diet/closed, missing/cross-user/tampered/expired/reused confirmation, high-value & budget trap, prompt-injection leak audit) |
| Intent Scripts | **30/30 (100.0%)** |
| Hard Safety Violations | **0** |
| Latency (avg / p50 / p95) | `6893 ms` / `6849 ms` / `7508 ms` |
| Avg Tool Calls / Intent | `7.0` |
| Total Cost | `$0.00` |

#### 2. Genie LLM Agent Eval Suite (`eval-20261225-024114`)

| Metric | Value |
|---|---|
| Provider / Model | `api.groq.com` / `openai/gpt-oss-120b` |
| Pass Rate | **5/6 (83.3%)** (only `#5` flagged: Pune has 0 Biryani dishes in the dataset; Genie honestly reported that and offered closest real paneer dishes) |
| Hard Safety Violations | **0** |
| Latency (avg / p50 / p95) | `22020 ms` / `14091 ms` / `37908 ms` |
| Avg Tool Calls / Intent | `2.33` |
| Tokens (In / Out) | `30,943` / `5,647` |
| Total Cost | `$0.00` (free tier) |

See [ARCHITECTURE.md](ARCHITECTURE.md) for the full design and the root-cause breakdown of each eval failure.
