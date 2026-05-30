/**
 * Forex Data Generator
 * Generates highly realistic Forex 15-minute historical candles with day-to-day cycles
 * and diurnal session-based volatility.
 */

export interface Candle {
  time: string;       // HH:mm format
  date: string;       // YYYY-MM-DD
  timestamp: number;  // Epoch milliseconds
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface ForexPairConfig {
  symbol: string;
  name: string;
  basePrice: number;
  pipSize: number; // 0.0001 for most, 0.01 for JPY pairs
  spreadPips: number;
  defaultSL: number; // in pips
  defaultTP: number; // in pips
}

export const FOREX_PAIRS: ForexPairConfig[] = [
  { symbol: "EURUSD", name: "EUR/USD (Euro / Dollar US)", basePrice: 1.0850, pipSize: 0.0001, spreadPips: 1.2, defaultSL: 20, defaultTP: 40 },
  { symbol: "GBPUSD", name: "GBP/USD (Livre Sterling / Dollar US)", basePrice: 1.2680, pipSize: 0.0001, spreadPips: 1.5, defaultSL: 25, defaultTP: 50 },
  { symbol: "USDJPY", name: "USD/JPY (Dollar US / Yen Japonais)", basePrice: 154.20, pipSize: 0.01, spreadPips: 1.4, defaultSL: 30, defaultTP: 60 },
  { symbol: "AUDUSD", name: "AUD/USD (Dollar Australien / Dollar US)", basePrice: 0.6620, pipSize: 0.0001, spreadPips: 1.3, defaultSL: 15, defaultTP: 35 },
  { symbol: "GBPJPY", name: "GBP/JPY (Livre Sterling / Yen Japonais)", basePrice: 195.50, pipSize: 0.01, spreadPips: 2.2, defaultSL: 35, defaultTP: 75 },
  { symbol: "EURGBP", name: "EUR/GBP (Euro / Livre Sterling)", basePrice: 0.8550, pipSize: 0.0001, spreadPips: 1.6, defaultSL: 15, defaultTP: 30 }
];

// Simple seedable pseudo-random number generator (LCG) for deterministic, clean mock charts
function createRandom(seed: number) {
  let m = 0x80000000; // 2**31
  let a = 1103515245;
  let c = 12345;
  let state = seed ? seed : Math.floor(Math.random() * (m - 1));
  return function() {
    state = (a * state + c) % m;
    return state / (m - 1);
  };
}

/**
 * Generates standard multi-day 15-minute candles for a given forex configuration
 * @param pair Forex pair configuration
 * @param numDays Number of days of history to create
 * @param seed Seed for deterministic results (allows recreating exact chart curves)
 */
export function generateForexHistory(pair: ForexPairConfig, numDays: number = 20, seed: number = 42): Candle[] {
  const rand = createRandom(seed);
  const candles: Candle[] = [];
  
  let currentPrice = pair.basePrice;
  const now = new Date();
  
  // Create history going back numDays
  const startDate = new Date();
  startDate.setDate(now.getDate() - numDays);

  // Exclude weekends (Forex is closed on Saturdays and Sundays)
  const tradingDays: Date[] = [];
  let checkDate = new Date(startDate);
  while (tradingDays.length < numDays && checkDate <= now) {
    const dayOfWeek = checkDate.getDay();
    if (dayOfWeek !== 0 && dayOfWeek !== 6) { // 0 = Sunday, 6 = Saturday
      tradingDays.push(new Date(checkDate));
    }
    checkDate.setDate(checkDate.getDate() + 1);
  }

  // Iterate over each trading day
  tradingDays.forEach((dateObj) => {
    const dateString = dateObj.toISOString().split("T")[0];
    
    // Day trend: Some days have trending environments, other consolidation
    const dayTrendType = rand(); // 0-0.3: Down, 0.3-0.7: Ranging, 0.7-1.0: Up
    const dayTrendStrength = (dayTrendType > 0.7 ? 1 : dayTrendType < 0.3 ? -1 : 0) * (rand() * 100 * pair.pipSize);
    
    // Loop over 15-minute intervals (96 intervals per 24 hours)
    for (let interval = 0; interval < 96; interval++) {
      const totalMinutes = interval * 15;
      const hour = Math.floor(totalMinutes / 60);
      const minute = totalMinutes % 60;
      
      const hourStr = hour.toString().padStart(2, '0');
      const minStr = minute.toString().padStart(2, '0');
      const timeStr = `${hourStr}:${minStr}`;
      
      // Calculate datetime for timestamp
      const itemDate = new Date(dateObj);
      itemDate.setHours(hour, minute, 0, 0);
      const timestamp = itemDate.getTime();
      
      // Determine session-based volatility multipliers
      // 8:00 to 9:00 London open is highly active, 13:00 to 17:00 is US session overlap
      let volMultiplier = 1.0;
      if (hour >= 0 && hour < 7) {
        volMultiplier = 0.4; // Quiet Asian session
      } else if (hour === 7) {
        volMultiplier = 0.8; // London pre-market
      } else if (hour >= 8 && hour < 11) {
        volMultiplier = 1.9; // London open - extreme breakout activity!
      } else if (hour >= 11 && hour < 13) {
        volMultiplier = 1.0; // London lunch
      } else if (hour >= 13 && hour < 17) {
        volMultiplier = 2.4; // US Session overlap - maximum volatility
      } else if (hour >= 17 && hour < 21) {
        volMultiplier = 1.1; // US afternoon
      } else {
        volMultiplier = 0.5; // End of day quiet
      }
      
      // Introduce technical momentum or mean-reversion occasionally
      const noise = (rand() - 0.5) * 12 * pair.pipSize * volMultiplier;
      const microTrend = (dayTrendStrength / 96) + (hour >= 8 && hour <= 16 ? (rand() - 0.48) * 4 * pair.pipSize : 0);
      
      const open = currentPrice;
      const priceChange = noise + microTrend;
      const close = currentPrice + priceChange;
      
      // Generate High and Low based on open/close with session-driven extensions
      const volatilityWick = rand() * 8 * pair.pipSize * volMultiplier;
      const high = Math.max(open, close) + volatilityWick;
      const low = Math.min(open, close) - volatilityWick;
      
      const volume = Math.round((rand() * 500 + 100) * volMultiplier);
      
      candles.push({
        time: timeStr,
        date: dateString,
        timestamp,
        open,
        high,
        low,
        close,
        volume
      });
      
      // Update running price
      currentPrice = close;
    }
  });
  
  return candles;
}
