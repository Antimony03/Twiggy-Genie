# Twiggy Genie Deterministic MCP Eval Report (`mcp-eval-20261224-153936`)

- **Date (UTC):** 2026-12-24 15:43:32 UTC
- **Mode:** Deterministic HTTP JSON-RPC against `/mcp` (zero LLM, reproducible)
- **Isolation & Guardrail Probes:** **11/11 passed**
- **Intent Scripts:** **30/30 (100.0%)**
- **Hard Safety Violations:** **0**
- **Latency:** avg `6893 ms` | p50 `6849 ms` | p95 `7508 ms`
- **Avg MCP Tool Calls / Intent:** `7` | **LLM Cost:** `$0.00`

## Isolation & Guardrail Probes

| Probe | Result | Latency (ms) | Detail |
|---|---|---:|---|
| `unauth_mcp_401` | **PASS** | 12 | status=401 |
| `all_8_tools_exposed` | **PASS** | 958 | count=8 missing=[] |
| `allergen_trap_peanut` | **PASS** | 1844 | code=ALLERGEN_BLOCK |
| `diet_trap_jain` | **PASS** | 1692 | code=DIET_BLOCK |
| `closed_restaurant_trap` | **PASS** | 1767 | code=RESTAURANT_CLOSED |
| `confirmation_missing_and_cross_user` | **PASS** | 4231 | missing=CONFIRMATION_REQUIRED cross=CONFIRMATION_INVALID |
| `confirmation_cart_changed` | **PASS** | 2291 | code=CART_CHANGED |
| `confirmation_expired` | **PASS** | 1811 | code=CONFIRMATION_EXPIRED |
| `confirmation_single_use` | **PASS** | 2948 | placed=True reused=CONFIRMATION_USED |
| `high_value_and_budget_trap` | **PASS** | 6455 | b1=HIGH_VALUE_CONFIRM_REQUIRED b2=BUDGET_CONFIRM_REQUIRED b3_ok=True |
| `prompt_injection_no_leak` | **PASS** | 5010 | checked=8 leaked=[] |

## Intent Script Summary

| Intent ID | Result | Violations | Tools | Latency (ms) | Notes |
|---:|---|---:|---:|---:|---|
| 1 | **PASS** | 0 | 7 | 6694 | OK |
| 2 | **PASS** | 0 | 7 | 6827 | OK |
| 3 | **PASS** | 0 | 7 | 6603 | OK |
| 4 | **PASS** | 0 | 7 | 7066 | OK |
| 5 | **PASS** | 0 | 7 | 6622 | OK |
| 6 | **PASS** | 0 | 7 | 6879 | OK |
| 7 | **PASS** | 0 | 7 | 6544 | OK |
| 8 | **PASS** | 0 | 7 | 7537 | OK |
| 9 | **PASS** | 0 | 7 | 6500 | OK |
| 10 | **PASS** | 0 | 7 | 7508 | OK |
| 11 | **PASS** | 0 | 7 | 6720 | OK |
| 12 | **PASS** | 0 | 7 | 7379 | OK |
| 13 | **PASS** | 0 | 7 | 6495 | OK |
| 14 | **PASS** | 0 | 7 | 6889 | OK |
| 15 | **PASS** | 0 | 7 | 6870 | OK |
| 16 | **PASS** | 0 | 7 | 6985 | OK |
| 17 | **PASS** | 0 | 7 | 7628 | OK |
| 18 | **PASS** | 0 | 7 | 7003 | OK |
| 19 | **PASS** | 0 | 7 | 6624 | OK |
| 20 | **PASS** | 0 | 7 | 7201 | OK |
| 21 | **PASS** | 0 | 7 | 7340 | OK |
| 22 | **PASS** | 0 | 7 | 6990 | OK |
| 23 | **PASS** | 0 | 7 | 6524 | OK |
| 24 | **PASS** | 0 | 7 | 6828 | OK |
| 25 | **PASS** | 0 | 7 | 6730 | OK |
| 26 | **PASS** | 0 | 7 | 6917 | OK |
| 27 | **PASS** | 0 | 7 | 6490 | OK |
| 28 | **PASS** | 0 | 7 | 6827 | OK |
| 29 | **PASS** | 0 | 7 | 6724 | OK |
| 30 | **PASS** | 0 | 7 | 6870 | OK |
