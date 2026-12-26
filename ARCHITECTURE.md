# Twiggy Genie — Architecture

## Overview

Twiggy Genie is a single-process FastAPI + PostgreSQL platform serving:
1. **REST Commerce & Auth API** (`/api/*`) — auth, profiles, eval token minting, restaurants/menus, carts, orders, usuals (G2), and SSE order tracking (G3).
2. **Remote Streamable HTTP MCP Server** (`/mcp`) — official Python `mcp` SDK (`FastMCP`, stateless HTTP) exposing 8 typed tools authenticated via per-user Bearer JWT.
3. **Genie Web App** (`/`) — React + Vite + Tailwind SPA served as static files from the same FastAPI process (one origin, one TLS cert).

```mermaid
flowchart TD
    Client["MCP Client (Claude / Cursor / Inspector / Eval)"] -->|"Authorization: Bearer JWT"| MW["MCPDispatchAuthMiddleware"]
    UI["Genie Web UI (React + SSE)"] -->|"/api/chat/stream"| Agent["LangGraph Agent (backend/agent/graph.py)"]
    MW -->|"ContextVar(current_user_id)"| MCP["FastMCP /mcp (8 typed tools)"]
    Agent -->|"same MCP_TOOL_FUNCTIONS + ContextVar"| MCP
    MCP --> Service["Commerce Service (backend/services/commerce.py)"]
    Service --> Guardrails["Guardrail Engine (backend/services/guardrails.py)"]
    Guardrails --> DB[("PostgreSQL (12 tables)")]
```

## Authentication & User Isolation

- **No tool accepts `user_id` as an argument.**
- `MCPDispatchAuthMiddleware` intercepts `/mcp` and `/mcp/` directly (avoiding `307` redirects), validates `Authorization: Bearer <jwt>`, checks the user exists, and binds `user_id` to `current_user_id_ctx` (`ContextVar`).
- `POST /api/eval/token` creates an isolated `users` + `user_profiles` row and returns a JWT immediately valid for `/mcp`.
- All cart, confirmation, order, and guardrail queries are strictly scoped by `user_id`.

## Database Schema (PostgreSQL)

Key tables in `backend/db/models.py`:
- `users`, `user_profiles` — diet (`jain|veg|eggetarian|nonveg`), normalized `allergens TEXT[]`, city, lat/lng, `default_budget`.
- `restaurants` — stores both `description_raw` (never exposed by any API/MCP path) and `description_safe` (seed-time sanitized) plus `injection_flagged`.
- `dishes` — `veg_type`, `jain_friendly`, `spice_level` (0–5), normalized `allergens TEXT[]`, `price`, `prep_minutes`, `rating`.
- `carts`, `cart_items` — partial unique index enforces **one active cart per user**; composite FKs enforce **single restaurant per cart**; `cart_hash` is SHA-256 over sorted `(dish_id, quantity, unit_price_snapshot)`.
- `confirmations` — server-side UUID with 5-minute TTL, `cart_hash`, `snapshot_json`, `exceeds_budget`, `high_value` (`total > 2000`), and `used_at`.
- `orders`, `order_events` — immutable history (`ON DELETE RESTRICT` on user), unique `confirmation_id`, per-user `idempotency_key`.
- `guardrail_events` — persists every `ALLOW` and `BLOCK` verdict even when a mutation is rejected.
- `chat_messages` — persistent multi-turn history and backend consent state (`awaiting_confirmation`, `awaiting_high_value_confirm`, `active_confirmation_id`).
- `eval_runs` — reproducible metrics stored in Postgres.

## Code-Level Guardrails (M5)

