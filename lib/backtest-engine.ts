import { Candle, ForexPairConfig } from "./forex-data";

export interface Trade {
  id: string;
  date: string;
  type: "BUY" | "SELL";
  entryTime: string; // HH:mm
  entryPrice: number;
  exitTime: string; // HH:mm
  exitPrice: number;
  pips: number;
  result: "TP" | "SL" | "EOD"; // Take Profit, Stop Loss, End Of Day
  profitPercent: number;
}

export interface BacktestMetrics {
  totalTrades: number;
  winRate: number; // in %
  winningTrades: number;
  losingTrades: number;
  netPips: number;
  profitFactor: number;
  maxDrawdownPips: number;
  initialBalance: number;
  finalBalance: number;
  profitPercent: number;
}

export interface IndicatorData {
  sma?: number[];
  ema?: number[];
  rsi?: number[];
  atr?: number[];
  bbUpper?: number[];
  bbMiddle?: number[];
  bbLower?: number[];
}

export interface TechnicalIndicatorConfig {
  smaEnabled: boolean;
  smaPeriod: number;
  rsiEnabled: boolean;
  rsiPeriod: number;
  atrEnabled: boolean;
  atrPeriod: number;
  bbEnabled: boolean;
  bbPeriod: number;
  bbStdDev: number;
}

/**
 * Calculates Simple Moving Average (SMA)
 */
export function calculateSMA(data: number[], period: number): number[] {
  const sma: number[] = new Array(data.length).fill(0);
  for (let i = 0; i < data.length; i++) {
    if (i < period - 1) {
      sma[i] = data[i]; // Not enough data
      continue;
    }
    let sum = 0;
    for (let j = 0; j < period; j++) {
      sum += data[i - j];
    }
    sma[i] = sum / period;
  }
  return sma;
}

/**
 * Calculates Exponential Moving Average (EMA)
 */
export function calculateEMA(data: number[], period: number): number[] {
  const ema: number[] = new Array(data.length).fill(0);
  if (data.length === 0) return ema;
  
  const k = 2 / (period + 1);
  ema[0] = data[0];
  
  for (let i = 1; i < data.length; i++) {
    ema[i] = data[i] * k + ema[i - 1] * (1 - k);
  }
  return ema;
}

/**
 * Calculates Relative Strength Index (RSI)
 */
export function calculateRSI(closes: number[], period: number): number[] {
  const rsi: number[] = new Array(closes.length).fill(50);
  if (closes.length < period) return rsi;

  let gains = 0;
  let losses = 0;

  // First period
  for (let i = 1; i <= period; i++) {
    const diff = closes[i] - closes[i - 1];
    if (diff > 0) gains += diff;
    else losses -= diff;
  }

  let avgGain = gains / period;
  let avgLoss = losses / period;
  rsi[period] = avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));

  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes[i] - closes[i - 1];
    let gain = 0;
    let loss = 0;
    if (diff > 0) gain = diff;
    else loss = -diff;

    avgGain = (avgGain * (period - 1) + gain) / period;
    avgLoss = (avgLoss * (period - 1) + loss) / period;

    rsi[i] = avgLoss === 0 ? 100 : 100 - (100 / (1 + (avgGain / avgLoss)));
  }

  return rsi;
}

/**
 * Calculates Average True Range (ATR)
 */
export function calculateATR(candles: Candle[], period: number): number[] {
  const atr: number[] = new Array(candles.length).fill(0);
  if (candles.length === 0) return atr;

  const tr: number[] = new Array(candles.length).fill(0);
  tr[0] = candles[0].high - candles[0].low;

  for (let i = 1; i < candles.length; i++) {
    const double1 = candles[i].high - candles[i].low;
    const double2 = Math.abs(candles[i].high - candles[i - 1].close);
    const double3 = Math.abs(candles[i].low - candles[i - 1].close);
    tr[i] = Math.max(double1, double2, double3);
  }

  // Initial ATR
  let sum = 0;
  for (let i = 0; i < period; i++) {
    sum += tr[i];
  }
  atr[period - 1] = sum / period;

  for (let i = period; i < candles.length; i++) {
    atr[i] = (atr[i - 1] * (period - 1) + tr[i]) / period;
  }

  // Fill initial blanks nicely
  for (let i = 0; i < period - 1; i++) {
    atr[i] = tr[i];
  }

  return atr;
}

