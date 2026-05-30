// Forex Data Cache Service
// Implements LRU caching for Forex data to avoid redundant generation

import { Candle } from "./forex-data";

interface ForexDataCacheEntry {
  candles: Candle[];
  timestamp: number;
  params: {
    pairSymbol: string;
    backtestDays: number;
    seed: number;
  };
}

// Interface for exported cache data (serializable)
interface ExportedCacheEntry {
  candles: Omit<Candle, "timestamp">[]; // Remove timestamp as it's not serializable in a useful way
  timestamp: number;
  params: {
    pairSymbol: string;
    backtestDays: number;
    seed: number;
  };
}

export class ForexDataCache {
  private cache: Map<string, ForexDataCacheEntry>;
  private maxSize: number;
  private hits: number;
  private misses: number;

  constructor(maxSize = 10) {
    this.cache = new Map();
    this.maxSize = maxSize;
    this.hits = 0;
    this.misses = 0;
  }

  get(pairSymbol: string, backtestDays: number, seed: number): Candle[] | null {
    const key = `${pairSymbol}:${backtestDays}:${seed}`;
    const entry = this.cache.get(key);
    
    if (entry) {
      // Update timestamp for LRU
      entry.timestamp = Date.now();
      this.cache.set(key, entry);
      this.hits++;
      return entry.candles;
    }
    
    this.misses++;
    return null;
  }

  set(pairSymbol: string, backtestDays: number, seed: number, candles: Candle[]): void {
    const key = `${pairSymbol}:${backtestDays}:${seed}`;
    const entry: ForexDataCacheEntry = {
      candles,
      timestamp: Date.now(),
      params: { pairSymbol, backtestDays, seed }
    };
    
    this.cache.set(key, entry);
    
    // LRU eviction if cache too large
    if (this.cache.size > this.maxSize) {
      // Find oldest entry
      let oldestKey = null;
      let oldestTime = Infinity;
      
      for (const [key, entry] of this.cache.entries()) {
        if (entry.timestamp < oldestTime) {
          oldestTime = entry.timestamp;
          oldestKey = key;
        }
      }
      
      if (oldestKey !== null) {
        this.cache.delete(oldestKey);
      }
    }
  }

  clear(): void {
    this.cache.clear();
    this.hits = 0;
    this.misses = 0;
  }

  getStats(): { hits: number; misses: number; size: number; hitRate: number } {
    const total = this.hits + this.misses;
    const hitRate = total > 0 ? (this.hits / total) * 100 : 0;
    return { 
      hits: this.hits, 
      misses: this.misses, 
      size: this.cache.size,
      hitRate: Number(hitRate.toFixed(1))
    };
  }

  // Export cache as JSON string
  exportCache(): string {
    const exported: ExportedCacheEntry[] = [];
    
    for (const [key, entry] of this.cache.entries()) {
      exported.push({
        candles: entry.candles.map(candle => ({
          time: candle.time,
          date: candle.date,
          open: candle.open,
          high: candle.high,
          low: candle.low,
          close: candle.close,
          volume: candle.volume
          // Note: timestamp is excluded as it can be reconstructed from date/time
        })),
        timestamp: entry.timestamp,
        params: entry.params
      });
    }
    
    return JSON.stringify(exported, null, 2);
  }

  // Import cache from JSON string
  importCache(json: string): boolean {
    try {
      const exported = JSON.parse(json) as ExportedCacheEntry[];
      
      // Clear current cache
      this.clear();
      
      // Import each entry
      for (const entryData of exported) {
        // Reconstruct candles with approximate timestamp
        const candles: Candle[] = entryData.candles.map(candle => ({
          ...candle,
          timestamp: new Date(`${candle.date}T${candle.time}:00`).getTime()
        }));
        
        const key = `${entryData.params.pairSymbol}:${entryData.params.backtestDays}:${entryData.params.seed}`;
        const entry: ForexDataCacheEntry = {
          candles,
          timestamp: entryData.timestamp,
          params: entryData.params
        };
        
        this.cache.set(key, entry);
      }
      
      return true;
    } catch (error) {
      console.error("Failed to import cache:", error);
      return false;
    }
  }
}

// Create a singleton instance
export const forexDataCache = new ForexDataCache();