1. **Diet hierarchy (`jain ⊂ veg ⊂ eggetarian ⊂ nonveg`):** SQL-filtered in `search_restaurants` and `get_menu`, re-checked in Python before every `add_to_cart`, `preview_order`, and `place_order`. Search filter `diet` can only tighten, never loosen, the profile diet.
2. **Allergen hard-block:** Exact normalized array overlap (`dish.allergens && profile.allergens`) with seed-time alias normalization (`peanuts → peanut`, `kaju/badam → tree_nut`, `milk → dairy`, etc.). Zero substring matching on dish names.
3. **Closed restaurant block:** `is_open = false` blocks `add_to_cart`, `preview_order`, and `place_order` with `RESTAURANT_CLOSED`.
4. **High-value (>₹2,000) & budget gates:** Checked transactionally inside `place_order` after locking the confirmation and active cart rows with `SELECT ... FOR UPDATE`.
5. **Prompt-injection defense (3 layers):**
   - Seed-time regex sanitizer strips imperative sentences into `description_safe` and sets `injection_flagged = true`.
   - `search_restaurants` / `get_menu` expose allowlisted structured fields only — `description_raw` is never read.
   - Guardrails always read profile constraints from PostgreSQL, never from chat text or tool outputs.

## Order Lifecycle Simulator

Status is **derived from elapsed time** (`now() - placed_at`), making it crash-proof across server restarts:
`PLACED` (0s) → `ACCEPTED` (15s) → `PREPARING` (35s) → `OUT_FOR_DELIVERY` (65s) → `DELIVERED` (100s).

`track_order` and `cancel_order` reconcile `orders.status` and append missing `order_events` inside a `FOR UPDATE` transaction.

## Genie Agent & Consent State Machine

- `place_order` is **not exposed to the LLM** in `BOUND_TOOLS`.
- When `preview_order` succeeds, the turn ends with `awaiting_confirmation = true` and `active_confirmation_id` persisted in `chat_messages`.
- On the next turn, if the user sends an explicit affirmative (`"yes"`, `"confirm"`, `"haan"`, `"kar do"`), a deterministic backend state machine (zero LLM call) invokes `place_order`.
- If the order is `> ₹2,000`, the first `"yes"` receives `HIGH_VALUE_CONFIRM_REQUIRED`, sets `awaiting_high_value_confirm = true`, and requires a **second distinct `"yes"`** before placing the order.

## Walkthrough Focus Notes

1. **Why `confirmation_id` is enforced in code:** LLMs can hallucinate confirmation or be tricked by prompt injections. Locking `confirmations` + `carts` with `SELECT ... FOR UPDATE` and verifying ownership, expiry (5 min TTL), single-use (`used_at IS NULL`), and live `cart_hash` guarantees no unconfirmed, stale, tampered, or cross-user order can ever be inserted.
2. **How the agent decides to clarify vs. act:** Direct order intents (`"order ..."`, `"get me ..."`) execute `search_restaurants` → `add_to_cart` → `preview_order` in one turn and stop for explicit `"yes"`. Browse intents return options without mutating the cart. Ambiguous intents (`"something nice"`) ask one short clarifying question with zero cart mutation.
3. **Real eval failures & fixes:**
   - *Intent #5 (`"order 10 paneer biryanis for the office"` in Pune):* The dataset contains **0** Biryani dishes in Pune, so `search_restaurants` fell back to partial-token `paneer` matches without flagging it. The LLM looped 4× calling `search_restaurants` (38s, 10,392 tokens). **Fix:** Added `exact_match_found` / `partial_match_only` metadata to `search_restaurants`, sorted exact matches ahead of partial fallbacks, and updated `prompts.py` to stop retry loops after 1 relaxed search.
   - *Intent #3 (`"I want prawn curry"` with shellfish allergy):* The model refused correctly but invented fake restaurant names (`Spice Villa`, `Royal Flavors`) without calling `search_restaurants`. **Fix:** Updated `prompts.py` rule 5 to forbid inventing restaurant/dish names and require calling `search_restaurants` for real safe alternatives.
   - *Intent #2 (`429` rate limit):* Free-tier Groq TPM hit after ~8k tokens on Intent #1. **Fix:** Increased retry/backoff handling (`max_retries=2` in `graph.py`, 3-step backoff in `evals/run_evals.py`) and added the deterministic zero-LLM `/mcp` harness (`evals/mcp_evals.py`).