/**
 * Calculates Bollinger Bands (BB)
 */
export function calculateBollingerBands(closes: number[], period: number, stdDev: number) {
  const upper: number[] = new Array(closes.length).fill(0);
  const middle: number[] = new Array(closes.length).fill(0);
  const lower: number[] = new Array(closes.length).fill(0);

  const sma = calculateSMA(closes, period);

  for (let i = 0; i < closes.length; i++) {
    if (i < period - 1) {
      middle[i] = closes[i];
      upper[i] = closes[i];
      lower[i] = closes[i];
      continue;
    }

    let sumSqDiff = 0;
    const mean = sma[i];
    for (let j = 0; j < period; j++) {
      sumSqDiff += Math.pow(closes[i - j] - mean, 2);
    }
    const variance = sumSqDiff / period;
    const sd = Math.sqrt(variance);

    middle[i] = mean;
    upper[i] = mean + stdDev * sd;
    lower[i] = mean - stdDev * sd;
  }

  return { upper, middle, lower };
}

/**
 * Runs the London Breakout backtesting strategy
 */
export function runBreakoutBacktest(
  candles: Candle[],
  pair: ForexPairConfig,
  breakoutPips: number, // e.g. 5 pips
  stopLossPips: number, // SL in pips
  takeProfitPips: number, // TP in pips
  maxTradesPerDay: number = 1,
  strategyMode: "breakout" | "fade" = "breakout",
  minRangePips: number = 15,
  maxRangePips: number = 50
): { trades: Trade[]; metrics: BacktestMetrics; dailyRanges: Record<string, { high: number; low: number; breakUp: number; breakDown: number; isSkipped?: boolean; skipReason?: string }> } {
  const trades: Trade[] = [];
  
  // Group candles by date
  const candlesByDate: Record<string, Candle[]> = {};
  candles.forEach((c) => {
    if (!candlesByDate[c.date]) {
      candlesByDate[c.date] = [];
    }
    candlesByDate[c.date].push(c);
  });

  const dailyRanges: Record<string, { high: number; low: number; breakUp: number; breakDown: number; isSkipped?: boolean; skipReason?: string }> = {};
  
  let balance = 10000; // Starting virtual balance
  const pipMultiplier = pair.pipSize;
  const breakPriceOffset = breakoutPips * pipMultiplier;
  const slOffset = stopLossPips * pipMultiplier;
  const tpOffset = takeProfitPips * pipMultiplier;

  // Process day by day
  Object.keys(candlesByDate).sort().forEach((date) => {
    const dayCandles = candlesByDate[date].sort((a, b) => a.timestamp - b.timestamp);
    
    // 1. Identify 08:00 to 09:00 candles
    const referenceCandles = dayCandles.filter((c) => {
      const h = parseInt(c.time.split(":")[0], 10);
      return h === 8; // On 15M candles this will match 08:00, 08:15, 08:30, 08:45
    });

    if (referenceCandles.length === 0) return;

    // Find session High and Low of this 1 hr bracket
    const sessionHigh = Math.max(...referenceCandles.map((c) => c.high));
    const sessionLow = Math.min(...referenceCandles.map((c) => c.low));
    
    const buyTriggerPrice = sessionHigh + breakPriceOffset;
    const sellTriggerPrice = sessionLow - breakPriceOffset;
    
    const sessionRangePips = (sessionHigh - sessionLow) / pipMultiplier;
    const isRangeTooNarrow = sessionRangePips < minRangePips;
    const isRangeTooWide = sessionRangePips > maxRangePips;
    const isTradingAllowedToday = !isRangeTooNarrow && !isRangeTooWide;

    dailyRanges[date] = {
      high: sessionHigh,
      low: sessionLow,
      breakUp: buyTriggerPrice,
      breakDown: sellTriggerPrice,
      isSkipped: !isTradingAllowedToday,
      skipReason: isRangeTooNarrow 
        ? `Range trop faible (${sessionRangePips.toFixed(1)} pips < ${minRangePips} pips)`
        : isRangeTooWide 
        ? `Range trop fort (${sessionRangePips.toFixed(1)} pips > ${maxRangePips} pips)`
        : undefined
    };

    // 2. Scan subsequent candles for breakout triggers (from 09:00 onwards)
    const tradingCandles = dayCandles.filter((c) => {
      const h = parseInt(c.time.split(":")[0], 10);
      return h >= 9; // After 09:00 London time
    });

    let tradesToday = 0;
    let activePosition: {
      type: "BUY" | "SELL";
      entryPrice: number;
      entryTime: string;
      sl: number;
      tp: number;
    } | null = null;

    for (let i = 0; i < tradingCandles.length; i++) {
      const c = tradingCandles[i];

      // If we have an active position, monitor it for SL or TP hits
      if (activePosition) {
        if (activePosition.type === "BUY") {
          // Check if TP is hit
          if (c.high >= activePosition.tp) {
            const pipGain = (activePosition.tp - activePosition.entryPrice) / pipMultiplier;
            trades.push({
              id: `${date}_BUY`,
              date,
              type: "BUY",
              entryTime: activePosition.entryTime,
              entryPrice: activePosition.entryPrice,
              exitTime: c.time,
              exitPrice: activePosition.tp,
              pips: pipGain,
              result: "TP",
              profitPercent: (pipGain * pipMultiplier / activePosition.entryPrice) * 100
            });
            activePosition = null;
          }
          // Else check if SL is hit
          else if (c.low <= activePosition.sl) {
            const pipLoss = (activePosition.sl - activePosition.entryPrice) / pipMultiplier;
            trades.push({
              id: `${date}_BUY`,
              date,
              type: "BUY",
              entryTime: activePosition.entryTime,
              entryPrice: activePosition.entryPrice,
              exitTime: c.time,
              exitPrice: activePosition.sl,
              pips: pipLoss,
              result: "SL",
              profitPercent: (pipLoss * pipMultiplier / activePosition.entryPrice) * 100
            });
            activePosition = null;
          }
        } else { // SELL position
          // Check if TP is hit (lower price is win for sell)
          if (c.low <= activePosition.tp) {
            const pipGain = (activePosition.entryPrice - activePosition.tp) / pipMultiplier;
            trades.push({
              id: `${date}_SELL`,
              date,
              type: "SELL",
              entryTime: activePosition.entryTime,
              entryPrice: activePosition.entryPrice,
              exitTime: c.time,
              exitPrice: activePosition.tp,
              pips: pipGain,
              result: "TP",
              profitPercent: (pipGain * pipMultiplier / activePosition.entryPrice) * 100
            });
            activePosition = null;
          }
          // Else check if SL is hit (higher price is loss for sell)
          else if (c.high >= activePosition.sl) {
            const pipLoss = (activePosition.entryPrice - activePosition.sl) / pipMultiplier;
            trades.push({
              id: `${date}_SELL`,
              date,
              type: "SELL",
              entryTime: activePosition.entryTime,
              entryPrice: activePosition.entryPrice,
              exitTime: c.time,
              exitPrice: activePosition.sl,
              pips: pipLoss,
              result: "SL",
              profitPercent: (pipLoss * pipMultiplier / activePosition.entryPrice) * 100
            });
            activePosition = null;
          }
        }

        // End of day squaring (close position at final candle of the day if still open)
        if (activePosition && i === tradingCandles.length - 1) {
          const exitPrice = c.close;
          let pipsDone = 0;
          if (activePosition.type === "BUY") {
            pipsDone = (exitPrice - activePosition.entryPrice) / pipMultiplier;
          } else {
            pipsDone = (activePosition.entryPrice - exitPrice) / pipMultiplier;
          }

          trades.push({
            id: `${date}_${activePosition.type}_EOD`,
            date,
            type: activePosition.type,
            entryTime: activePosition.entryTime,
            entryPrice: activePosition.entryPrice,
            exitTime: c.time,
            exitPrice,
            pips: pipsDone,
            result: "EOD",
            profitPercent: (pipsDone * pipMultiplier / activePosition.entryPrice) * 100
          });
          activePosition = null;
        }
      } 
      
      // If NO active position, check for a trigger to open one!
      else if (isTradingAllowedToday && tradesToday < maxTradesPerDay) {
        if (strategyMode === "breakout") {
          // Breakout High? (Confirmed M15 Candle Close above trigger bounds)
          if (c.close >= buyTriggerPrice && (i === 0 || tradingCandles[i - 1].close < buyTriggerPrice)) {
            activePosition = {
              type: "BUY",
              entryPrice: c.close, // enter at confirmed close
              entryTime: c.time,
              sl: c.close - slOffset,
              tp: c.close + tpOffset
            };
            tradesToday++;
          }
          // Breakout Low? (Confirmed M15 Candle Close below trigger bounds)
          else if (c.close <= sellTriggerPrice && (i === 0 || tradingCandles[i - 1].close > sellTriggerPrice)) {
            activePosition = {
              type: "SELL",
              entryPrice: c.close, // enter at confirmed close
              entryTime: c.time,
              sl: c.close + slOffset,
              tp: c.close - tpOffset
            };
            tradesToday++;
          }
        } else if (strategyMode === "fade") {
          // FADE STRATEGY (Contre-tendance / Reversal):
          // If a candle spiked above trigger bounds, but closed back INSIDE the bounds - representing false breakout
          if (c.high >= buyTriggerPrice && c.close < sessionHigh && (i === 0 || tradingCandles[i - 1].high < buyTriggerPrice)) {
            activePosition = {
              type: "SELL", // Counter-trend order
              entryPrice: c.close, // enter short on failed breakout close
              entryTime: c.time,
              sl: c.close + slOffset,
              tp: c.close - tpOffset
            };
            tradesToday++;
          }
          // If a candle spiked below trigger bounds, but closed back INSIDE the bounds
          else if (c.low <= sellTriggerPrice && c.close > sessionLow && (i === 0 || tradingCandles[i - 1].low > sellTriggerPrice)) {
            activePosition = {
              type: "BUY", // Counter-trend order
              entryPrice: c.close, // enter long on failed breakout close
              entryTime: c.time,
              sl: c.close - slOffset,
              tp: c.close + tpOffset
            };
            tradesToday++;
          }
        }
      }
    }
  });

  // 3. Compute Metrics
  const totalTrades = trades.length;
  const winningTrades = trades.filter((t) => t.pips > 0).length;
  const losingTrades = totalTrades - winningTrades;
  const winRate = totalTrades > 0 ? (winningTrades / totalTrades) * 100 : 0;
  
  const netPips = trades.reduce((sum, t) => sum + t.pips, 0);
  
  let grossProfitPips = trades.filter((t) => t.pips > 0).reduce((sum, t) => sum + t.pips, 0);
  let grossLossPips = Math.abs(trades.filter((t) => t.pips < 0).reduce((sum, t) => sum + t.pips, 0));
  const profitFactor = grossLossPips > 0 ? grossProfitPips / grossLossPips : grossProfitPips > 0 ? 5 : 1;

  // Drawdown calculation in pips
  let runningPips = 0;
  let peakPips = 0;
  let maxDrawdownPips = 0;
  trades.forEach((t) => {
    runningPips += t.pips;
    if (runningPips > peakPips) {
      peakPips = runningPips;
    }
    const dd = peakPips - runningPips;
    if (dd > maxDrawdownPips) {
      maxDrawdownPips = dd;
    }
  });

  // Calculate USD balances based on standard position size (e.g., 0.1 lot = $10,000 size, so $1 per pip on EURUSD)
  // Let's assume standard risk: 1 pip = $10 virtual cash for simplicity and realistic feel
  const pipValueUSD = 10;
  const finalBalance = balance + netPips * pipValueUSD;
  const profitPercent = ((finalBalance - balance) / balance) * 100;

  return {
    trades,
    metrics: {
      totalTrades,
      winRate,
      winningTrades,
      losingTrades,
      netPips,
      profitFactor: parseFloat(profitFactor.toFixed(2)),
      maxDrawdownPips,
      initialBalance: balance,
      finalBalance,
      profitPercent
    },
    dailyRanges
  };
}
