# Token Launch Radar (token-radar-01)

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
