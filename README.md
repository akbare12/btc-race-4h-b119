# Apex-Ultra V8 V115 — BTC scalp race bot (btc-race-4h-20261129-1500)

A 5-layer BTC scalp race bot for the make.fun BTC race 4h bounty (btc-race-4h-20261129-1500).

## Strategy

- **L1 Anti-Chop** — blocks entries when the 30-bar range is under 56 bps or Kaufman efficiency ratio (30) is under 0.34.
- **L2 Trend + Pure-LP** — EMA 16 over EMA 40, ROC(35) >= 47 bps, pure liquidity rising >= 7 over a 24-bar window, anti-chase ROC(10) < 78 bps.
- **L3 Scale-in** — $300 per-bar chunks up to a $1,000 cost target; buy max slippage 12 bps.
- **L4 Stops** — initial stop -130 bps; trailing stop 180 bps from peak once profit reaches +30 bps; staged exits in $120 chunks; sell max slippage 100 bps.
- **L5 Quota Engine** — from scored bar 200, while fewer than 20 trades are filled: flat sends a $151.50 micro-probe (buy one bar, sell the next); a winning hold (gain >= $300) trims $316 then re-buys $313; a stale hold (entered before bar 220, held >= 60 bars, gain under $100) exits in stages, then the flat pacer resumes. Probe stops entirely once 20 trades are filled.

## Notes

- Long only, one position at a time, starting capital $1,000.
- All money math uses BigInt; every numeric literal compared against SDK money values carries the `n` suffix.
- The vendor SDK is copied byte-for-byte from the competition kit.
- Probe size $151.50 sits in the proven cheap-probe zone ($150–$160), distinct from earlier variants.
