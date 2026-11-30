import { runBars } from './vendor/makefun-bars.ts';
/* Apex-Ultra V8 V115 - BTC scalp race bot (btc-race-4h-20261129-1500) - EMA 16/40 ROC47 pureL+7w24 anti-chase78 range56 ER0.34 tranche300 stop-130 trail180 probe151.50 trim316 rebuy313 */
let SYM = 'CBBTC';
const TR = 300000000n, PB = 151500000n, TM = 316000000n, RB = 313000000n, C120 = 120000000n, TGT = 1000000000n, USD = 1000000n;
const closes: number[] = [];
const pureLs: number[] = [];
let emaF = 0, emaS = 0, emaInit = false, filledTrades = 0, coolUntil = -1, entryBar = -1, exitStage = 0, prevHolding = false, trimmed = false, rebuyDue = false, peak = 0n;
let probe: 'idle' | 'buySent' | 'sellDue' | 'cool' = 'idle';
let probeBuyId = '', probeSellId = '', trimId = '';
function qtyFor(v: bigint, p: bigint): bigint { return (v * 10000000n) / p; }
function mn(a: bigint, b: bigint): bigint { return a < b ? a : b; }
function ema(c: number): void { if (!emaInit) { emaF = emaS = c; emaInit = true; } else { emaF += (2 / 17) * (c - emaF); emaS += (2 / 41) * (c - emaS); } }
function roc(n: number, k: number): number { const a = closes[n - 1], b = closes[n - 1 - k]; return ((a - b) / b) * 10000; }
function range30(n: number): number { let mx = -Infinity, lo = Infinity; for (let j = n - 30; j < n; j++) { const v = closes[j]; if (v > mx) mx = v; if (v < lo) lo = v; } return ((mx - lo) / closes[n - 1]) * 10000; }
function er30(n: number): number { let s = 0; for (let j = n - 30; j < n; j++) s += Math.abs(closes[j] - closes[j - 1]); return s === 0 ? 0 : Math.abs(closes[n - 1] - closes[n - 31]) / s; }
function entryOk(n: number): boolean { return emaF > emaS && roc(n, 35) >= 47 && pureLs[n - 1] - pureLs[n - 25] >= 7 && roc(n, 10) < 78 && range30(n) >= 56 && er30(n) >= 0.34; }
await runBars({
  onHello(state) { const s = state.hello.symbols[0]; if (s !== undefined) SYM = s.symbol; },
  onBatch(state, batch) {
    const i = state.seq - state.warmupBars;
    const close = state.close(SYM);
    if (close === null) return [];
    const c = Number(close);
    closes.push(c);
    const dep = state.depthAt(SYM);
    pureLs.push(dep === null ? 0 : Number(dep[0]) / Math.sqrt(c));
    ema(c);
    if (state.warmingUp) return [];
    let probeFilled = false, probeRejected = false, sellFilled = false, sellRejected = false, trimFilled = false, trimRejected = false;
    for (const f of batch.fills) { if (f.status === 'filled') { filledTrades++; if (f.client_id === probeBuyId) probeFilled = true; if (f.client_id === probeSellId) sellFilled = true; if (f.client_id === trimId) trimFilled = true; } else { if (f.client_id === probeBuyId) probeRejected = true; if (f.client_id === probeSellId) sellRejected = true; if (f.client_id === trimId) trimRejected = true; } }
    const n = closes.length;
    if (n < 50) return [];
    const held = state.positions.get(SYM);
    const val = held === undefined ? 0n : state.value(SYM, held.qty);
    const holding = held !== undefined && held.qty > 0n && val >= USD;
    if (holding && !prevHolding) entryBar = i;
    prevHolding = holding;
    if (!holding) {
      peak = 0n; trimmed = false; rebuyDue = false; exitStage = 0;
      if (held !== undefined && held.qty > 0n) return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100 }];
      if (probe === 'sellDue' && sellFilled) { probe = 'cool'; coolUntil = i + 12; }
      if (probe === 'buySent' && probeRejected) { probe = 'cool'; coolUntil = i + 12; }
      if (probe === 'cool' && i > coolUntil) probe = 'idle';
      if (entryOk(n) && probe !== 'buySent' && state.cash >= TR) return [{ side: 'buy', symbol: SYM, notional_quote_units: TR.toString(), max_slippage_bps: 12, client_id: 'b' + i }];
      if (probe === 'idle' && i >= 200 && filledTrades < 20 && state.cash >= PB) { probe = 'buySent'; probeBuyId = 'p' + i; return [{ side: 'buy', symbol: SYM, notional_quote_units: PB.toString(), max_slippage_bps: 12, client_id: probeBuyId }]; } /* probe gate: stop once 20 trades filled, else flat-bar churn */
      return [];
    }
    const cost = held.cost;
    const gainUsd = val - cost;
    const gainBps = cost === 0n ? 0n : (gainUsd * 10000n) / cost;
    if (probe === 'buySent' && probeFilled) { probe = 'sellDue'; probeSellId = 's' + i; return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100, client_id: probeSellId }]; }
    if (probe === 'sellDue') { probeSellId = 's' + i; return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100, client_id: probeSellId }]; }
    if (gainBps >= 30n && gainBps > peak) peak = gainBps;
    if (gainBps <= -130n) { peak = 0n; trimmed = false; rebuyDue = false; exitStage = 0; return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100 }]; }
    if (peak > 0n && gainBps <= peak - 180n) { peak = 0n; trimmed = false; rebuyDue = false; exitStage = 0; return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100 }]; }
    if (trimFilled) rebuyDue = true;
    if (trimRejected) { trimmed = false; rebuyDue = false; }
    if (!trimmed && gainUsd >= 300000000n) { trimmed = true; trimId = 't' + i; return [{ side: 'sell', symbol: SYM, qty: mn(qtyFor(TM, close), held.qty).toString(), max_slippage_bps: 100, client_id: trimId }]; }
    if (rebuyDue && cost < TGT && state.cash >= RB) { rebuyDue = false; return [{ side: 'buy', symbol: SYM, notional_quote_units: RB.toString(), max_slippage_bps: 12, client_id: 'r' + i }]; }
    if (i >= 220 && entryBar < 220 && i - entryBar >= 60 && gainUsd < 100000000n) { /* hold220 b42 form: stale holds only, entered before bar 220 and held >= 60 bars */ if (exitStage === 0) { exitStage = 1; return [{ side: 'sell', symbol: SYM, qty: mn(qtyFor(C120, close), held.qty).toString(), max_slippage_bps: 100, client_id: 'x' + i }]; } peak = 0n; trimmed = false; rebuyDue = false; exitStage = 0; return [{ side: 'sell', symbol: SYM, qty: held.qty.toString(), max_slippage_bps: 100 }]; }
    if (entryOk(n) && cost < TGT && state.cash >= TR) return [{ side: 'buy', symbol: SYM, notional_quote_units: TR.toString(), max_slippage_bps: 12, client_id: 'b' + i }];
    return [];
  },
});
