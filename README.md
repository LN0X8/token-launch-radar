# Token Launch Radar (token-radar-01)

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/LN0X8/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/LN0X8/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

A comps-calibrated token launch radar for the make.fun bounty. It ingests a sealed DefiLlama protocol snapshot, identifies pre-token protocols, and ranks them by an objective, snapshot-derived implied valuation model, complete with concrete farm plans and an interactive web dashboard.

## The Model
- **Comps Valuation:** Peer multiples derived from live-token protocol market cap / TVL ratios by category (excluding CEX). Shrunk toward the global median via Bayesian shrinkage ($n \ge 3$). Categories with fewer than 3 live peers fall back to the global median.
- **Adjustments:** 
  - Growth multiplier: 7-day TVL change clamped between -60% and +120% (0.5 weight).
  - Maturity multiplier: Age since listing vs. as-of date (up to 3 years).
  - Breadth multiplier: Chain count factor (up to 1.15x for 4+ chains).
- **Implied Value:** `max(1, round(tvl_usd * multiple * growthMult * maturityMult * breadthMult))` capped at $100T.

## Repository Contents
- `main.ts`: Entrypoint script (Node 22, standard library only) for parsing snapshots, running the model, validating constraints, and building the dossier.
- `lib/model.ts`: Core valuation engine, comps calculation, board builder, and farm plan generator.
- `dashboard/`: Static web dashboard (`index.html`, `app.css`, `app.js`) with sorting, filtering, detail drawers, and inline SVG charts.
- `screenshots/`: Three 1440x900 headless Chrome captures (`1-board.png`, `2-detail.png`, `3-filtered.png`).

## Running
```bash
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input /path/to/snapshot.json
```

## Results
- **Board Size:** 226 rows scored (all 40 watchlist protocols covered + 186 early pre-token protocols).
- **Top 5 Protocols:**
  1. Steakhouse Financial ($615.2M implied)
  2. Gauntlet ($366.4M implied)
  3. Veda ($352.3M implied)
  4. USDD ($195.4M implied)
  5. Upshift ($126.4M implied)

## Pipeline Architecture and Board Construction
The ranking board is compiled through a deterministic computational pipeline that evaluates pre-token projects against real-world market benchmarks.

### Snapshot Input & Isolation
Execution initiates with the ingestion of a sealed DefiLlama snapshot file. The parser separates active tokens from candidate protocols, ensuring that only pre-token candidates and designated watchlist entries are evaluated for prospective valuation.

### Category Multiples & Shrinkage
Baseline valuation multiples are derived directly from live-token peers operating within identical categories. Market capitalization to TVL ratios are computed and adjusted using Bayesian shrinkage toward the global median, ensuring robust statistical stability even when sector sample sizes are sparse.

### Adjustment Multipliers
Implied valuations are further refined using three distinct scaling factors:
- **Growth Multiplier:** Measures short-term TVL velocity and weekly momentum trends.
- **Maturity Multiplier:** Rewards protocols with sustained operational history over time.
- **Breadth Multiplier:** Scales valuation upward based on multi-chain deployment footprint.

### Farm Plan Synthesis & Local Execution
For every ranked protocol, the valuation engine synthesizes a concrete six-step farming strategy tailored to its underlying metrics and sector dynamics. Developers and researchers can easily reproduce these results locally by passing a target snapshot input path to the Node 22 entry script.

## How to Read and Interpret the Board
Navigating the radar successfully requires understanding both the analytical power and the inherent boundaries of quantitative market models.

### What Implied Value Means (and Doesn't Mean)
Implied value reflects a relative, peer-calibrated estimate of protocol worth derived from TVL and category multiples. It serves as a comparative market benchmark rather than a token price prediction, venture valuation, or guarantee of financial returns.

### Pre-Token vs. Live-Token Separation
Pre-token protocols lack public market capitalizations. Ranking them separately from live-token peers ensures that early-stage candidates are benchmarked accurately without distorting established market baselines.

### Proper Use of Farm Plans
The generated six-step roadmaps provide structured, practical blueprints for community engagement, integration milestones, and liquidity positioning, rather than rigid trading instructions.

### Limits of Snapshot Estimates
Estimates are inherently constrained by point-in-time data. They cannot account for fluid off-chain governance shifts, sudden macroeconomic liquidity shocks, or unforeseen smart contract vulnerabilities.
