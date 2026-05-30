"use client";

export const dynamic = 'force-dynamic';

import React, { useState, useEffect, useMemo, useRef } from "react";
import { 
  Play, 
  Pause, 
  RotateCcw, 
  TrendingUp, 
  TrendingDown, 
  Info, 
  Settings, 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Cpu, 
  FileCode, 
  Activity, 
  Wallet, 
  ChevronRight, 
  RefreshCw, 
  Copy, 
  Plus,
  Compass,
  DollarSign,
  Maximize2,
  List,
  Flame,
  Clock,
  ExternalLink,
  BookOpen,
  BarChart3,
  Calendar,
  Trash2,
  Download,
  Upload
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { FOREX_PAIRS, generateForexHistory, Candle, ForexPairConfig } from "@/lib/forex-data";
import { forexDataCache } from "@/lib/forex-cache";
import { 
  runBreakoutBacktest, 
  calculateSMA, 
  calculateEMA, 
  calculateRSI, 
  calculateATR, 
  calculateBollingerBands,
  Trade,
  BacktestMetrics,
  TechnicalIndicatorConfig 
} from "@/lib/backtest-engine";

export default function Home() {
  // 1. Core Backtest parameters state
  const [selectedPair, setSelectedPair] = useState<ForexPairConfig>(FOREX_PAIRS[0]);
  const [backtestDays, setBacktestDays] = useState<number>(30);
  const [breakoutPips, setBreakoutPips] = useState<number>(5);
  const [stopLossPips, setStopLossPips] = useState<number>(20);
  const [takeProfitPips, setTakeProfitPips] = useState<number>(40);
  const [maxTradesPerDay, setMaxTradesPerDay] = useState<number>(1);
  const [strategyMode, setStrategyMode] = useState<"breakout" | "fade">("breakout");
  const [minRangePips, setMinRangePips] = useState<number>(15);
  const [maxRangePips, setMaxRangePips] = useState<number>(50);
  const [activeTab, setActiveTab] = useState<"backtest" | "simulator" | "ai_advisor" | "indicator_code" | "trader_tools">("backtest");

  // Trader Tools States
  const [calcBalance, setCalcBalance] = useState<number>(10000);
  const [calcRisk, setCalcRisk] = useState<number>(1);
  const [calcSL, setCalcSL] = useState<number>(20);
  const [calcLeverage, setCalcLeverage] = useState<number>(100);
  const [calcLots, setCalcLots] = useState<number>(1.0);
  const [selectedPivotDay, setSelectedPivotDay] = useState<string>("");
  const [activeCorrelationPair, setActiveCorrelationPair] = useState<{ p1: string; p2: string } | null>(null);
  const [lastSimulatedNews, setLastSimulatedNews] = useState<{ name: string; impact: string; volatility: number; slip: number; direction: string } | null>(null);
  const [isSimulatingNews, setIsSimulatingNews] = useState<boolean>(false);

  // 2. Technical Indicators Config
  const [indicators, setIndicators] = useState<TechnicalIndicatorConfig>({
    smaEnabled: true,
    smaPeriod: 20,
    rsiEnabled: false,
    rsiPeriod: 14,
    atrEnabled: true,
    atrPeriod: 14,
    bbEnabled: false,
    bbPeriod: 20,
    bbStdDev: 2
  });

  // UI States for toggling indicator parameters
  const [tempSmaPeriod, setTempSmaPeriod] = useState(20);
  const [tempRsiPeriod, setTempRsiPeriod] = useState(14);
  const [tempAtrPeriod, setTempAtrPeriod] = useState(14);
  const [tempBbPeriod, setTempBbPeriod] = useState(20);
  const [tempBbStdDev, setTempBbStdDev] = useState(2);

  // Apply inputs and regenerate history & indicator data
  const [seed, setSeed] = useState<number>(101); // Allows changing market behaviors for variety
  const [historyCandles, setHistoryCandles] = useState<Candle[]>([]);

  // Selected Day for single-candle chart visualization
  const [selectedDay, setSelectedDay] = useState<string>("");

  // Gemini AI state
  const [aiReport, setAiReport] = useState<string>("");
  const [isGeneratingReport, setIsGeneratingReport] = useState<boolean>(false);
  const [customIndicatorPrompt, setCustomIndicatorPrompt] = useState<string>("Moyenne mobile exponentielle adaptative filtrée par la volatilité ATR");
  const [generatedIndicatorCode, setGeneratedIndicatorCode] = useState<string>("");
  const [isGeneratingIndicator, setIsGeneratingIndicator] = useState<boolean>(false);
  const [gptError, setGptError] = useState<string>("");

  // Copy code feedback
  const [copiedText, setCopiedText] = useState<string>("");

  // 3. Real-Time Simulation State
  const [simDay, setSimDay] = useState<string>("");
  const [simSpeed, setSimSpeed] = useState<number>(1); // Interval time divisor (1x, 5x, 10x)
  const [isSimPlaying, setIsSimPlaying] = useState<boolean>(false);
  const [simCurrentIndex, setSimCurrentIndex] = useState<number>(0);
  const [simActivePosition, setSimActivePosition] = useState<{
    id: string;
    type: "BUY" | "SELL";
    entryPrice: number;
    sl: number;
    tp: number;
    pips: number;
  } | null>(null);
  const [simAlerts, setSimAlerts] = useState<{ id: string; time: string; text: string; type: "success" | "danger" | "info" | "warning" }[]>([]);
  const [simCompletedTrades, setSimCompletedTrades] = useState<Trade[]>([]);
  
  // Audio state - visual synthesized notification beep triggers
  const playAlertSound = (type: "buy" | "sell" | "tp" | "sl") => {
    try {
      if (typeof window === "undefined") return;
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      
      if (type === "buy" || type === "sell") {
        osc.frequency.setValueAtTime(600, audioCtx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(850, audioCtx.currentTime + 0.15);
        gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.15);
      } else if (type === "tp") {
        osc.frequency.setValueAtTime(800, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(1200, audioCtx.currentTime + 0.3);
        gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.3);
      } else if (type === "sl") {
        osc.frequency.setValueAtTime(450, audioCtx.currentTime);
        osc.frequency.linearRampToValueAtTime(280, audioCtx.currentTime + 0.35);
        gain.gain.setValueAtTime(0.14, audioCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
        osc.start(audioCtx.currentTime);
        osc.stop(audioCtx.currentTime + 0.35);
      }
    } catch (e) {
      // AudioContext barred in some browser states
    }
  };

  // Generate dataset and indicators initially and when settings/seed change
  useEffect(() => {
    // Check cache first
    const cachedData = forexDataCache.get(selectedPair.symbol, backtestDays, seed);
    
    let candles: Candle[];
    if (cachedData) {
      // Use cached data
      candles = cachedData;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHistoryCandles(cachedData);
    } else {
      // Generate new data and cache it
      candles = generateForexHistory(selectedPair, backtestDays, seed);
      forexDataCache.set(selectedPair.symbol, backtestDays, seed, candles);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setHistoryCandles(candles);
    }
    
    // Pick the most recent day in the history for chart default view
    const uniqueDates = Array.from(new Set(candles.map((c) => c.date))).sort();
    if (uniqueDates.length > 0) {
      setSelectedDay(uniqueDates[uniqueDates.length - 1]);
      setSimDay(uniqueDates[0]); // Setup first day as default simulation day
      setSelectedPivotDay(uniqueDates[uniqueDates.length - 1]); // Set default day for pivot points!
    }
    
    // Reset report context whenever settings change
    setAiReport("");
  }, [selectedPair, backtestDays, seed]);

  // Sync position calculator SL with strategy SL setting
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setCalcSL(stopLossPips);
  }, [stopLossPips]);

  // Handle setting updates on the fly
  const handleApplyIndicatorParams = () => {
    setIndicators(prev => ({
      ...prev,
      smaPeriod: tempSmaPeriod,
      rsiPeriod: tempRsiPeriod,
      atrPeriod: tempAtrPeriod,
      bbPeriod: tempBbPeriod,
      bbStdDev: tempBbStdDev
    }));
  };

  // 4. Computation Engines
  const backtestResult = useMemo(() => {
    if (historyCandles.length === 0) return null;
    return runBreakoutBacktest(
      historyCandles,
      selectedPair,
      breakoutPips,
      stopLossPips,
      takeProfitPips,
      maxTradesPerDay,
      strategyMode,
      minRangePips,
      maxRangePips
    );
  }, [historyCandles, selectedPair, breakoutPips, stopLossPips, takeProfitPips, maxTradesPerDay, strategyMode, minRangePips, maxRangePips]);

  // Compute indicator series on the whole historical set for plotting
  const allCloses = useMemo(() => historyCandles.map((c) => c.close), [historyCandles]);
  
  const indicatorSeries = useMemo(() => {
    if (historyCandles.length === 0) return {};
    
    const res: Record<string, number[]> = {};
    
    if (indicators.smaEnabled) {
      res.sma = calculateSMA(allCloses, indicators.smaPeriod);
    }
    if (indicators.rsiEnabled) {
      res.rsi = calculateRSI(allCloses, indicators.rsiPeriod);
    }
    if (indicators.atrEnabled) {
      res.atr = calculateATR(historyCandles, indicators.atrPeriod);
    }
    if (indicators.bbEnabled) {
      const bb = calculateBollingerBands(allCloses, indicators.bbPeriod, indicators.bbStdDev);
      res.bbUpper = bb.upper;
      res.bbMiddle = bb.middle;
      res.bbLower = bb.lower;
    }
    
    return res;
  }, [historyCandles, allCloses, indicators]);

  // Format candles of selected single-day to make visual plotting elegant
  const selectedDayCandles = useMemo(() => {
    if (!selectedDay) return [];
    return historyCandles.filter((c) => c.date === selectedDay).sort((a, b) => a.timestamp - b.timestamp);
  }, [historyCandles, selectedDay]);

  // Filter indicator rates for selected single-day to lay overlay paths
  const selectedDayIndicators = useMemo(() => {
    if (!selectedDay || historyCandles.length === 0) return null;
    
    const firstIdx = historyCandles.findIndex((c) => c.date === selectedDay);
    if (firstIdx === -1) return null;
    
    const count = selectedDayCandles.length;
    const endIdx = firstIdx + count;
    
    const sliceIndicators: Record<string, number[]> = {};
    if (indicatorSeries.sma) sliceIndicators.sma = indicatorSeries.sma.slice(firstIdx, endIdx);
    if (indicatorSeries.rsi) sliceIndicators.rsi = indicatorSeries.rsi.slice(firstIdx, endIdx);
    if (indicatorSeries.atr) sliceIndicators.atr = indicatorSeries.atr.slice(firstIdx, endIdx);
    if (indicatorSeries.bbUpper) sliceIndicators.bbUpper = indicatorSeries.bbUpper.slice(firstIdx, endIdx);
    if (indicatorSeries.bbMiddle) sliceIndicators.bbMiddle = indicatorSeries.bbMiddle.slice(firstIdx, endIdx);
    if (indicatorSeries.bbLower) sliceIndicators.bbLower = indicatorSeries.bbLower.slice(firstIdx, endIdx);
    
    return sliceIndicators;
  }, [selectedDay, historyCandles, selectedDayCandles, indicatorSeries]);

  const selectedDayTrades = useMemo(() => {
    if (!backtestResult || !selectedDay) return [];
    return backtestResult.trades.filter((t) => t.date === selectedDay);
  }, [backtestResult, selectedDay]);

  // Selected Day Range parameters
  const selectedDayRange = useMemo(() => {
    if (!backtestResult || !selectedDay) return null;
    return backtestResult.dailyRanges[selectedDay] || null;
  }, [backtestResult, selectedDay]);

  // 4.5. Day of Week Performance and state
  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const dayPerformanceData = useMemo(() => {
    if (!backtestResult) return [];
    const daysOfWeek = [
      { key: 1, name: "Lundi" },
      { key: 2, name: "Mardi" },
      { key: 3, name: "Mercredi" },
      { key: 4, name: "Jeudi" },
      { key: 5, name: "Vendredi" }
    ];
    
    return daysOfWeek.map((day) => {
      const dayTrades = backtestResult.trades.filter((t) => {
        const [year, month, dNum] = t.date.split("-").map(Number);
        const dateObj = new Date(year, month - 1, dNum);
        return dateObj.getDay() === day.key;
      });

      const totalPips = dayTrades.reduce((sum, t) => sum + t.pips, 0);
      const wins = dayTrades.filter((t) => t.pips > 0).length;
      const losses = dayTrades.length - wins;
      const winRate = dayTrades.length > 0 ? (wins / dayTrades.length) * 100 : 0;

      return {
        dayName: day.name,
        pips: totalPips,
        tradesCount: dayTrades.length,
        winRate,
        wins,
        losses
      };
    });
  }, [backtestResult]);

  const maxAbsPips = useMemo(() => {
    if (dayPerformanceData.length === 0) return 20;
    const maxVal = Math.max(...dayPerformanceData.map(d => Math.abs(d.pips)), 15);
    return maxVal;
  }, [dayPerformanceData]);


  // 5. LIVE SIMULATION LOOP TRIGGER
  // Isolate candles of active simulation day
  const simDayCandles = useMemo(() => {
    if (!simDay) return [];
    return historyCandles.filter((c) => c.date === simDay).sort((a, b) => a.timestamp - b.timestamp);
  }, [historyCandles, simDay]);

  const simDayRange = useMemo(() => {
    if (!backtestResult || !simDay) return null;
    return backtestResult.dailyRanges[simDay] || null;
  }, [backtestResult, simDay]);

  // Start/Pause simulation
  const startSimulation = () => {
    if (simCurrentIndex >= simDayCandles.length - 1) {
      // Reset if at the end
      setSimCurrentIndex(0);
      setSimCompletedTrades([]);
      setSimActivePosition(null);
      setSimAlerts([{
        id: "start",
        time: "00:00",
        text: `Début de la simulation pour le ${simDay} sur ${selectedPair.symbol}`,
        type: "info"
      }]);
    }
    setIsSimPlaying(true);
  };

  const pauseSimulation = () => {
    setIsSimPlaying(false);
  };

  const resetSimulation = () => {
    setIsSimPlaying(false);
    setSimCurrentIndex(0);
    setSimCompletedTrades([]);
    setSimActivePosition(null);
    setSimAlerts([{
      id: "reset",
      time: "00:00",
      text: `Simulation réinitialisée pour le ${simDay}`,
      type: "info"
    }]);
  };

  // Timer loop for simulation
  useEffect(() => {
    let interval: any = null;
    if (isSimPlaying) {
      const delay = Math.max(100, 1000 / simSpeed);
      interval = setInterval(() => {
        setSimCurrentIndex((prevIdx) => {
          const nextIdx = prevIdx + 1;
          if (nextIdx >= simDayCandles.length) {
            // End of day
            setIsSimPlaying(false);
            
            // Clean active position if remains open at end of day
            if (simActivePosition) {
              const lastCandle = simDayCandles[simDayCandles.length - 1];
              const exitPrice = lastCandle.close;
              let pipsDone = 0;
              if (simActivePosition.type === "BUY") {
                pipsDone = (exitPrice - simActivePosition.entryPrice) / selectedPair.pipSize;
              } else {
                pipsDone = (simActivePosition.entryPrice - exitPrice) / selectedPair.pipSize;
              }
              
              const finalTrade: Trade = {
                id: `${simDay}_SIM_EOD`,
                date: simDay,
                type: simActivePosition.type,
                entryTime: "Decommissioned", // handled as label
                entryPrice: simActivePosition.entryPrice,
                exitTime: lastCandle.time,
                exitPrice,
                pips: parseFloat(pipsDone.toFixed(1)),
                result: "EOD",
                profitPercent: (pipsDone / simActivePosition.entryPrice) * 100
              };
              
              setSimCompletedTrades(prev => [...prev, finalTrade]);
              playAlertSound("sl");
              setSimAlerts(prev => [
                {
                  id: `EOD_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                  time: lastCandle.time,
                  text: `⚠️ Session fermée (EOD) : Position ${simActivePosition.type} liquidée à ${exitPrice} (${pipsDone > 0 ? "+" : ""}${pipsDone.toFixed(1)} pips)`,
                  type: pipsDone >= 0 ? "success" : "danger"
                },
                ...prev
              ]);
              setSimActivePosition(null);
            }
            
            setSimAlerts(prev => [
              {
                id: `end_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                time: "23:45",
                text: "🏁 Fin de la journée de trading. Simulation complétée.",
                type: "info"
              },
              ...prev
            ]);
            return prevIdx;
          }
          
          // Process current candle for triggers
          const currentCandle = simDayCandles[nextIdx];
          const time = currentCandle.time;
          const h = parseInt(time.split(":")[0], 10);
          
          // Alert: Session Opening definer (8:00 - 9:00 timezone)
          if (time === "08:00") {
            setSimAlerts(prev => [
              {
                id: `lond_open_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                time,
                text: "📍 Ouverture Londres : L'intervalle de breakout 8h-9h commence. Détection des extrêmes...",
                type: "warning"
              },
              ...prev
            ]);
          }
          if (time === "09:00" && simDayRange) {
            const rangePips = (simDayRange.high - simDayRange.low) / selectedPair.pipSize;
            const isTooNarrow = rangePips < minRangePips;
            const isTooWide = rangePips > maxRangePips;
            const isAllowed = !isTooNarrow && !isTooWide;
            
            if (!isAllowed) {
              setSimAlerts(prev => [
                {
                  id: `lond_estab_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                  time,
                  text: `⚠️ Activité filtrée : Le range de Londres (${rangePips.toFixed(1)} pips) est en dehors de l'intervalle autorisé [${minRangePips} - ${maxRangePips} pips]. Désactivation du robot aujourd'hui.`,
                  type: "warning"
                },
                ...prev
              ]);
            } else {
              setSimAlerts(prev => [
                {
                  id: `lond_estab_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                  time,
                  text: `🔒 Range établi. Haut : ${simDayRange.high.toFixed(4)} | Bas : ${simDayRange.low.toFixed(4)} (${rangePips.toFixed(1)} pips). Déclencheurs activement surveillés.`,
                  type: "info"
                },
                ...prev
              ]);
            }
          }

          // Trigger automated trading logic
          if (h >= 9 && simDayRange) {
            const rangePips = (simDayRange.high - simDayRange.low) / selectedPair.pipSize;
            const isTradingAllowedToday = rangePips >= minRangePips && rangePips <= maxRangePips;
            const buyTrigger = simDayRange.breakUp;
            const sellTrigger = simDayRange.breakDown;
            const pipFactor = selectedPair.pipSize;
            
            // Check active position updates
            if (simActivePosition) {
              const pos = simActivePosition;
              if (pos.type === "BUY") {
                if (currentCandle.high >= pos.tp) {
                  const trade: Trade = {
                    id: pos.id,
                    date: simDay,
                    type: "BUY",
                    entryTime: "Sim",
                    entryPrice: pos.entryPrice,
                    exitTime: time,
                    exitPrice: pos.tp,
                    pips: (pos.tp - pos.entryPrice) / pipFactor,
                    result: "TP",
                    profitPercent: ((pos.tp - pos.entryPrice) / pos.entryPrice) * 100
                  };
                  setSimCompletedTrades(prev => [...prev, trade]);
                  playAlertSound("tp");
                  setSimAlerts(prev => [
                    {
                      id: `TP_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🎯 TAKE PROFIT ATTEINT ! Position ACHAT fermée à ${pos.tp.toFixed(4)} (+${((pos.tp - pos.entryPrice) / pipFactor).toFixed(1)} pips)`,
                      type: "success"
                    },
                    ...prev
                  ]);
                  setSimActivePosition(null);
                } else if (currentCandle.low <= pos.sl) {
                  const trade: Trade = {
                    id: pos.id,
                    date: simDay,
                    type: "BUY",
                    entryTime: "Sim",
                    entryPrice: pos.entryPrice,
                    exitTime: time,
                    exitPrice: pos.sl,
                    pips: (pos.sl - pos.entryPrice) / pipFactor,
                    result: "SL",
                    profitPercent: ((pos.sl - pos.entryPrice) / pos.entryPrice) * 100
                  };
                  setSimCompletedTrades(prev => [...prev, trade]);
                  playAlertSound("sl");
                  setSimAlerts(prev => [
                    {
                      id: `SL_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🔴 STOP LOSS TOUCHÉ. Position ACHAT liquidée à ${pos.sl.toFixed(4)} (-${((pos.entryPrice - pos.sl) / pipFactor).toFixed(1)} pips)`,
                      type: "danger"
                    },
                    ...prev
                  ]);
                  setSimActivePosition(null);
                }
              } else if (pos.type === "SELL") {
                if (currentCandle.low <= pos.tp) {
                  const trade: Trade = {
                    id: pos.id,
                    date: simDay,
                    type: "SELL",
                    entryTime: "Sim",
                    entryPrice: pos.entryPrice,
                    exitTime: time,
                    exitPrice: pos.tp,
                    pips: (pos.entryPrice - pos.tp) / pipFactor,
                    result: "TP",
                    profitPercent: ((pos.entryPrice - pos.tp) / pos.entryPrice) * 100
                  };
                  setSimCompletedTrades(prev => [...prev, trade]);
                  playAlertSound("tp");
                  setSimAlerts(prev => [
                    {
                      id: `TP_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🎯 TAKE PROFIT ATTEINT ! Position VENTE fermée à ${pos.tp.toFixed(4)} (+${((pos.entryPrice - pos.tp) / pipFactor).toFixed(1)} pips)`,
                      type: "success"
                    },
                    ...prev
                  ]);
                  setSimActivePosition(null);
                } else if (currentCandle.high >= pos.sl) {
                  const trade: Trade = {
                    id: pos.id,
                    date: simDay,
                    type: "SELL",
                    entryTime: "Sim",
                    entryPrice: pos.entryPrice,
                    exitTime: time,
                    exitPrice: pos.sl,
                    pips: (pos.entryPrice - pos.sl) / pipFactor,
                    result: "SL",
                    profitPercent: ((pos.entryPrice - pos.sl) / pos.entryPrice) * 100
                  };
                  setSimCompletedTrades(prev => [...prev, trade]);
                  playAlertSound("sl");
                  setSimAlerts(prev => [
                    {
                      id: `SL_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🔴 STOP LOSS TOUCHÉ. Position VENTE liquidée à ${pos.sl.toFixed(4)} (-${((pos.sl - pos.entryPrice) / pipFactor).toFixed(1)} pips)`,
                      type: "danger"
                    },
                    ...prev
                  ]);
                  setSimActivePosition(null);
                }
              }
            } 
            
            // Check fresh entry conditions (only if max trades limit not breached and trading allowed today)
            else if (isTradingAllowedToday && simCompletedTrades.length < maxTradesPerDay) {
              const prevCandle = prevIdx >= 0 ? simDayCandles[prevIdx] : null;
              
              if (strategyMode === "breakout") {
                // Breakout Close confirmation
                if (currentCandle.close >= buyTrigger && (!prevCandle || prevCandle.close < buyTrigger)) {
                  const entry = currentCandle.close;
                  const sl = entry - stopLossPips * pipFactor;
                  const tp = entry + takeProfitPips * pipFactor;
                  setSimActivePosition({
                    id: `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                    type: "BUY",
                    entryPrice: entry,
                    sl,
                    tp,
                    pips: 0
                  });
                  playAlertSound("buy");
                  setSimAlerts(prev => [
                    {
                      id: `TRIG_BUY_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🚀 CASSURE CONFIRMÉE (M15 Close) : Clôture M15 (${entry.toFixed(4)}) au-dessus de ${buyTrigger.toFixed(4)}. Ordre d'ACHAT automatique à ${entry.toFixed(4)} (SL: ${sl.toFixed(4)} | TP: ${tp.toFixed(4)})`,
                      type: "success"
                    },
                    ...prev
                  ]);
                } else if (currentCandle.close <= sellTrigger && (!prevCandle || prevCandle.close > sellTrigger)) {
                  const entry = currentCandle.close;
                  const sl = entry + stopLossPips * pipFactor;
                  const tp = entry - takeProfitPips * pipFactor;
                  setSimActivePosition({
                    id: `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                    type: "SELL",
                    entryPrice: entry,
                    sl,
                    tp,
                    pips: 0
                  });
                  playAlertSound("sell");
                  setSimAlerts(prev => [
                    {
                      id: `TRIG_SELL_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `📉 CASSURE CONFIRMÉE (M15 Close) : Clôture M15 (${entry.toFixed(4)}) en dessous de ${sellTrigger.toFixed(4)}. Ordre de VENTE automatique à ${entry.toFixed(4)} (SL: ${sl.toFixed(4)} | TP: ${tp.toFixed(4)})`,
                      type: "danger"
                    },
                    ...prev
                  ]);
                }
              } else if (strategyMode === "fade") {
                // FADE Strategy (False breakout reversal)
                if (currentCandle.high >= buyTrigger && currentCandle.close < simDayRange.high && (!prevCandle || prevCandle.high < buyTrigger)) {
                  const entry = currentCandle.close;
                  const sl = entry + stopLossPips * pipFactor;
                  const tp = entry - takeProfitPips * pipFactor;
                  setSimActivePosition({
                    id: `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                    type: "SELL",
                    entryPrice: entry,
                    sl,
                    tp,
                    pips: 0
                  });
                  playAlertSound("sell");
                  setSimAlerts(prev => [
                    {
                      id: `TRIG_SELL_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🔄 FAUX BREAKOUT DÉTECTÉ (Fade High) : Le prix de a débordé ${buyTrigger.toFixed(4)} mais clôture à ${entry.toFixed(4)}. Ordre de VENTE à contre-tendance exécuté`,
                      type: "danger"
                    },
                    ...prev
                  ]);
                } else if (currentCandle.low <= sellTrigger && currentCandle.close > simDayRange.low && (!prevCandle || prevCandle.low > sellTrigger)) {
                  const entry = currentCandle.close;
                  const sl = entry - stopLossPips * pipFactor;
                  const tp = entry + takeProfitPips * pipFactor;
                  setSimActivePosition({
                    id: `SIM_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                    type: "BUY",
                    entryPrice: entry,
                    sl,
                    tp,
                    pips: 0
                  });
                  playAlertSound("buy");
                  setSimAlerts(prev => [
                    {
                      id: `TRIG_BUY_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`,
                      time,
                      text: `🔄 FAUX BREAKOUT DÉTECTÉ (Fade Low) : Le prix a enfoncé ${sellTrigger.toFixed(4)} mais clôture à ${entry.toFixed(4)}. Ordre d'ACHAT à contre-tendance exécuté`,
                      type: "success"
                    },
                    ...prev
                  ]);
                }
              }
            }
          }
          
          return nextIdx;
        });
      }, delay);
    }
    
    return () => {
      if (interval) clearInterval(interval);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSimPlaying, simSpeed, simDayCandles, simDayRange, simActivePosition, simCompletedTrades, maxTradesPerDay, breakoutPips, stopLossPips, takeProfitPips, selectedPair, strategyMode, minRangePips, maxRangePips]);

  // Generate Gemini IA Report
  const handleGenerateAiReport = async () => {
    if (!backtestResult) return;
    setGptError("");
    setIsGeneratingReport(true);
    try {
      const response = await fetch("/api/trade-advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "analyze",
          data: {
            metrics: backtestResult.metrics,
            pair: selectedPair.symbol,
            sl: stopLossPips,
            tp: takeProfitPips,
            breakoutPips,
            indicators,
            tradesCount: backtestResult.trades.length
          }
        })
      });
      const data = await response.json();
      if (response.ok) {
        setAiReport(data.report);
        setActiveTab("ai_advisor");
      } else {
        setGptError(data.error || "Erreur de génération du rapport.");
      }
    } catch (e: any) {
      setGptError("Erreur réseau: Impossible d'atteindre le serveur d'IA.");
    } finally {
      setIsGeneratingReport(false);
    }
  };

  // Generate Custom Indicator Code via Gemini
  const handleGenerateIndicatorCode = async () => {
    setGptError("");
    setIsGeneratingIndicator(true);
    try {
      const response = await fetch("/api/trade-advisor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "generate_indicator",
          data: {
            indicatorPrompt: customIndicatorPrompt
          }
        })
      });
      const data = await response.json();
      if (response.ok) {
        setGeneratedIndicatorCode(data.code);
        setActiveTab("indicator_code");
      } else {
        setGptError(data.error || "Erreur lors de la génération du code.");
      }
    } catch (e: any) {
      setGptError("Erreur réseau: Impossible d'atteindre le serveur de génération.");
    } finally {
      setIsGeneratingIndicator(false);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(""), 2200);
  };

  // Helper arrays for date listing dropdowns
  const uniqueDatesList = useMemo(() => {
    if (historyCandles.length === 0) return [];
    return Array.from(new Set(historyCandles.map((c) => c.date))).sort();
  }, [historyCandles]);

  const pivotPointStats = useMemo(() => {
    if (!selectedPivotDay || historyCandles.length === 0) return null;
    const dayCandles = historyCandles.filter((c) => c.date === selectedPivotDay);
    if (dayCandles.length === 0) return null;
    
    const highs = dayCandles.map(c => c.high);
    const lows = dayCandles.map(c => c.low);
    const high = Math.max(...highs);
    const low = Math.min(...lows);
    const close = dayCandles[dayCandles.length - 1].close;
    const open = dayCandles[0].open;
    
    const pp = (high + low + close) / 3;
    const r1 = 2 * pp - low;
    const s1 = 2 * pp - high;
    const r2 = pp + (high - low);
    const s2 = pp - (high - low);
    const r3 = high + 2 * (pp - low);
    const s3 = low - 2 * (high - pp);
    
    return {
      high,
      low,
      close,
      open,
      pp,
      r1,
      s1,
      r2,
      s2,
      r3,
      s3
    };
  }, [selectedPivotDay, historyCandles]);

  // Dynamic filter table state
  const [tradeFilter, setTradeFilter] = useState<"ALL" | "WIN" | "LOSS">("ALL");
  const filteredBacktestTrades = useMemo(() => {
    if (!backtestResult) return [];
    if (tradeFilter === "ALL") return backtestResult.trades;
    if (tradeFilter === "WIN") return backtestResult.trades.filter(t => t.pips > 0);
    return backtestResult.trades.filter(t => t.pips <= 0);
  }, [backtestResult, tradeFilter]);

  // Render SVG Charts calculations
  // High/low for current day candles bounds to fit chart nicely
  const chartYBounds = useMemo(() => {
    if (selectedDayCandles.length === 0) return { min: 0, max: 100 };
    const highs = selectedDayCandles.map(c => c.high);
    const lows = selectedDayCandles.map(c => c.low);
    const dayMax = Math.max(...highs);
    const dayMin = Math.min(...lows);
    
    // Add 10% vertical breathing margin
    const diff = dayMax - dayMin;
    return {
      min: dayMin - diff * 0.12,
      max: dayMax + diff * 0.12
    };
  }, [selectedDayCandles]);

  return (
    <div id="forex_app_layout" className="min-h-screen bg-[#fafbfe] text-slate-800 flex flex-col font-sans">
      
      {/* HEADER SECTION */}
      <header id="header_hero" className="border-b border-slate-100 bg-white/80 backdrop-blur-md sticky top-0 z-40 px-6 py-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-emerald-500 text-white p-2.5 rounded-xl flex items-center justify-center shadow-lg shadow-emerald-500/10">
            <Activity className="h-6 w-6" id="header_icon" />
          </div>
          <div>
            <h1 className="text-xl font-bold font-sans tracking-tight text-slate-900" id="header_title">
              Forex Terminal Breakout
            </h1>
            <p className="text-xs text-slate-500 font-mono" id="header_subtitle">
              Backtesting automatisé de la session de Londres (8h-9h)
            </p>
          </div>
        </div>

        {/* METRICS & QUICK ACTION */}
        <div className="flex flex-wrap items-center gap-3 md:gap-5" id="header_actions">
          {backtestResult && (
            <div className="hidden lg:flex items-center gap-4 bg-slate-50 border border-slate-100 px-4 py-2 rounded-xl">
              <div className="text-right">
                <span className="block text-xs text-slate-400 uppercase font-mono tracking-wider">Net Pips</span>
                <span className={`text-sm font-bold font-mono ${backtestResult.metrics.netPips >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                  {backtestResult.metrics.netPips >= 0 ? "+" : ""}{backtestResult.metrics.netPips.toFixed(1)} Pips
                </span>
              </div>
              <div className="h-8 w-px bg-slate-200"></div>
              <div className="text-right">
                <span className="block text-xs text-slate-400 uppercase font-mono tracking-wider">Taux de Victoire</span>
                <span className="text-xs font-bold font-mono text-slate-700 block mt-0.5">
                  {backtestResult.metrics.winRate.toFixed(1)}%
                </span>
              </div>
            </div>
          )}
          
          {/* Cache Statistics */}
          <div className="hidden lg:flex items-center gap-4 bg-slate-50 border border-slate-100 px-4 py-2 rounded-xl" title={`Cache Hits: ${forexDataCache.getStats().hits}, Misses: ${forexDataCache.getStats().misses}`}>
            <div className="text-right">
              <span className="block text-xs text-slate-400 uppercase font-mono tracking-wider">Cache</span>
              <span className="text-sm font-bold font-mono text-blue-600">
                {forexDataCache.getStats().hitRate}% ({forexDataCache.getStats().size})
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="ai_report_trigger"
              onClick={handleGenerateAiReport}
              disabled={isGeneratingReport || !backtestResult}
              className="flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white rounded-xl text-sm font-semibold transition-all shadow-md shadow-slate-950/5 active:scale-95"
            >
              {isGeneratingReport ? (
                <RefreshCw className="h-4 w-4 animate-spin" />
              ) : (
                <Cpu className="h-4 w-4 text-emerald-400" />
              )}
              {isGeneratingReport ? "Analyse..." : "Générer Rapport IA"}
            </button>

            <button
              id="pair_seed_regen"
              onClick={() => setSeed(Math.floor(Math.random() * 500))}
              title="Générer de nouveaux scénarios de marché"
              className="p-2 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 rounded-xl transition shadow-sm text-slate-600 active:scale-90"
            >
              <RefreshCw className="h-4.5 w-4.5" />
            </button>

            <button
              id="clear_cache"
              onClick={() => {
                forexDataCache.clear();
                // Also reset history to force regeneration
                setHistoryCandles([]);
              }}
              title="Vider le cache de données"
              className="p-2 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 rounded-xl transition shadow-sm text-slate-600 active:scale-90"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>

            <button
              id="export_cache"
              onClick={() => {
                const cacheData = forexDataCache.exportCache();
                if (cacheData && cacheData !== '[]') {
                  const blob = new Blob([cacheData], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `forex-cache-${new Date().toISOString().slice(0,10)}.json`;
                  document.body.appendChild(a);
                  a.click();
                  document.body.removeChild(a);
                  URL.revokeObjectURL(url);
                } else {
                  alert("Aucune donnée en cache à exporter");
                }
              }}
              title="Exporter le cache de données"
              className="p-2 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 rounded-xl transition shadow-sm text-slate-600 active:scale-90"
            >
              <Download className="h-4.5 w-4.5" />
            </button>

            <button
              id="import_cache"
              onClick={() => {
                // Create file input element
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = '.json';
                input.onchange = (e) => {
                  const file = (e.target as HTMLInputElement).files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = (event) => {
                      const text = event.target?.result as string;
                      const success = forexDataCache.importCache(text);
                      if (success) {
                        // Reset history to force regeneration with imported data
                        setHistoryCandles([]);
                        alert("Cache importé avec succès");
                      } else {
                        alert("Échec de l'importation du cache");
                      }
                    };
                    reader.readAsText(file);
                  }
                };
                input.click();
              }}
              title="Importer le cache de données"
              className="p-2 border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 rounded-xl transition shadow-sm text-slate-600 active:scale-90"
            >
              <Upload className="h-4.5 w-4.5" />
            </button>
          </div>
        </div>
      </header>

      {/* CORE GRID */}
      <main id="app_main_content" className="flex-1 p-6 max-w-7xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* SIDE CONSOLE FOR PARAMETER SETTINGS (4 Cols) */}
        <section id="terminal_parameter_sidebar" className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-5 space-y-6">
            
            {/* SECURITY WARNING BANNER */}
            <div className="p-3 bg-rose-50 border border-rose-100 rounded-xl text-center space-y-1">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700">
                🛑 Simulation Exclusif & Sandbox Sécurisé
              </span>
              <p className="text-[10px] leading-relaxed text-rose-600 font-medium">
                Compte réel désactivé. Protection totale activée : aucune transaction sur de l&apos;argent réel n&apos;est exécutée.
              </p>
            </div>

            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                <Settings className="w-4 h-4 text-slate-400" />
                Configuration Stratégie
              </h2>
              <span className="text-xs font-semibold px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full">
                Breakout Londres
              </span>
            </div>

            {/* CURRENCY PAIR SELECTOR */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Paire de devises</label>
              <select
                id="param_pair_symbol"
                value={selectedPair.symbol}
                onChange={(e) => {
                  const pairObj = FOREX_PAIRS.find(p => p.symbol === e.target.value);
                  if (pairObj) {
                    setSelectedPair(pairObj);
                    setStopLossPips(pairObj.defaultSL);
                    setTakeProfitPips(pairObj.defaultTP);
                  }
                }}
                className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2.5 px-3 font-semibold transition focus:outline-none"
              >
                {FOREX_PAIRS.map((p) => (
                  <option key={p.symbol} value={p.symbol}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {/* CHOOSE STRATEGY MODE */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">Type d&apos;Algorithme</label>
              <select
                id="param_strategy_mode"
                value={strategyMode}
                onChange={(e) => setStrategyMode(e.target.value as "breakout" | "fade")}
                className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2.5 px-3 font-semibold transition focus:outline-none"
              >
                <option value="breakout">⚙️ Breakout M15 (Clôture confirmée)</option>
                <option value="fade">🔄 Fade Breakout (Faux Breakout / Inverse)</option>
              </select>
              <p className="text-[10px] text-slate-400 leading-normal">
                {strategyMode === "breakout" 
                  ? "Prend position uniquement après la confirmation de clôture d'une bougie 15M en dehors du range." 
                  : "Prend position à contre-tendance si le cours réintègre le range de la session londonienne."}
              </p>
            </div>

            {/* LONDON RANGE SIZE FILTERS (MIN / MAX PIPS) */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center justify-between">
                <span>Filtre d&apos;Amplitude (Range 8h-9h)</span>
                <span className="font-mono text-[10px] text-emerald-600 font-bold">{minRangePips} - {maxRangePips} pips</span>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 tracking-wide font-medium block">Min Range (Pips)</span>
                  <input
                    id="param_min_range_pips"
                    type="number"
                    min="5"
                    max="40"
                    value={minRangePips}
                    onChange={(e) => setMinRangePips(Math.max(5, parseInt(e.target.value, 10) || 15))}
                    className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-1.5 px-2.5 font-mono font-semibold transition focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <span className="text-[10px] text-slate-400 tracking-wide font-medium block">Max Range (Pips)</span>
                  <input
                    id="param_max_range_pips"
                    type="number"
                    min="25"
                    max="100"
                    value={maxRangePips}
                    onChange={(e) => setMaxRangePips(Math.max(25, parseInt(e.target.value, 10) || 50))}
                    className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-1.5 px-2.5 font-mono font-semibold transition focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400 leading-normal">
                Pas d&apos;entrée si le range de Londres est inférieur à {minRangePips} pips (marché plat) ou supérieur à {maxRangePips} pips (déjà sur-étendu).
              </p>
            </div>

            {/* PIP PARAMETERS */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                  <span>Trigger Cassure</span>
                  <span className="font-mono text-[10px] text-slate-400">Pips</span>
                </label>
                <input
                  id="param_breakout_pips"
                  type="number"
                  min="0"
                  max="50"
                  value={breakoutPips}
                  onChange={(e) => setBreakoutPips(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 px-3 font-mono font-semibold transition focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                  <span>Positions p/ Jour</span>
                  <span className="font-mono text-[10px] text-slate-400">Max</span>
                </label>
                <select
                  id="param_max_trades_day"
                  value={maxTradesPerDay}
                  onChange={(e) => setMaxTradesPerDay(parseInt(e.target.value, 10))}
                  className="w-full text-sm bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 px-2.5 font-semibold transition focus:outline-none"
                >
                  <option value={1}>1 Seule</option>
                  <option value={2}>2 Max (A+V)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                  <span className="text-rose-600">Stop Loss (SL)</span>
                  <span className="font-mono text-[10px] text-slate-400">Pips</span>
                </label>
                <input
                  id="param_stop_loss_pips"
                  type="number"
                  min="5"
                  max="150"
                  value={stopLossPips}
                  onChange={(e) => setStopLossPips(Math.max(5, parseInt(e.target.value, 10) || 15))}
                  className="w-full text-sm bg-slate-50 border border-rose-100 focus:border-rose-500 focus:bg-white rounded-xl py-2 px-3 font-mono font-semibold transition focus:outline-none bg-rose-50/20"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                  <span className="text-emerald-600">Take Profit (TP)</span>
                  <span className="font-mono text-[10px] text-slate-400">Pips</span>
                </label>
                <input
                  id="param_take_profit_pips"
                  type="number"
                  min="5"
                  max="300"
                  value={takeProfitPips}
                  onChange={(e) => setTakeProfitPips(Math.max(5, parseInt(e.target.value, 10) || 30))}
                  className="w-full text-sm bg-slate-50 border border-emerald-100 focus:border-emerald-500 focus:bg-white rounded-xl py-2 px-3 font-mono font-semibold transition focus:outline-none bg-emerald-50/20"
                />
              </div>
            </div>

            {/* BACKTEST RANGE */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wide flex items-center justify-between">
                <span>Historique testé</span>
                <span className="font-mono text-[10px] text-emerald-600 font-bold">{backtestDays} Jours de trading</span>
              </label>
              <input
                id="param_history_days"
                type="range"
                min="10"
                max="60"
                step="5"
                value={backtestDays}
                onChange={(e) => setBacktestDays(parseInt(e.target.value, 10))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[10px] text-slate-455 font-mono">
                <span>10 Jours</span>
                <span>35 Jours</span>
                <span>60 Jours max</span>
              </div>
            </div>

          </div>

          {/* CUSTOM INDICATORS CONFIG BLOCK */}
          <div className="bg-white border border-slate-100 rounded-2xl shadow-sm p-5 space-y-5">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2 pb-3 border-b border-slate-100">
              <Compass className="w-4 h-4 text-slate-400" />
              Indicateurs Techniques
            </h3>

            {/* SMA */}
            <div className="flex items-start justify-between gap-4 p-2 bg-slate-50/60 rounded-xl">
              <div className="flex items-center gap-3">
                <input
                  id="toggle_sma_enable"
                  type="checkbox"
                  checked={indicators.smaEnabled}
                  onChange={(e) => setIndicators(p => ({ ...p, smaEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-500 focus:ring-opacity-0 rounded"
                />
                <div>
                  <span className="text-xs font-bold text-slate-700 block">Moyenne Mobile (SMA)</span>
                  <span className="text-[10px] text-slate-400 font-mono">Période: {indicators.smaPeriod}</span>
                </div>
              </div>
              {indicators.smaEnabled && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="input_sma_period"
                    type="number"
                    min="5"
                    max="100"
                    value={tempSmaPeriod}
                    onChange={(e) => {
                      const val = Math.max(5, parseInt(e.target.value, 10) || 20);
                      setTempSmaPeriod(val);
                    }}
                    onBlur={handleApplyIndicatorParams}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyIndicatorParams()}
                    className="w-12 text-center text-xs bg-white border border-slate-200 rounded p-1 font-mono focus:outline-none focus:border-emerald-500"
                  />
                  <span className="text-[10px] text-slate-400">bars</span>
                </div>
              )}
            </div>

            {/* RSI */}
            <div className="flex items-start justify-between gap-4 p-2 bg-slate-50/60 rounded-xl">
              <div className="flex items-center gap-3">
                <input
                  id="toggle_rsi_enable"
                  type="checkbox"
                  checked={indicators.rsiEnabled}
                  onChange={(e) => setIndicators(p => ({ ...p, rsiEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-500 focus:ring-opacity-0 rounded"
                />
                <div>
                  <span className="text-xs font-bold text-slate-700 block">Relative Strength Index (RSI)</span>
                  <span className="text-[10px] text-slate-400 font-mono">Période: {indicators.rsiPeriod}</span>
                </div>
              </div>
              {indicators.rsiEnabled && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="input_rsi_period"
                    type="number"
                    min="3"
                    max="50"
                    value={tempRsiPeriod}
                    onChange={(e) => {
                      const val = Math.max(3, parseInt(e.target.value, 10) || 14);
                      setTempRsiPeriod(val);
                    }}
                    onBlur={handleApplyIndicatorParams}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyIndicatorParams()}
                    className="w-12 text-center text-xs bg-white border border-slate-200 rounded p-1 font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400">bars</span>
                </div>
              )}
            </div>

            {/* ATR */}
            <div className="flex items-start justify-between gap-4 p-2 bg-slate-50/60 rounded-xl">
              <div className="flex items-center gap-3">
                <input
                  id="toggle_atr_enable"
                  type="checkbox"
                  checked={indicators.atrEnabled}
                  onChange={(e) => setIndicators(p => ({ ...p, atrEnabled: e.target.checked }))}
                  className="w-4 h-4 accent-emerald-500 focus:ring-opacity-0 rounded"
                />
                <div>
                  <span className="text-xs font-bold text-slate-700 block">Volatilité ATR (pips)</span>
                  <span className="text-[10px] text-slate-400 font-mono">Période: {indicators.atrPeriod}</span>
                </div>
              </div>
              {indicators.atrEnabled && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    id="input_atr_period"
                    type="number"
                    min="3"
                    max="50"
                    value={tempAtrPeriod}
                    onChange={(e) => {
                      const val = Math.max(3, parseInt(e.target.value, 10) || 14);
                      setTempAtrPeriod(val);
                    }}
                    onBlur={handleApplyIndicatorParams}
                    onKeyDown={(e) => e.key === "Enter" && handleApplyIndicatorParams()}
                    className="w-12 text-center text-xs bg-white border border-slate-200 rounded p-1 font-mono focus:outline-none"
                  />
                  <span className="text-[10px] text-slate-400">bars</span>
                </div>
              )}
            </div>

            {/* Bollinger Bands */}
            <div className="flex flex-col gap-2 p-2 bg-slate-50/60 rounded-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <input
                    id="toggle_bb_enable"
                    type="checkbox"
                    checked={indicators.bbEnabled}
                    onChange={(e) => setIndicators(p => ({ ...p, bbEnabled: e.target.checked }))}
                    className="w-4 h-4 accent-emerald-500 focus:ring-opacity-0 rounded"
                  />
                  <div>
                    <span className="text-xs font-bold text-slate-700 block">Bandes de Bollinger (BB)</span>
                    <span className="text-[10px] text-slate-400 font-mono">P: {indicators.bbPeriod} | StdDev: {indicators.bbStdDev}</span>
                  </div>
                </div>
              </div>
              
              {indicators.bbEnabled && (
                <div className="grid grid-cols-2 gap-2 mt-1 pt-2 border-t border-slate-200/50">
                  <div className="flex items-center justify-between bg-white p-1 rounded border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-450 uppercase pl-1">Pér</span>
                    <input
                      id="input_bb_period"
                      type="number"
                      min="5"
                      max="50"
                      value={tempBbPeriod}
                      onChange={(e) => {
                        const val = Math.max(5, parseInt(e.target.value, 10) || 20);
                        setTempBbPeriod(val);
                      }}
                      onBlur={handleApplyIndicatorParams}
                      onKeyDown={(e) => e.key === "Enter" && handleApplyIndicatorParams()}
                      className="w-10 text-right text-xs font-mono font-bold focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center justify-between bg-white p-1 rounded border border-slate-150">
                    <span className="text-[9px] font-bold text-slate-450 uppercase pl-1">MT</span>
                    <input
                      id="input_bb_stddev"
                      type="number"
                      min="1"
                      max="4"
                      step="0.5"
                      value={tempBbStdDev}
                      onChange={(e) => {
                        const val = Math.max(1, parseFloat(e.target.value) || 2);
                        setTempBbStdDev(val);
                      }}
                      onBlur={handleApplyIndicatorParams}
                      onKeyDown={(e) => e.key === "Enter" && handleApplyIndicatorParams()}
                      className="w-10 text-right text-xs font-mono font-bold focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </div>

            <p className="text-[11px] text-slate-400 italic">
              * Les indicateurs modifiés ci-dessus seront calculés automatiquement en direct sur les graphiques de backtesting.
            </p>
          </div>
        </section>

        {/* WORKSPACE & VIEWPORTS (8 Cols) */}
        <section id="terminal_charts_workspace" className="lg:col-span-8 flex flex-col gap-6">
          
          {/* HORIZONTAL WORKSPACE TABS */}
          <div className="bg-white border border-slate-100 p-2 rounded-2xl flex items-center justify-between flex-wrap gap-2 shadow-sm">
            <div className="flex gap-1" id="workspace_tab_triggers">
              <button
                id="btn_tab_backtest"
                onClick={() => setActiveTab("backtest")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition ${
                  activeTab === "backtest" 
                    ? "bg-slate-900 text-white" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Activity className="h-4 w-4" />
                Backtest Historique
              </button>
              
              <button
                id="btn_tab_simulator"
                onClick={() => setActiveTab("simulator")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition ${
                  activeTab === "simulator" 
                    ? "bg-slate-900 text-white" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Play className="h-4 w-4" />
                Simulateur en Direct
              </button>

              <button
                id="btn_tab_ai_advisor"
                onClick={() => setActiveTab("ai_advisor")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition ${
                  activeTab === "ai_advisor" 
                    ? "bg-slate-900 text-white" 
                    : "text-slate-550 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Cpu className="h-4 w-4 text-emerald-500" />
                Rapport d&apos;Analyse IA
                {aiReport && <span className="h-1.5 w-1.5 bg-emerald-500 rounded-full"></span>}
              </button>

              <button
                id="btn_tab_indicator_code"
                onClick={() => setActiveTab("indicator_code")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition ${
                  activeTab === "indicator_code" 
                    ? "bg-slate-900 text-white" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <FileCode className="h-4 w-4" />
                Générateur Pine Script
              </button>

              <button
                id="btn_tab_trader_tools"
                onClick={() => setActiveTab("trader_tools")}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition ${
                  activeTab === "trader_tools" 
                    ? "bg-slate-900 text-white" 
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Compass className="h-4 w-4 text-emerald-500" />
                Outils de Trading
              </button>
            </div>
          </div>

          {/* VIEW: 1. BACKTEST TAB */}
          {activeTab === "backtest" && backtestResult && (
            <div className="space-y-6 animate-fade-in" id="backtest_viewport">
              
              {/* PRIMARY STATS GRID */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4" id="backtest_stats_grid">
                
                <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm relative overflow-hidden">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">Taux de Réussite</span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-sans text-slate-900">
                      {backtestResult.metrics.winRate.toFixed(1)}%
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">Win Rate</span>
                  </div>
                  <div className="absolute right-3 bottom-3 opacity-10 text-slate-900">
                    <TrendingUp className="h-10 w-10 text-emerald-600" />
                  </div>
                </div>

                <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm relative overflow-hidden">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">Net Profit (Pips)</span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className={`text-2xl font-bold font-sans ${backtestResult.metrics.netPips >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                      {backtestResult.metrics.netPips >= 0 ? "+" : ""}{backtestResult.metrics.netPips.toFixed(1)}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">pips</span>
                  </div>
                  <div className="absolute right-3 bottom-3 opacity-10 text-slate-900">
                    <Wallet className="h-10 w-10 text-emerald-500" />
                  </div>
                </div>

                <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm relative overflow-hidden">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">Max Drawdown</span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="text-2xl font-bold font-sans text-rose-600">
                      -{backtestResult.metrics.maxDrawdownPips.toFixed(0)}
                    </span>
                    <span className="text-[10px] text-slate-450 font-mono">pips</span>
                  </div>
                  <div className="absolute right-3 bottom-3 opacity-10 text-slate-900">
                    <AlertTriangle className="h-10 w-10 text-rose-600" />
                  </div>
                </div>

                <div className="bg-white border border-slate-100 p-4 rounded-2xl shadow-sm relative overflow-hidden">
                  <span className="block text-[11px] font-bold text-slate-400 uppercase tracking-wide">Profit Factor</span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className={`text-2xl font-bold font-sans ${backtestResult.metrics.profitFactor >= 1.5 ? "text-emerald-700" : "text-slate-800"}`}>
                      {backtestResult.metrics.profitFactor}
                    </span>
                    <span className="text-[10px] text-slate-400 font-mono">R:R fac</span>
                  </div>
                  <div className="absolute right-3 bottom-3 opacity-10 text-slate-900">
                    <Activity className="h-10 w-10 text-slate-400" />
                  </div>
                </div>

              </div>

              {/* INTEGRATED HISTORICAL CHARTS CONTAINER */}
              <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-5">
                
                {/* Visual Selectors on top of Chart */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-emerald-500" />
                      Visualisation Intraday : Bougies 15M / {selectedPair.symbol}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Sélectionnez une journée de trading pour inspecter les traces de breakout
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Jour :</span>
                    <select
                      id="chart_day_select"
                      value={selectedDay}
                      onChange={(e) => setSelectedDay(e.target.value)}
                      className="text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-emerald-500 rounded-lg p-1.5 font-mono font-semibold"
                    >
                      {uniqueDatesList.map((dt) => {
                        const count = backtestResult.trades.filter(t => t.date === dt).length;
                        return (
                          <option key={dt} value={dt}>
                            {dt} {count > 0 ? `(${count} Position${count > 1 ? "s" : ""})` : "(Pas de signal)"}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {/* HISTORICAL CHART CONTAINER */}
                <div id="svg_forex_candle_viewport" className="relative h-80 bg-slate-900 rounded-xl overflow-hidden p-3 border border-slate-800">
                  {selectedDayCandles.length > 0 ? (
                    <svg className="w-full h-full" viewBox="0 0 1000 300" preserveAspectRatio="none">
                      {/* Grid Lines */}
                      <line x1="0" y1="75" x2="1000" y2="75" stroke="#1f2937" strokeDasharray="3,3" />
                      <line x1="0" y1="150" x2="1000" y2="150" stroke="#1f2937" strokeDasharray="3,3" />
                      <line x1="0" y1="225" x2="1000" y2="225" stroke="#1f2937" strokeDasharray="3,3" />

                      {/* Hourly vertical indicators */}
                      {selectedDayCandles.map((c, idx) => {
                        const h = parseInt(c.time.split(":")[0], 10);
                        const m = parseInt(c.time.split(":")[1], 10);
                        const isHour = m === 0;
                        if (!isHour) return null;
                        
                        const x = (idx / selectedDayCandles.length) * 1000;
                        return (
                          <g key={`v_grid_${idx}`}>
                            <line x1={x} y1="0" x2={x} y2="300" stroke="#1f2937" strokeWidth="0.5" />
                            <text x={x + 3} y="290" fill="#4b5563" className="text-[8px] font-mono" textAnchor="start">
                              {c.time}
                            </text>
                          </g>
                        );
                      })}

                      {/* London Session (Hour 8:00 to 9:00 Area highlight) */}
                      {(() => {
                        const startIndex = selectedDayCandles.findIndex(c => c.time === "08:00");
                        const endIndex = selectedDayCandles.findIndex(c => c.time === "09:00");
                        if (startIndex !== -1 && endIndex !== -1 && selectedDayRange) {
                          const x1 = (startIndex / selectedDayCandles.length) * 1000;
                          const x2 = (endIndex / selectedDayCandles.length) * 1000;
                          const width = x2 - x1;
                          
                          // Normalize y coordinates
                          const yMax = chartYBounds.max;
                          const yMin = chartYBounds.min;
                          const yDiff = yMax - yMin;
                          
                          const yHigh = 300 - ((selectedDayRange.high - yMin) / yDiff) * 300;
                          const yLow = 300 - ((selectedDayRange.low - yMin) / yDiff) * 300;
                          const height = yLow - yHigh;

                          return (
                            <g>
                              {/* 8-9h London Range Shaded area */}
                              <rect x={x1} y="0" width={width} height="300" fill="#3b82f6" fillOpacity="0.08" />
                              <rect x={x1} y={yHigh} width={width} height={height} fill="#3b82f6" fillOpacity="0.15" stroke="#3b82f6" strokeWidth="1" strokeDasharray="4,4" />
                              
                              {/* Strategy Trigger Dashed lines for breakout */}
                              {/* Buy Breakout boundary */}
                              {(() => {
                                const yBuyTrig = 300 - ((selectedDayRange.breakUp - yMin) / yDiff) * 300;
                                return (
                                  <line x1="0" y1={yBuyTrig} x2="1000" y2={yBuyTrig} stroke="#10b981" strokeWidth="1" strokeDasharray="5,3" opacity="0.6" />
                                );
                              })()}
                              
                              {/* Sell Breakout boundary */}
                              {(() => {
                                const ySellTrig = 300 - ((selectedDayRange.breakDown - yMin) / yDiff) * 300;
                                return (
                                  <line x1="0" y1={ySellTrig} x2="1000" y2={ySellTrig} stroke="#f43f5e" strokeWidth="1" strokeDasharray="5,3" opacity="0.6" />
                                );
                              })()}

                              {/* London range bracket description */}
                              <text x={x1 + 4} y="18" fill="#60a5fa" className="text-[9px] font-mono font-bold">
                                RANGE LONDRES (8h-9h)
                              </text>
                            </g>
                          );
                        }
                        return null;
                      })()}

                      {/* Render indicators if activated and computed */}
                      {/* SMA Line path */}
                      {indicators.smaEnabled && selectedDayIndicators?.sma && (() => {
                        const yMax = chartYBounds.max;
                        const yMin = chartYBounds.min;
                        const yDiff = yMax - yMin;
                        const points = selectedDayIndicators.sma.map((val, idx) => {
                          const x = (idx / selectedDayCandles.length) * 1000;
                          const y = 300 - ((val - yMin) / yDiff) * 300;
                          return `${x},${y}`;
                        }).join(" ");
                        return <polyline points={points} fill="none" stroke="#f59e0b" strokeWidth="1.5" opacity="0.8" />;
                      })()}

                      {/* Bollinger Bands upper & lower shadows */}
                      {indicators.bbEnabled && selectedDayIndicators?.bbUpper && selectedDayIndicators?.bbLower && (() => {
                        const yMax = chartYBounds.max;
                        const yMin = chartYBounds.min;
                        const yDiff = yMax - yMin;
                        
                        const upperPoints = selectedDayIndicators.bbUpper.map((val, idx) => {
                          const x = (idx / selectedDayCandles.length) * 1000;
                          const y = 300 - ((val - yMin) / yDiff) * 300;
                          return `${x},${y}`;
                        }).join(" ");

                        const lowerPoints = selectedDayIndicators.bbLower.map((val, idx) => {
                          const x = (idx / selectedDayCandles.length) * 1000;
                          const y = 300 - ((val - yMin) / yDiff) * 300;
                          return `${x},${y}`;
                        }).join(" ");

                        return (
                          <g opacity="0.3">
                            <polyline points={upperPoints} fill="none" stroke="#a855f7" strokeWidth="1" strokeDasharray="2,2" />
                            <polyline points={lowerPoints} fill="none" stroke="#a855f7" strokeWidth="1" strokeDasharray="2,2" />
                          </g>
                        );
                      })()}

                      {/* Candlestick drawing */}
                      {selectedDayCandles.map((c, idx) => {
                        const x = (idx / selectedDayCandles.length) * 1000;
                        const width2 = (1 / selectedDayCandles.length) * 1000 * 0.7; // 70% bar width
                        
                        const yMax = chartYBounds.max;
                        const yMin = chartYBounds.min;
                        const yDiff = yMax - yMin;

                        const yOpen = 300 - ((c.open - yMin) / yDiff) * 300;
                        const yClose = 300 - ((c.close - yMin) / yDiff) * 300;
                        const yHigh = 300 - ((c.high - yMin) / yDiff) * 300;
                        const yLow = 300 - ((c.low - yMin) / yDiff) * 300;

                        const isGreen = c.close >= c.open;
                        const color = isGreen ? "#10b981" : "#ef4444";

                        return (
                          <g key={`cand_${idx}`}>
                            {/* Wick / Shadow */}
                            <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1" />
                            {/* Real Candle Body */}
                            <rect
                              x={x - width2 / 2}
                              y={Math.min(yOpen, yClose)}
                              width={width2}
                              height={Math.max(1.5, Math.abs(yOpen - yClose))}
                              fill={color}
                              stroke={color}
                              strokeWidth="0.5"
                            />
                          </g>
                        );
                      })}

                      {/* Display executions / Entries & exits of trades */}
                      {selectedDayTrades.map((t, idx) => {
                        const entryCandleIdx = selectedDayCandles.findIndex(c => c.time === t.entryTime);
                        const exitCandleIdx = selectedDayCandles.findIndex(c => c.time === t.exitTime);

                        if (entryCandleIdx === -1) return null;

                        const xEntry = (entryCandleIdx / selectedDayCandles.length) * 1000;
                        const yMax = chartYBounds.max;
                        const yMin = chartYBounds.min;
                        const yDiff = yMax - yMin;
                        const yEntry = 300 - ((t.entryPrice - yMin) / yDiff) * 300;

                        const isWin = t.pips > 0;

                        return (
                          <g key={`trade_draw_${idx}`}>
                            {/* ENTRY POINT ARROW */}
                            {t.type === "BUY" ? (
                              <path
                                d={`M ${xEntry} ${yEntry + 15} L ${xEntry - 6} ${yEntry + 25} L ${xEntry + 6} ${yEntry + 25} Z`}
                                fill="#10b981"
                                stroke="#065f46"
                                strokeWidth="1"
                              />
                            ) : (
                              <path
                                d={`M ${xEntry} ${yEntry - 15} L ${xEntry - 6} ${yEntry - 25} L ${xEntry + 6} ${yEntry - 25} Z`}
                                fill="#f43f5e"
                                stroke="#9f1239"
                                strokeWidth="1"
                              />
                            )}

                            {/* Label Entry */}
                            <text
                              x={xEntry}
                              y={t.type === "BUY" ? yEntry + 34 : yEntry - 29}
                              fill={t.type === "BUY" ? "#34d399" : "#fb7185"}
                              fontSize="8"
                              fontWeight="bold"
                              fontFamily="monospace"
                              textAnchor="middle"
                            >
                              {t.type === "BUY" ? "BUY STOP" : "SELL STOP"}
                            </text>

                            {/* EXIT POINT AND CONNECTOR ARROW */}
                            {exitCandleIdx !== -1 && (() => {
                              const xExit = (exitCandleIdx / selectedDayCandles.length) * 1000;
                              const yExit = 300 - ((t.exitPrice - yMin) / yDiff) * 300;

                              return (
                                <g>
                                  {/* Connector line */}
                                  <line
                                    x1={xEntry}
                                    y1={yEntry}
                                    x2={xExit}
                                    y2={yExit}
                                    stroke={isWin ? "#10b981" : "#ef4444"}
                                    strokeWidth="1.2"
                                    strokeDasharray="2,2"
                                    opacity="0.8"
                                  />
                                  {/* Exit Mark */}
                                  <circle cx={xExit} cy={yExit} r="4" fill={isWin ? "#10b981" : "#ef4444"} stroke="#111827" strokeWidth="1" />
                                  <text
                                    x={xExit}
                                    y={yExit - 8}
                                    fill={isWin ? "#34d399" : "#fb7185"}
                                    fontSize="8"
                                    fontWeight="bold"
                                    fontFamily="monospace"
                                    textAnchor="middle"
                                  >
                                    Exit ({t.result}) {t.pips > 0 ? "+" : ""}{t.pips.toFixed(1)}p
                                  </text>
                                </g>
                              );
                            })()}
                          </g>
                        );
                      })}
                    </svg>
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-xs">
                      Aucune donnée à afficher pour cette journée.
                    </div>
                  )}

                  {/* FLOAT Legend */}
                  <div className="absolute top-3 left-3 bg-slate-950/80 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-slate-800 flex items-center gap-3 text-[10px] font-mono">
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded bg-emerald-500"></span>
                      <span className="text-slate-300">Achat</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="w-2 h-2 rounded bg-rose-500"></span>
                      <span className="text-slate-300">Vente</span>
                    </div>
                    {indicators.smaEnabled && (
                      <div className="flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-amber-500 inline-block"></span>
                        <span className="text-slate-300">SMA ({indicators.smaPeriod})</span>
                      </div>
                    )}
                    {indicators.bbEnabled && (
                      <div className="flex items-center gap-1">
                        <span className="w-3 h-0.5 bg-purple-500 inline-block border-dashed"></span>
                        <span className="text-slate-300">BB ({indicators.bbPeriod})</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* AUXILIARY OSCILLATOR PANEL (RSI / ATR) */}
                {(indicators.rsiEnabled || indicators.atrEnabled) && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* RSI PANEL */}
                    {indicators.rsiEnabled && selectedDayIndicators?.rsi && (
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 h-28 relative">
                        <span className="text-[10px] uppercase font-mono text-slate-400 absolute top-2 left-2">
                          Relative Strength Index (RSI {indicators.rsiPeriod})
                        </span>
                        
                        <svg className="w-full h-full pt-6 pb-2" viewBox="0 0 1000 60" preserveAspectRatio="none">
                          {/* Oversold Overbought horizontal guides */}
                          <line x1="0" y1="18" x2="1000" y2="18" stroke="#374151" strokeDasharray="3,3" />
                          <text x="5" y="15" fill="#9ca3af" fontSize="7" fontFamily="monospace">70</text>
                          <line x1="0" y1="42" x2="1000" y2="42" stroke="#374151" strokeDasharray="3,3" />
                          <text x="5" y="47" fill="#9ca3af" fontSize="7" fontFamily="monospace">30</text>

                          {/* RSI Line path */}
                          {(() => {
                            const pts = selectedDayIndicators.rsi.map((val, idx) => {
                              const x = (idx / selectedDayCandles.length) * 1000;
                              // RSI range 0-100 translated to 0-60 height
                              const y = 60 - (val / 100) * 60;
                              return `${x},${y}`;
                            }).join(" ");
                            return <polyline points={pts} fill="none" stroke="#2563eb" strokeWidth="1.2" />;
                          })()}
                        </svg>
                      </div>
                    )}

                    {/* ATR PANEL */}
                    {indicators.atrEnabled && selectedDayIndicators?.atr && (
                      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3 h-28 relative">
                        <span className="text-[10px] uppercase font-mono text-slate-400 absolute top-2 left-2">
                          Average True Range (ATR {indicators.atrPeriod}) — Volatilité en Pips
                        </span>

                        <svg className="w-full h-full pt-6 pb-2" viewBox="0 0 1000 60" preserveAspectRatio="none">
                          {/* ATR Line path */}
                          {(() => {
                            const atrValues = selectedDayIndicators.atr;
                            const maxAtr = Math.max(...atrValues, 0.0005);
                            const minAtr = Math.min(...atrValues, 0);
                            const range = maxAtr - minAtr;

                            const pts = atrValues.map((val, idx) => {
                              const x = (idx / selectedDayCandles.length) * 1000;
                              const y = 60 - ((val - minAtr) / (range || 1)) * 50;
                              return `${x},${y}`;
                            }).join(" ");
                            return <polyline points={pts} fill="none" stroke="#65a30d" strokeWidth="1.2" />;
                          })()}
                        </svg>
                        
                        {/* Current ATR indicator floating label */}
                        {(() => {
                          const currentVal = selectedDayIndicators.atr[selectedDayIndicators.atr.length - 1];
                          const pipMultiplier = selectedPair.pipSize;
                          const pipsAtr = currentVal / pipMultiplier;
                          return (
                            <span className="absolute bottom-2 right-2 text-[9px] font-mono text-lime-400 bg-black/60 px-1 py-0.5 rounded">
                              ATR act: {pipsAtr.toFixed(1)} pips
                            </span>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* CHARTS GRID AT BAR CHART BY DAY */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

                {/* DYNAMIC EQUITY CURVE LINE CHART */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-emerald-500" />
                      Évolution du Solde (Courbe de Capital)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Solde virtuel de départ : $10,000. Balance finale estimée : ${backtestResult.metrics.finalBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </p>
                  </div>

                  <div className="h-44 bg-slate-50 border border-slate-100 rounded-xl relative p-3">
                    {backtestResult.trades.length > 0 ? (
                      (() => {
                        // Generate balance history trade-by-trade
                        let balance = 10000;
                        const balanceLog = [10000];
                        backtestResult.trades.forEach((t) => {
                          balance += t.pips * 10; // $10 per pip
                          balanceLog.push(balance);
                        });

                        const maxBal = Math.max(...balanceLog);
                        const minBal = Math.min(...balanceLog);
                        const diff = maxBal - minBal;
                        const yMin = minBal - (diff * 0.1 || 100);
                        const yMax = maxBal + (diff * 0.1 || 100);
                        const yRange = yMax - yMin;

                        const points = balanceLog.map((bal, idx) => {
                          const x = (idx / (balanceLog.length - 1)) * 960 + 20;
                          const y = 160 - ((bal - yMin) / yRange) * 140;
                          return `${x},${y}`;
                        }).join(" ");

                        return (
                          <motion.svg
                            className="w-full h-full"
                            viewBox="0 0 1000 176"
                            preserveAspectRatio="none"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ duration: 0.6 }}
                          >
                            {/* Zero balance indicator */}
                            <line x1="20" y1="160" x2="980" y2="160" stroke="#e2e8f0" strokeWidth="1" />
                            
                            {/* Under gradient fill */}
                            {(() => {
                              const fillPoints = `20,160 ${points} 980,160`;
                              return (
                                <motion.polygon
                                  points={fillPoints}
                                  fill="url(#capitalGrad)"
                                  initial={{ opacity: 0 }}
                                  animate={{ opacity: 0.15 }}
                                  transition={{ duration: 1, delay: 0.6 }}
                                />
                              );
                            })()}

                            <defs>
                              <linearGradient id="capitalGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" />
                                <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                              </linearGradient>
                            </defs>

                            {/* Line Path */}
                            <motion.polyline
                              points={points}
                              fill="none"
                              stroke="#10b981"
                              strokeWidth="2.5"
                              initial={{ pathLength: 0, opacity: 0 }}
                              animate={{ pathLength: 1, opacity: 1 }}
                              transition={{ duration: 1.2, ease: "easeInOut", delay: 0.2 }}
                            />

                            {/* Dots coordinates */}
                            {balanceLog.map((bal, idx) => {
                              const x = (idx / (balanceLog.length - 1)) * 960 + 20;
                              const y = 160 - ((bal - yMin) / yRange) * 140;
                              return (
                                <g key={`cap_pt_${idx}`}>
                                  <motion.circle
                                    cx={x}
                                    cy={y}
                                    r="2.5"
                                    fill="#047857"
                                    stroke="#ffffff"
                                    strokeWidth="0.8"
                                    className="hover:scale-150 transition-transform cursor-pointer"
                                    initial={{ scale: 0, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    transition={{
                                      type: "spring",
                                      stiffness: 260,
                                      damping: 20,
                                      delay: 0.3 + (idx / balanceLog.length) * 0.7
                                    }}
                                  />
                                </g>
                              );
                            })}
                          </motion.svg>
                        );
                      })()
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs">
                        Aucune transaction exécutée dans ce backtest pour tracer la courbe.
                      </div>
                    )}
                    
                    {/* Floating balance indicators */}
                    {backtestResult.trades.length > 0 && (
                      <div className="absolute top-2 right-2 bg-white border border-slate-100 px-2 py-1 rounded text-[10px] font-mono shadow-sm flex items-center gap-1.5">
                        <span className="text-slate-500 font-bold">Solde Actuel :</span>
                        <span className="font-bold text-emerald-600">${backtestResult.metrics.finalBalance.toLocaleString()}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* DAY OF WEEK PERFORMANCE BAR CHART */}
                <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5 font-sans">
                        <BarChart3 className="w-4 h-4 text-emerald-500" />
                        Gains / Pertes par Jour de la Semaine
                      </h3>
                      <span className="text-[10px] font-mono font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                        Breakout Performance
                      </span>
                    </div>
                    <p className="text-xs text-slate-400">
                      Analyse de la rentabilité (Lundi au Vendredi) en nombre cumulé de pips.
                    </p>
                  </div>

                  {/* SVG Bar Chart */}
                  <div className="h-44 bg-slate-50 border border-slate-100 rounded-xl relative p-3 flex items-center justify-center">
                    {backtestResult.trades.length > 0 ? (
                      <div className="w-full h-full relative group">
                        <svg className="w-full h-full" viewBox="0 0 500 150" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="positiveGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#10b981" />
                              <stop offset="100%" stopColor="#059669" />
                            </linearGradient>
                            <linearGradient id="negativeGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor="#f43f5e" />
                              <stop offset="100%" stopColor="#e11d48" />
                            </linearGradient>
                          </defs>

                          {/* Zero baseline */}
                          <line x1="10" y1="75" x2="490" y2="75" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="3,3" />

                          {/* Render Bars */}
                          {dayPerformanceData.map((day, idx) => {
                            const isPositive = day.pips >= 0;
                            const barWidth = 36;
                            const x = (idx * 96) + 48; // Centers: Lundi: 48, Mardi: 144, Mercredi: 240, ...
                            
                            // Bar geometries
                            let barHeight = 0;
                            let y = 75;
                            if (maxAbsPips > 0) {
                              barHeight = (Math.abs(day.pips) / maxAbsPips) * 60;
                            }
                            // Keep a tiny 2px height if pips = 0 but have trades, to indicate action
                            if (barHeight === 0 && day.tradesCount > 0) {
                              barHeight = 2;
                            }
                            
                            if (isPositive) {
                              y = 75 - barHeight;
                            }

                            const isHovered = hoveredDayIndex === idx;

                            return (
                              <g 
                                key={`dbar_${idx}`}
                                onMouseEnter={() => setHoveredDayIndex(idx)}
                                onMouseLeave={() => setHoveredDayIndex(null)}
                                className="cursor-pointer"
                              >
                                {/* Invisible touch/hover target of full height */}
                                <rect
                                  x={x - 40}
                                  y="5"
                                  width="80"
                                  height="140"
                                  fill="transparent"
                                />

                                {/* Bar shape */}
                                <motion.rect
                                  x={x - barWidth / 2}
                                  y={y}
                                  width={barWidth}
                                  height={barHeight}
                                  rx="4"
                                  fill={isPositive ? "url(#positiveGrad)" : "url(#negativeGrad)"}
                                  initial={{ scaleY: 0, originY: isPositive ? 1 : 0 }}
                                  animate={{ 
                                    scaleY: 1,
                                    opacity: hoveredDayIndex === null || isHovered ? 1 : 0.6,
                                  }}
                                  transition={{ type: "spring", stiffness: 100, damping: 15, delay: idx * 0.05 }}
                                />

                                {/* Value label on top/bottom of bar */}
                                <text
                                  x={x}
                                  y={isPositive ? y - 6 : y + barHeight + 12}
                                  textAnchor="middle"
                                  className={`text-[9.5px] font-mono font-bold ${isPositive ? "fill-emerald-600" : "fill-rose-600"}`}
                                >
                                  {day.pips >= 0 ? "+" : ""}{day.pips.toFixed(1)}
                                </text>

                                {/* Day name below */}
                                <text
                                  x={x}
                                  y="145"
                                  textAnchor="middle"
                                  className={`text-[10px] uppercase font-bold tracking-wider font-sans transition-colors ${isHovered ? "fill-emerald-600 font-extrabold" : "fill-slate-400"}`}
                                >
                                  {day.dayName}
                                </text>
                              </g>
                            );
                          })}
                        </svg>

                        {/* Floating Tooltips on hover */}
                        <AnimatePresence>
                          {hoveredDayIndex !== null && (
                            <motion.div
                              initial={{ opacity: 0, y: 10, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 5 }}
                              className="absolute top-1 left-1/2 -translate-x-1/2 bg-slate-900/95 text-white backdrop-blur-sm p-2 rounded-lg text-[10px] space-y-1 shadow-md border border-slate-800 z-10 w-44 font-mono pointer-events-none"
                            >
                              <div className="flex justify-between items-center border-b border-slate-800 pb-1">
                                <span className="font-bold text-slate-300 font-sans uppercase">
                                  {dayPerformanceData[hoveredDayIndex].dayName}
                                </span>
                                <span className="text-[10px] text-slate-400">Stats Breakout</span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-450">Trades exécutés:</span>
                                <span className="font-bold text-slate-200">
                                  {dayPerformanceData[hoveredDayIndex].tradesCount}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-450">Taux de réussite:</span>
                                <span className={`font-bold ${dayPerformanceData[hoveredDayIndex].winRate >= 50 ? "text-emerald-400" : "text-rose-400"}`}>
                                  {dayPerformanceData[hoveredDayIndex].winRate.toFixed(1)}%
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-slate-450">Performance nette:</span>
                                <span className={`font-bold ${dayPerformanceData[hoveredDayIndex].pips >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                                  {dayPerformanceData[hoveredDayIndex].pips >= 0 ? "+" : ""}{dayPerformanceData[hoveredDayIndex].pips.toFixed(1)} pips
                                </span>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center text-slate-400 text-xs text-center px-4">
                        Aucune transaction exécutée dans ce backtest pour répartir les gains.
                      </div>
                    )}
                  </div>

                  {/* Summary Footer Row */}
                  <div className="grid grid-cols-5 gap-1 pt-2 border-t border-slate-100">
                    {dayPerformanceData.map((day, idx) => {
                      const isPositive = day.pips >= 0;
                      return (
                        <div 
                          key={`foot_${idx}`} 
                          onMouseEnter={() => setHoveredDayIndex(idx)}
                          onMouseLeave={() => setHoveredDayIndex(null)}
                          className={`text-center p-1 rounded-lg transition ${hoveredDayIndex === idx ? "bg-slate-50 border border-slate-200/60" : "border border-transparent"}`}
                        >
                          <span className="block text-[8px] font-bold text-slate-400 uppercase font-sans truncate">{day.dayName}</span>
                          <span className={`block text-[10px] font-mono font-bold truncate ${day.tradesCount === 0 ? "text-slate-350" : isPositive ? "text-emerald-600" : "text-rose-600"}`}>
                            {day.tradesCount === 0 ? "—" : `${day.pips >= 0 ? "+" : ""}${day.pips.toFixed(0)}`}
                          </span>
                          <span className="block text-[7px] font-mono text-slate-400 truncate">
                            {day.tradesCount > 0 ? `${day.winRate.toFixed(0)}% WR` : "0 trade"}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* ACTION LOG & DETAILED TRADE INDEX */}
              <div className="bg-white border border-slate-100 rounded-2xl shadow-sm overflow-hidden" id="historical_trades_log">
                
                <div className="p-5 pb-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <List className="w-4 h-4 text-slate-400" />
                      Journal des Transactions Backtestées ({backtestResult.trades.length})
                    </h3>
                  </div>

                  {/* Filter selector tabs */}
                  <div className="flex gap-1 bg-slate-100 p-0.5 rounded-lg text-[10px]">
                    <button
                      onClick={() => setTradeFilter("ALL")}
                      className={`px-3 py-1 font-bold rounded-md transition ${tradeFilter === "ALL" ? "bg-white text-slate-850 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                    >
                      Tous
                    </button>
                    <button
                      onClick={() => setTradeFilter("WIN")}
                      className={`px-3 py-1 font-bold rounded-md transition ${tradeFilter === "WIN" ? "bg-white text-emerald-600 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                    >
                      Gagnants
                    </button>
                    <button
                      onClick={() => setTradeFilter("LOSS")}
                      className={`px-3 py-1 font-bold rounded-md transition ${tradeFilter === "LOSS" ? "bg-white text-rose-600 shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                    >
                      Perdants
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/70 border-b border-slate-100 text-[10px] font-bold text-slate-450 uppercase tracking-wider font-mono">
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Type</th>
                        <th className="py-3 px-4">Entrée</th>
                        <th className="py-3 px-4">Sortie (Temps)</th>
                        <th className="py-3 px-4">Prix Entrée</th>
                        <th className="py-3 px-4">Prix Sortie</th>
                        <th className="py-3 px-4">Résultat</th>
                        <th className="py-3 px-4 text-right">Gain / Perte</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs font-mono">
                      {filteredBacktestTrades.length > 0 ? (
                        filteredBacktestTrades.map((t, idx) => {
                          const isWin = t.pips > 0;
                          return (
                            <tr
                              key={t.id + idx}
                              className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                              onClick={() => {
                                setSelectedDay(t.date);
                                const el = document.getElementById("svg_forex_candle_viewport");
                                if (el) el.scrollIntoView({ behavior: "smooth" });
                              }}
                            >
                              <td className="py-3 px-4 font-semibold text-slate-700">{t.date}</td>
                              <td className="py-3 px-4">
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${t.type === "BUY" ? "bg-emerald-50 text-emerald-600 border border-emerald-100" : "bg-rose-50 text-rose-600 border border-rose-100"}`}>
                                  {t.type === "BUY" ? "ACHAT" : "VENTE"}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-slate-500">{t.entryTime}</td>
                              <td className="py-3 px-4 text-slate-500">
                                {t.exitTime} <span className="text-[10px] text-slate-400">({t.result})</span>
                              </td>
                              <td className="py-3 px-4 font-semibold text-slate-650">{t.entryPrice.toFixed(4)}</td>
                              <td className="py-3 px-4 font-semibold text-slate-650">{t.exitPrice.toFixed(4)}</td>
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-1">
                                  {t.result === "TP" && <CheckCircle className="h-3.5 w-3.5 text-emerald-500" />}
                                  {t.result === "SL" && <XCircle className="h-3.5 w-3.5 text-rose-500" />}
                                  {t.result === "EOD" && <Info className="h-3.5 w-3.5 text-blue-500" />}
                                  <span className="font-sans font-bold text-[10px] uppercase">
                                    {t.result === "TP" ? "Take Profit" : t.result === "SL" ? "Stop Loss" : "Square EOD"}
                                  </span>
                                </div>
                              </td>
                              <td className={`py-3 px-4 text-right font-bold text-sm ${isWin ? "text-emerald-600" : "text-rose-600"}`}>
                                {isWin ? "+" : ""}{t.pips.toFixed(1)} pips
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={8} className="py-8 text-center text-slate-400 text-xs">
                            Aucune transaction trouvée correspondant aux critères de filtrage.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="bg-slate-50 p-4 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                  <span>* Cliquez sur une transaction pour l&apos;inspecter visuellement sur le graphique principal de bougies.</span>
                  <span>Solde de départ de test : $10,000 | Pips: $10/unité</span>
                </div>
              </div>

            </div>
          )}

          {/* VIEW: 2. LIVE SIMULATOR TAB */}
          {activeTab === "simulator" && (
            <div className="space-y-6 animate-fade-in" id="live_simulation_viewport">
              
              <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-slate-100">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                      <Play className="w-4 h-4 text-emerald-500" />
                      Environnement de Trading en Direct (Simulation accélérée)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Visualisez l&apos;algorithme prendre automatiquement des positions à la cassure de la session de Londres de 8h à 9h de manière interactive.
                    </p>
                  </div>

                  {/* Day picker for simulator to trade */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-500">Choisir un jour :</span>
                    <select
                      id="sim_day_picker"
                      disabled={isSimPlaying}
                      value={simDay}
                      onChange={(e) => {
                        setSimDay(e.target.value);
                        setSimCurrentIndex(0);
                        setSimCompletedTrades([]);
                        setSimActivePosition(null);
                        setSimAlerts([]);
                      }}
                      className="text-xs bg-slate-50 border border-slate-200 focus:outline-none focus:border-emerald-500 rounded-lg p-1.5 font-mono font-semibold disabled:opacity-50"
                    >
                      {uniqueDatesList.map(dt => (
                        <option key={`p_sim_${dt}`} value={dt}>
                          {dt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* SIMULATION ENGINE LIGHT CONTROLS */}
                <div className="flex flex-wrap items-center justify-between gap-4 bg-slate-50 p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-2">
                    {isSimPlaying ? (
                      <button
                        id="sim_btn_pause"
                        onClick={pauseSimulation}
                        className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold rounded-xl text-xs tracking-wider transition active:scale-95"
                      >
                        <Pause className="h-4.5 w-4.5" />
                        PAUSER
                      </button>
                    ) : (
                      <button
                        id="sim_btn_play"
                        onClick={startSimulation}
                        className="flex items-center gap-2 px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-white font-bold rounded-xl text-xs tracking-wider transition active:scale-95"
                      >
                        <Play className="h-4.5 w-4.5" fill="white" />
                        LANCER SIM
                      </button>
                    )}

                    <button
                      id="sim_btn_reset"
                      onClick={resetSimulation}
                      className="p-2 bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:border-slate-300 rounded-xl transition"
                      title="Réinitialiser la journée"
                    >
                      <RotateCcw className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  {/* Speed Switcher */}
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-bold text-slate-400 uppercase font-mono">Vitesse :</span>
                    <div className="flex bg-white border border-slate-250 p-0.5 rounded-lg text-xs" id="sim_speed_selectors">
                      {[1, 5, 12].map((v) => (
                        <button
                          key={`spd_${v}`}
                          onClick={() => setSimSpeed(v)}
                          className={`px-3 py-1 font-bold rounded-md transition ${simSpeed === v ? "bg-slate-900 text-white" : "text-slate-500 hover:text-slate-900"}`}
                        >
                          {v}x
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Visual Status Tag */}
                  <div className="flex items-center gap-2 font-mono text-[11px] font-bold">
                    <span className="text-slate-450 uppercase">Statut Algo :</span>
                    {isSimPlaying ? (
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 animate-pulse rounded-full flex items-center gap-1.5 font-sans">
                        <span className="h-1.5 w-1.5 bg-emerald-600 rounded-full"></span>
                        AUTOMATISÉ ACTIF
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full flex items-center gap-1.5 font-sans">
                        <span className="h-1.5 w-1.5 bg-slate-500 rounded-full"></span>
                        SUSPENDU
                      </span>
                    )}
                  </div>
                </div>

                {/* INTERACTIVE COMPREHENSIVE SIMULATOR GRAPHIC */}
                <div className="relative h-72 bg-slate-950 rounded-xl overflow-hidden p-3 border border-slate-900">
                  {simDayCandles.length > 0 ? (
                    (() => {
                      // Sub-slice candles up to simCurrentIndex
                      const printedCandles = simDayCandles.slice(0, simCurrentIndex + 1);
                      const currentCandle = simDayCandles[simCurrentIndex] || simDayCandles[0];
                      
                      // Calculate chart bounds on that slice for dynamic range tracking
                      const highs = printedCandles.map(c => c.high);
                      const lows = printedCandles.map(c => c.low);
                      const maxVal = Math.max(...highs, currentCandle.high);
                      const minVal = Math.min(...lows, currentCandle.low);
                      const diff = maxVal - minVal;
                      const yMin = minVal - (diff * 0.1 || 0.001);
                      const yMax = maxVal + (diff * 0.1 || 0.001);
                      const yDiff = yMax - yMin;

                      return (
                        <svg className="w-full h-full" viewBox="0 0 1000 300" preserveAspectRatio="none">
                          <line x1="0" y1="75" x2="1000" y2="75" stroke="#111827" strokeDasharray="3,3" />
                          <line x1="0" y1="150" x2="1000" y2="150" stroke="#111827" strokeDasharray="3,3" />
                          <line x1="0" y1="225" x2="1000" y2="225" stroke="#111827" strokeDasharray="3,3" />

                          {/* Time grid lines */}
                          {printedCandles.map((c, idx) => {
                            const m = parseInt(c.time.split(":")[1], 10);
                            if (m !== 0) return null;
                            const x = (idx / simDayCandles.length) * 1000;
                            return (
                              <g key={`v_sim_grid_${idx}`}>
                                <line x1={x} y1="0" x2={x} y2="300" stroke="#111827" strokeWidth="0.8" />
                                <text x={x + 3} y="290" fill="#4b5563" className="text-[8px] font-mono">
                                  {c.time}
                                </text>
                              </g>
                            );
                          })}

                          {/* Highlight range if reached index of open */}
                          {simDayRange && simCurrentIndex >= simDayCandles.findIndex(c => c.time === "09:00") && (() => {
                            const startIndex = simDayCandles.findIndex(c => c.time === "08:00");
                            const endIndex = simDayCandles.findIndex(c => c.time === "09:00");
                            const x1 = (startIndex / simDayCandles.length) * 1000;
                            const x2 = (endIndex / simDayCandles.length) * 1000;
                            const yHigh = 300 - ((simDayRange.high - yMin) / yDiff) * 300;
                            const yLow = 300 - ((simDayRange.low - yMin) / yDiff) * 300;

                            return (
                              <g>
                                <rect x={x1} y="0" width={x2 - x1} height="300" fill="#3b82f6" fillOpacity="0.05" />
                                <rect x={x1} y={yHigh} width={x2 - x1} height={yLow - yHigh} fill="#3b82f6" fillOpacity="0.12" stroke="#3b82f6" strokeWidth="1" strokeDasharray="4,4" />
                                
                                {/* Strategy active lines */}
                                <line x1="0" y1={300 - ((simDayRange.breakUp - yMin) / yDiff) * 300} x2="1000" y2={300 - ((simDayRange.breakUp - yMin) / yDiff) * 300} stroke="#10b981" strokeWidth="1" strokeDasharray="4,4" opacity="0.5" />
                                <line x1="0" y1={300 - ((simDayRange.breakDown - yMin) / yDiff) * 300} x2="1000" y2={300 - ((simDayRange.breakDown - yMin) / yDiff) * 300} stroke="#ef4444" strokeWidth="1" strokeDasharray="4,4" opacity="0.5" />
                              </g>
                            );
                          })()}

                          {/* Candles */}
                          {printedCandles.map((c, idx) => {
                            const x = (idx / simDayCandles.length) * 1000;
                            const prcWidth = (1 / simDayCandles.length) * 1000 * 0.7;

                            const yOpen = 300 - ((c.open - yMin) / yDiff) * 300;
                            const yClose = 300 - ((c.close - yMin) / yDiff) * 300;
                            const yHigh = 300 - ((c.high - yMin) / yDiff) * 300;
                            const yLow = 300 - ((c.low - yMin) / yDiff) * 300;

                            const isGreen = c.close >= c.open;
                            const color = isGreen ? "#10b981" : "#ef4444";

                            return (
                              <g key={`sim_cand_${idx}`}>
                                <line x1={x} y1={yHigh} x2={x} y2={yLow} stroke={color} strokeWidth="1" />
                                <rect
                                  x={x - prcWidth / 2}
                                  y={Math.min(yOpen, yClose)}
                                  width={prcWidth}
                                  height={Math.max(1.5, Math.abs(yOpen - yClose))}
                                  fill={color}
                                  stroke={color}
                                  strokeWidth="0.5"
                                />
                              </g>
                            );
                          })}

                          {/* Plot active position levels */}
                          {simActivePosition && (() => {
                            const pos = simActivePosition;
                            const yPos = 300 - ((pos.entryPrice - yMin) / yDiff) * 300;
                            const yTP = 300 - ((pos.tp - yMin) / yDiff) * 300;
                            const ySL = 300 - ((pos.sl - yMin) / yDiff) * 300;

                            return (
                              <g>
                                {/* Position entry line */}
                                <line x1="0" y1={yPos} x2="1000" y2={yPos} stroke="#3b82f6" strokeWidth="1.2" strokeDasharray="6,4" />
                                <text x="10" y={yPos - 5} fill="#60a5fa" className="text-[9px] font-mono font-bold">
                                  OR. ACTIF {pos.type} @ {pos.entryPrice.toFixed(4)}
                                </text>

                                {/* TP boundary */}
                                <line x1="0" y1={yTP} x2="1000" y2={yTP} stroke="#10b981" strokeWidth="1" />
                                <text x="990" y={yTP - 4} fill="#34d399" className="text-[8px] font-mono" textAnchor="end">
                                  TP (Cible: +{takeProfitPips}p)
                                </text>

                                {/* SL boundary */}
                                <line x1="0" y1={ySL} x2="1000" y2={ySL} stroke="#f43f5e" strokeWidth="1" />
                                <text x="990" y={ySL + 11} fill="#fb7185" className="text-[8px] font-mono" textAnchor="end">
                                  SL (Protect: -{stopLossPips}p)
                                </text>
                              </g>
                            );
                          })()}

                          {/* Completed trades markers */}
                          {simCompletedTrades.map((t, idx) => {
                            const entryCandleIdx = simDayCandles.findIndex(c => c.time === t.entryTime || c.time === "Sim"); // Approximate
                            if (entryCandleIdx === -1) return null;
                            const xEntry = (entryCandleIdx / simDayCandles.length) * 1000;
                            const yEntry = 300 - ((t.entryPrice - yMin) / yDiff) * 300;

                            return (
                              <g key={`sim_res_draw_${idx}`}>
                                <circle cx={xEntry} cy={yEntry} r="5" fill={t.pips > 0 ? "#10b981" : "#ef4444"} stroke="#000000" strokeWidth="1" />
                                <text x={xEntry} y={yEntry - 10} fill="#ffffff" fontWeight="bold" fontSize="8" textAnchor="middle" className="font-mono">
                                  {t.pips > 0 ? `+${t.pips.toFixed(0)}p` : `${t.pips.toFixed(0)}p`}
                                </text>
                              </g>
                            );
                          })}

                        </svg>
                      );
                    })()
                  ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-slate-500 text-xs">
                      Aucune donnée de simulation disponible.
                    </div>
                  )}

                  {/* Top floating metadata */}
                  {simDayCandles.length > 0 && (
                    <div className="absolute top-3 left-3 bg-black/75 backdrop-blur-md px-2.5 py-1 text-slate-300 font-mono text-[10px] rounded border border-slate-800 flex items-center gap-3">
                      <span>Bougie active : <strong className="text-white">{simDayCandles[simCurrentIndex]?.time || "00:00"}</strong></span>
                      <span>Prix : <strong className="text-emerald-400">{(simDayCandles[simCurrentIndex]?.close || 1.00).toFixed(4)}</strong></span>
                    </div>
                  )}
                </div>

                {/* BOTTOM PORTION LOGS - REAL-TIME TRADING LOGS AND METRIC GAUGES */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5 pt-2">
                  
                  {/* SIM ALERTS & NOTIFICATIONS CONSOLE (7 Cols) */}
                  <div className="md:col-span-8 flex flex-col gap-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest flex items-center gap-1.5 font-sans">
                      <Clock className="w-4 h-4 text-emerald-500" />
                      Journal d&apos;Ordres et Alertes (Temps Réel)
                    </h4>
                    
                    <div className="h-44 bg-slate-900 rounded-xl p-3 overflow-y-auto border border-slate-800 flex flex-col gap-2 font-mono text-[11px]" id="simulation_log_output">
                      <AnimatePresence initial={false}>
                        {simAlerts.map((alert) => (
                          <motion.div
                            key={alert.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            className={`flex gap-3 px-3 py-2 rounded-lg border leading-relaxed ${
                              alert.type === "success" 
                                ? "bg-emerald-950/40 text-emerald-300 border-emerald-900/50" 
                                : alert.type === "danger" 
                                ? "bg-rose-950/40 text-rose-300 border-rose-900/50"
                                : alert.type === "warning" 
                                ? "bg-amber-950/40 text-amber-300 border-amber-900/50"
                                : "bg-slate-950/45 text-slate-300 border-slate-800"
                            }`}
                          >
                            <span className="text-slate-500 font-bold tracking-wider">{alert.time}</span>
                            <span>{alert.text}</span>
                          </motion.div>
                        ))}
                      </AnimatePresence>
                      {simAlerts.length === 0 && (
                        <div className="flex-1 flex items-center justify-center text-slate-550 text-center py-6">
                          <div>
                            <p className="font-semibold text-xs">Console prête !</p>
                            <p className="text-[10px] text-slate-600 mt-1">
                              Appuyez sur &quot;LANCER SIM&quot; pour démarrer l&apos;observation du breakout.
                            </p>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* ACTIVE ORDER BOOK / COMPANION POSITION (4 Cols) */}
                  <div className="md:col-span-4 flex flex-col gap-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest flex items-center gap-1.5 font-sans">
                      <Wallet className="w-4 h-4 text-emerald-500" />
                      Positions Prises ({simCompletedTrades.length})
                    </h4>

                    <div className="bg-white border border-slate-100 rounded-xl p-4 h-44 flex flex-col justify-between shadow-sm">
                      {simActivePosition ? (
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-600 font-extrabold border border-blue-100 uppercase tracking-widest font-mono">
                              {simActivePosition.type} En Cours
                            </span>
                            <span className="text-xs font-semibold text-slate-500 font-mono">
                              Lot: 0.1 Standard
                            </span>
                          </div>
                          
                          <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] font-mono">
                            <div className="bg-slate-50 p-1.5 rounded">
                              <span className="block text-[8px] text-slate-400">PRIX D&apos;ENTRÉE</span>
                              <strong className="text-slate-700">{simActivePosition.entryPrice.toFixed(4)}</strong>
                            </div>
                            <div className="bg-slate-50 p-1.5 rounded">
                              <span className="block text-[8px] text-slate-400">PRIX ACTUEL</span>
                              <strong className="text-emerald-600">
                                {simDayCandles[simCurrentIndex]?.close.toFixed(4) || "..."}
                              </strong>
                            </div>
                          </div>

                          <div className="pt-2 text-center">
                            <span className="text-[9px] text-slate-400 block font-mono">RÉSULTAT FLOTTANT (PIPS) :</span>
                            {(() => {
                              const curr = simDayCandles[simCurrentIndex]?.close || simActivePosition.entryPrice;
                              let pips = 0;
                              if (simActivePosition.type === "BUY") {
                                pips = (curr - simActivePosition.entryPrice) / selectedPair.pipSize;
                              } else {
                                pips = (simActivePosition.entryPrice - curr) / selectedPair.pipSize;
                              }
                              return (
                                <strong className={`text-base font-extrabold font-mono block ${pips >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                                  {pips >= 0 ? "+" : ""}{pips.toFixed(1)} Pips (${(pips * 10).toFixed(0)})
                                </strong>
                              );
                            })()}
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 flex flex-col items-center justify-center text-slate-400 text-center space-y-2">
                          <Activity className="h-8 w-8 text-slate-200 animate-pulse" />
                          <div>
                            <p className="text-xs font-bold text-slate-650">Pas de position ouverte</p>
                            <p className="text-[9px] text-slate-500 px-3 leading-snug">
                              {"L'algo surveille le range 8h-9h de Londres ci-dessus pour se positionner à la cassure (+"}
                              {breakoutPips}
                              {" pips)."}
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Cumulative Profit of complete simulated trades */}
                      {simCompletedTrades.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs font-mono font-bold mt-2">
                          <span className="text-slate-500 text-[10px] uppercase">Profit Réalisé:</span>
                          {(() => {
                            const sumPips = simCompletedTrades.reduce((sum, t) => sum + t.pips, 0);
                            return (
                              <span className={sumPips >= 0 ? "text-emerald-600" : "text-rose-600"}>
                                {sumPips >= 0 ? "+" : ""}{sumPips.toFixed(1)} P ($ {sumPips * 10})
                              </span>
                            );
                          })()}
                        </div>
                      )}
                    </div>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* VIEW: 3. AI ADVISOR REPORT */}
          {activeTab === "ai_advisor" && (
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-6 animate-fade-in" id="ai_advisor_viewport">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="bg-slate-905 p-3 rounded-xl bg-slate-900 border border-slate-800 shadow-md">
                  <Cpu className="h-6 w-6 text-emerald-400" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                    Analyste Quantitatif Virtuel — Rapport d&apos;Analyse IA
                  </h3>
                  <p className="text-xs text-slate-550 font-mono">
                    Diagnostic d&apos;IA générative basé sur la performance et le contexte de volatilité
                  </p>
                </div>
              </div>

              {aiReport ? (
                <div className="space-y-6">
                  <div className="text-xs text-slate-500 bg-slate-50 px-4 py-3 rounded-xl border border-slate-150 font-mono leading-relaxed">
                    💡 <strong>Contexte de l&apos;analyse :</strong> Les résultats du backtest de {backtestDays} jours sur la paire <strong>{selectedPair.symbol}</strong> ont été transmis de manière sécurisée à Gemini. L&apos;IA a évalué les interactions entre vos paramètres de SL/TP, d&apos;ATR et la logique du breakout de Londres.
                  </div>

                  {/* Render simulated output text markdown blocks nicely */}
                  <div className="prose prose-sm max-w-none text-slate-700 leading-relaxed font-sans space-y-4 prose-p:my-2 prose-h3:text-slate-950 prose-h3:font-bold prose-strong:text-slate-900 pr-2">
                    {aiReport.split("\n\n").map((chunk, idx) => {
                      // Simple markdown layout styling representation inside React
                      if (chunk.startsWith("###")) {
                        return (
                          <h4 key={idx} className="text-sm font-bold text-slate-900 uppercase pt-2 border-b border-slate-100 pb-1 flex items-center gap-1.5">
                            {chunk.replace("###", "").trim()}
                          </h4>
                        );
                      }
                      if (chunk.startsWith("##")) {
                        return (
                          <h3 key={idx} className="text-base font-bold text-emerald-700 border-l-3 border-emerald-500 pl-2 py-0.5 tracking-tight">
                            {chunk.replace("##", "").trim()}
                          </h3>
                        );
                      }
                      if (chunk.startsWith("-") || chunk.startsWith("*")) {
                        return (
                          <ul key={idx} className="list-disc pl-5 py-1 space-y-1">
                            {chunk.split("\n").map((li, lidx) => (
                              <li key={lidx} className="text-xs text-slate-650">
                                {li.replace(/^[\s*-]+/, "").trim()}
                              </li>
                            ))}
                          </ul>
                        );
                      }
                      return <p key={idx} className="text-xs text-slate-650 whitespace-pre-wrap">{chunk}</p>;
                    })}
                  </div>

                  {/* Options to regenerate */}
                  <div className="flex justify-end pt-4 border-t border-slate-100">
                    <button
                      onClick={handleGenerateAiReport}
                      disabled={isGeneratingReport}
                      className="flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Régénérer le diagnostic complet
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-12 space-y-4">
                  <div className="h-12 w-12 bg-emerald-50 text-emerald-500 rounded-full flex items-center justify-center animate-bounce">
                    <Cpu className="h-6 w-6" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-slate-750">Aucun rapport d&apos;IA généré</h4>
                    <p className="text-xs text-slate-500 max-w-sm mx-auto mt-2">
                      Cliquez sur le bouton ci-dessous pour envoyer vos statistiques à notre IA Gemini qui analysera la structure du win rate du breakout de Londres et vous offrira des conseils pros rédigés en français.
                    </p>
                  </div>
                  <button
                    onClick={handleGenerateAiReport}
                    disabled={isGeneratingReport}
                    className="px-5 py-2.5 bg-slate-900 text-white font-bold rounded-xl text-xs transition hover:bg-slate-800 shadow-md active:scale-95"
                  >
                    🚀 Lancer l&apos;Analyseur IA Gemini
                  </button>
                </div>
              )}

            </div>
          )}

          {/* VIEW: 4. PINE SCRIPT GENERATOR */}
          {activeTab === "indicator_code" && (
            <div className="bg-white border border-slate-100 rounded-2xl p-6 shadow-sm space-y-6 animate-fade-in" id="pine_generator_viewport">
              <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                <div className="bg-slate-900 p-3 rounded-xl shadow-md">
                  <FileCode className="h-6 w-6 text-amber-500" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 uppercase tracking-tight">
                    Créateur d&apos;Indicateurs sur Mesure
                  </h3>
                  <p className="text-xs text-slate-550 font-mono">
                    Générez instantanément du code Pine Script TradingView v5 via l&apos;intelligence artificielle
                  </p>
                </div>
              </div>

              {/* Input for prompts */}
              <div className="space-y-3">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                  Décrivez les règles de votre indicateur technique personnalisé
                </label>
                <div className="flex gap-2">
                  <input
                    id="input_indicator_desc"
                    type="text"
                    value={customIndicatorPrompt}
                    onChange={(e) => setCustomIndicatorPrompt(e.target.value)}
                    placeholder="ex: Moyenne Mobile Filtre ATR avec alerte de cassure directionnelle..."
                    className="flex-1 text-xs bg-slate-50 border border-slate-200 focus:border-amber-500 focus:bg-white rounded-xl py-2.5 px-3 font-semibold transition focus:outline-none"
                  />
                  <button
                    id="btn_generate_script"
                    onClick={handleGenerateIndicatorCode}
                    disabled={isGeneratingIndicator || !customIndicatorPrompt}
                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 disabled:bg-slate-350 text-slate-950 font-bold text-xs rounded-xl transition active:scale-95 flex items-center gap-1.5 shrink-0"
                  >
                    {isGeneratingIndicator ? (
                      <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <FileCode className="h-3.5 w-3.5" />
                    )}
                    Générer Code
                  </button>
                </div>
                <p className="text-[10px] text-slate-400 italic">
                  {"* Gemini codera la logique mathématique complète d'analyse en Pine Script v5 TradingView."}
                </p>
              </div>

              {generatedIndicatorCode ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-450 uppercase font-mono">
                      Code Source TradingView / Descriptif
                    </span>

                    <button
                      onClick={() => copyToClipboard(generatedIndicatorCode, "script")}
                      className="flex items-center gap-1 text-slate-600 hover:text-slate-900 text-xs font-semibold px-2.5 py-1.5 border border-slate-200 rounded-lg bg-slate-50/50"
                    >
                      <Copy className="h-3.5 w-3.5 text-slate-400" />
                      {copiedText === "script" ? "Copié !" : "Copier le code complet"}
                    </button>
                  </div>

                  {/* Clean code syntax scroll viewport */}
                  <div className="bg-slate-950 rounded-xl p-4 overflow-x-auto max-h-96 border border-slate-900 text-slate-300 font-mono text-[10.5px] leading-relaxed whitespace-pre-wrap">
                    {generatedIndicatorCode}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center text-center py-8 bg-slate-50/50 border border-dashed border-slate-200 rounded-xl space-y-3">
                  <BookOpen className="h-8 w-8 text-slate-300" />
                  <div>
                    <h5 className="text-xs font-bold text-slate-700">Aucun indicateur généré</h5>
                    <p className="text-[11px] text-slate-400 max-w-sm mt-1 mx-auto leading-relaxed">
                      Saisissez les règles ci-dessus et laissez Gemini compiler le code de trading adéquat prêt à être exporté sur vos terminaux graphiques favoris.
                    </p>
                  </div>
                </div>
              )}

            </div>
          )}

          {/* VIEW: 5. PREMIUM TRADER TOOLS VIEWPORT */}
          {activeTab === "trader_tools" && (
            <div className="space-y-6 animate-fade-in" id="trader_tools_viewport">
              
              {/* HEADER CAP CARD */}
              <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="bg-emerald-500 text-white p-3 rounded-xl shadow-lg shadow-emerald-500/10">
                    <Compass className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 tracking-tight">
                      La Suite des Meilleurs Outils du Trader Forex
                    </h3>
                    <p className="text-xs text-slate-500 font-mono">
                      Calculateurs de risque professionnels, matrice de corrélations et points pivots d&apos;aide à la décision.
                    </p>
                  </div>
                </div>
              </div>

              {/* TWIN COLUMN WORKSPACE */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* COLUMN 1: RISK & LOT SIZE CALCULATOR & MARGIN */}
                <div className="space-y-6">
                  
                  {/* CALCULATE POSITION SIZE LOTS */}
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-5 relative">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <Wallet className="h-4 w-4 text-emerald-500" />
                        Calculateur de Taille de Position & Lots
                      </h4>
                      <span className="text-[10px] font-mono font-bold bg-slate-50 text-slate-600 px-2 py-0.5 rounded border border-slate-150">
                        {selectedPair.symbol} Mode
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Balance input */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Capital de compte ($)</label>
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-xs font-bold text-slate-400">$</span>
                          <input
                            id="calc_capital"
                            type="number"
                            min="100"
                            max="10000000"
                            step="100"
                            value={calcBalance}
                            onChange={(e) => setCalcBalance(Math.max(100, parseFloat(e.target.value) || 0))}
                            className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 pl-6 pr-2 font-mono font-bold transition focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Risk % Input */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Risque (%)</label>
                        <div className="relative">
                          <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">%</span>
                          <input
                            id="calc_risk_percent"
                            type="number"
                            min="0.1"
                            max="50"
                            step="0.1"
                            value={calcRisk}
                            onChange={(e) => setCalcRisk(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                            className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 pl-3 pr-8 font-mono font-bold transition focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Stop Loss Input */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Stop Loss (Pips)</label>
                        <div className="relative">
                          <span className="absolute right-3 top-2 text-xs font-bold text-slate-400">Pips</span>
                          <input
                            id="calc_sl_pips"
                            type="number"
                            min="2"
                            max="200"
                            value={calcSL}
                            onChange={(e) => setCalcSL(Math.max(2, parseInt(e.target.value, 10) || 10))}
                            className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 pl-3 pr-10 font-mono font-bold transition focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    {/* Presets Risk Buttons */}
                    <div className="flex items-center gap-1.5 pt-1">
                      <span className="text-[10px] font-bold text-slate-400">Ratios rapides :</span>
                      {[0.5, 1, 2, 3].map((pct) => (
                        <button
                          key={pct}
                          onClick={() => setCalcRisk(pct)}
                          className={`px-2 py-1 text-[10px] font-bold rounded-lg border transition ${
                            calcRisk === pct
                              ? "bg-emerald-500 text-white border-emerald-500"
                              : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                          }`}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>

                    {/* CALCULATED RESULTS MODULE */}
                    {(() => {
                      const amountAtRisk = calcBalance * (calcRisk / 100);
                      const basePrice = selectedPair.basePrice;
                      // Calculate exact pip value in USD for 1 Lot
                      let pipValueUSD = 10; // Default for USD quote like EURUSD
                      if (selectedPair.symbol.endsWith("USD")) {
                        pipValueUSD = 10;
                      } else if (selectedPair.symbol === "USDJPY" || selectedPair.symbol === "GBPJPY") {
                        pipValueUSD = 1000 / (selectedPair.symbol === "USDJPY" ? basePrice : 154.20);
                      } else if (selectedPair.symbol === "EURGBP") {
                        pipValueUSD = 10 * 1.2680; // convert 10 GBP to USD using approx rate
                      }
                      
                      const lotsRecommended = amountAtRisk / (calcSL * pipValueUSD);
                      const displayLots = parseFloat(lotsRecommended.toFixed(2));
                      const isTooRisky = calcRisk >= 3;

                      return (
                        <div className="bg-slate-50 border border-slate-100 p-4 rounded-xl space-y-4">
                          <div className="grid grid-cols-2 gap-4">
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-slate-400">Risque Monétaire</span>
                              <span className="text-base font-bold font-mono text-rose-600">
                                ${amountAtRisk.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[10px] uppercase font-bold text-slate-400">Valeur d&apos;un Pip (1 Lot)</span>
                              <span className="text-base font-bold font-mono text-slate-700">
                                ${pipValueUSD.toFixed(2)}
                              </span>
                            </div>
                          </div>

                          <div className="h-px bg-slate-250"></div>

                          <div className="flex items-center justify-between">
                            <div>
                              <span className="block text-[11px] uppercase font-bold text-slate-550 tracking-wide">Taille de position suggérée</span>
                              <span className="text-2xl font-black font-mono text-emerald-600">
                                {displayLots < 0.01 ? "Négligeable" : `${displayLots} Lots`}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="block text-[9px] uppercase font-semibold text-slate-400">Équivalent Forex</span>
                              <span className="block font-mono text-xs text-slate-500 mt-0.5">
                                {(displayLots * 100000).toLocaleString("en-US")} unités
                              </span>
                            </div>
                          </div>

                          {/* LOT SUBDIVISIONS */}
                          <div className="grid grid-cols-3 gap-2 text-center text-[10px] bg-white p-2 border border-slate-200 rounded-lg font-mono">
                            <div>
                              <span className="block text-slate-420 uppercase text-[8px] font-bold">Standard Lots</span>
                              <span className="block font-bold text-slate-700 mt-0.5">
                                {Math.floor(displayLots)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-420 uppercase text-[8px] font-bold">Mini Lots (0.1)</span>
                              <span className="block font-bold text-slate-700 mt-0.5">
                                {Math.floor((displayLots % 1) * 10)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-slate-420 uppercase text-[8px] font-bold">Micro Lots (0.01)</span>
                              <span className="block font-bold text-slate-700 mt-0.5">
                                {Math.round(((displayLots % 1) * 10 % 1) * 10)}
                              </span>
                            </div>
                          </div>

                          {/* SYSTEM RECOMMENDATION ADVISORY */}
                          <div className={`p-2.5 rounded-lg text-[10px] font-semibold leading-normal ${
                            isTooRisky 
                              ? "bg-rose-50 text-rose-700 border border-rose-100" 
                              : "bg-emerald-50 text-emerald-700 border border-emerald-100"
                          }`}>
                            {isTooRisky ? (
                              <span>⚠️ Alerte Risque : Risquer plus de 2% par position n&apos;est pas recommandé pour des breakouts, car les faux signaux successifs peuvent endommager votre capital (Drawdown élevé).</span>
                            ) : (
                              <span>✅ Règle de Gestion Saine : Votre risque est inférieur à 2% du compte. Ce ratio permet de survivre aux séries de pertes historiques (jusqu&apos;à 15 trades consécutifs perdants).</span>
                            )}
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  {/* HIGH-PRECISION MARGIN CALCULATOR */}
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-5">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-emerald-500" />
                        Calculateur de Marge requise & Effet de Levier
                      </h4>
                      <span className="text-[10px] font-mono text-slate-400">Leverage Check</span>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {/* Lot size input manually */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-450 uppercase tracking-wide">Lots à ouvrir</label>
                        <input
                          id="calc_lots_qty"
                          type="number"
                          min="0.01"
                          max="100"
                          step="0.01"
                          value={calcLots}
                          onChange={(e) => setCalcLots(Math.max(0.01, parseFloat(e.target.value) || 0.1))}
                          className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 px-3 font-mono font-bold transition focus:outline-none"
                        />
                      </div>

                      {/* Leverage select */}
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold text-slate-455 uppercase tracking-wide">Effet de levier</label>
                        <select
                          id="calc_leverage_ratio"
                          value={calcLeverage}
                          onChange={(e) => setCalcLeverage(parseInt(e.target.value, 10))}
                          className="w-full text-xs bg-slate-50 border border-slate-200 focus:border-emerald-500 focus:bg-white rounded-xl py-2 px-2.5 font-mono font-bold transition focus:outline-none"
                        >
                          <option value={30}>1:30 (Limites ESMA Regulated)</option>
                          <option value={50}>1:50 Standard Pro</option>
                          <option value={100}>1:100 Classique Offs</option>
                          <option value={200}>1:200 High Leverage</option>
                          <option value={500}>1:500 Aggressif Offshore</option>
                        </select>
                      </div>
                    </div>

                    {(() => {
                      // Required margin computation
                      let baseInUSD = 1.0;
                      const symbol = selectedPair.symbol;
                      if (symbol.startsWith("EUR")) {
                        baseInUSD = 1.0850;
                      } else if (symbol.startsWith("GBP")) {
                        baseInUSD = 1.2680;
                      } else if (symbol.startsWith("AUD")) {
                        baseInUSD = 0.6620;
                      } else if (symbol.startsWith("USD")) {
                        baseInUSD = 1.0;
                      }
                      
                      const rawMarginUSD = (calcLots * 100000 * baseInUSD) / calcLeverage;
                      const marginPercentOfBalance = (rawMarginUSD / calcBalance) * 100;
                      
                      let safetyStatus = "Safe";
                      let colorClass = "text-emerald-600 bg-emerald-50 border-emerald-100";
                      if (marginPercentOfBalance > 15) {
                        safetyStatus = "Sur-effet de levier dangereux 🔴";
                        colorClass = "text-rose-650 bg-rose-50 border-rose-100";
                      } else if (marginPercentOfBalance > 5) {
                        safetyStatus = "Modéré / Demande attention 🟠";
                        colorClass = "text-amber-600 bg-amber-50 border-amber-100";
                      } else {
                        safetyStatus = "Sûr, niveau de marge optimal 🟢";
                        colorClass = "text-emerald-600 bg-emerald-50 border-emerald-100";
                      }

                      return (
                        <div className="p-4 bg-slate-50 border border-slate-100 rounded-xl space-y-3 font-mono">
                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 uppercase font-sans font-bold">Marge requise en USD (Garantie) :</span>
                            <span className="font-bold text-slate-800 text-sm">
                              ${rawMarginUSD.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          </div>

                          <div className="flex justify-between items-center text-xs">
                            <span className="text-slate-500 uppercase font-sans font-bold">Utilisation du capital du compte :</span>
                            <span className="font-bold text-slate-800">
                              {marginPercentOfBalance.toFixed(2)}%
                            </span>
                          </div>

                          <div className="h-px bg-slate-200 my-1"></div>

                          <div className={`p-2.5 rounded-lg border text-[10px] font-bold ${colorClass} font-sans`}>
                            Conseil Marge : {safetyStatus}. Votre compte de trading aura un niveau de marge libre sain, évitant le redouté « Margin Call » ou la liquidation forcée.
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                </div>

                {/* COLUMN 2: CORRELATIONS, PIVOT POINTS & CALENDAR */}
                <div className="space-y-6">
                  
                  {/* PIVOT POINTS CALCULATOR */}
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <Maximize2 className="h-4 w-4 text-emerald-500" />
                        Points Pivots Journalier Session Londres
                      </h4>
                      
                      <select
                        id="pivot_day_selector"
                        value={selectedPivotDay}
                        onChange={(e) => setSelectedPivotDay(e.target.value)}
                        className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-1.5 focus:outline-none font-mono"
                      >
                        {uniqueDatesList.slice().reverse().map(d => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                    </div>

                    {pivotPointStats ? (
                      <div className="space-y-4">
                        <div className="grid grid-cols-4 gap-2 text-center text-[10.5px] bg-slate-50 p-2.5 rounded-xl border border-slate-100 font-mono">
                          <div>
                            <span className="block text-slate-400 font-sans text-[8px] uppercase font-bold">Ouverture</span>
                            <span className="font-bold text-slate-700">{pivotPointStats.open.toFixed(4)}</span>
                          </div>
                          <div>
                            <span className="block text-rose-500 font-sans text-[8px] uppercase font-bold">Haut</span>
                            <span className="font-bold text-rose-600">{pivotPointStats.high.toFixed(4)}</span>
                          </div>
                          <div>
                            <span className="block text-emerald-500 font-sans text-[8px] uppercase font-bold">Bas</span>
                            <span className="font-bold text-emerald-600">{pivotPointStats.low.toFixed(4)}</span>
                          </div>
                          <div>
                            <span className="block text-slate-400 font-sans text-[8px] uppercase font-bold">Clôture</span>
                            <span className="font-bold text-slate-700">{pivotPointStats.close.toFixed(4)}</span>
                          </div>
                        </div>

                        {/* RENDER BULLET LEVELS */}
                        <div className="space-y-1.5 pt-1 text-[11px] font-mono">
                          <div className="flex items-center justify-between py-1 border-b border-rose-100 text-rose-700 bg-rose-50/20 px-2 rounded">
                            <span className="font-bold">Résistance R3 :</span>
                            <span className="font-bold">{pivotPointStats.r3.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-rose-50 text-rose-650 px-2 rounded">
                            <span>Résistance R2 (Volatilité Max) :</span>
                            <span className="font-bold">{pivotPointStats.r2.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-red-100 text-rose-600 px-2 rounded">
                            <span>Résistance R1 (Cible Breakout) :</span>
                            <span className="font-bold">{pivotPointStats.r1.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1.5 border-b border-slate-200 text-slate-800 bg-slate-100 px-2 rounded font-black text-xs">
                            <span>🎛️ POINT PIVOT (PP) :</span>
                            <span>{pivotPointStats.pp.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-emerald-100 text-emerald-600 px-2 rounded">
                            <span>Support S1 (Cible Fade) :</span>
                            <span className="font-bold">{pivotPointStats.s1.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-emerald-50 text-emerald-650 px-2 rounded">
                            <span>Support S2 (Volatilité Min) :</span>
                            <span className="font-bold">{pivotPointStats.s2.toFixed(4)}</span>
                          </div>
                          <div className="flex items-center justify-between py-1 border-b border-emerald-100 text-emerald-700 bg-emerald-50/20 px-2 rounded">
                            <span className="font-bold">Support S3 :</span>
                            <span className="font-bold">{pivotPointStats.s3.toFixed(4)}</span>
                          </div>
                        </div>

                        <p className="text-[10px] text-slate-400 italic leading-snug">
                          * Conseil technique : Dans la stratégie de Breakout Londres, si le cours ouvre au-dessus du PP et casse la R1, la probabilité d&apos;atteindre la R2 est élevée. À l&apos;inverse, si la cassure échoue sous R1, un retour rapide au PP (Fade) s&apos;initie souvent.
                        </p>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-slate-400 text-xs">
                        Aucune donnée disponible pour cette date.
                      </div>
                    )}
                  </div>

                  {/* FOREX CORRELATION HEATMAP */}
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <Compass className="h-4 w-4 text-emerald-500" />
                        Matrice de Corrélation Forex Journalière
                      </h4>
                      <span className="text-[9px] font-bold text-slate-400 font-mono">Live Coefficients</span>
                    </div>

                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                      Cliquez sur une cellule de corrélation pour obtenir un conseil professionnel de gestion du risque CFD :
                    </p>

                    {/* RENDER TABLE GRID */}
                    <div className="overflow-x-auto border border-slate-100 rounded-xl">
                      <table className="w-full text-center text-[10.5px] border-collapse font-mono">
                        <thead>
                          <tr className="bg-slate-50 text-slate-500 border-b border-slate-100 text-[9px] font-sans">
                            <th className="p-2 font-black text-left">PAIRE</th>
                            {["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "GBPJPY", "EURGBP"].map(p => (
                              <th key={p} className="p-2 font-bold">{p.substring(0,3)}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            const pairs = ["EURUSD", "GBPUSD", "USDJPY", "AUDUSD", "GBPJPY", "EURGBP"];
                            const CORRELATIONS: Record<string, Record<string, number>> = {
                              EURUSD: { EURUSD: 1.00, GBPUSD: 0.88, USDJPY: -0.45, AUDUSD: 0.76, GBPJPY: 0.15, EURGBP: -0.35 },
                              GBPUSD: { EURUSD: 0.88, GBPUSD: 1.00, USDJPY: -0.38, AUDUSD: 0.71, GBPJPY: 0.42, EURGBP: -0.73 },
                              USDJPY: { EURUSD: -0.45, GBPUSD: -0.38, USDJPY: 1.00, AUDUSD: -0.29, GBPJPY: 0.65, EURGBP: 0.12 },
                              AUDUSD: { EURUSD: 0.76, GBPUSD: 0.71, USDJPY: -0.29, AUDUSD: 1.00, GBPJPY: 0.18, EURGBP: -0.24 },
                              GBPJPY: { EURUSD: 0.15, GBPUSD: 0.42, USDJPY: 0.65, AUDUSD: 0.18, GBPJPY: 1.00, EURGBP: -0.38 },
                              EURGBP: { EURUSD: -0.35, GBPUSD: -0.73, USDJPY: 0.12, AUDUSD: -0.24, GBPJPY: -0.38, EURGBP: 1.00 }
                            };

                            return pairs.map(p1 => (
                              <tr key={p1} className="border-b border-slate-50 hover:bg-slate-50/50">
                                <td className="p-2 text-left bg-slate-50 text-slate-800 font-sans font-bold text-[9.5px] border-r border-slate-100">
                                  {p1}
                                </td>
                                {pairs.map(p2 => {
                                  const coef = CORRELATIONS[p1][p2];
                                  
                                  // Determine cell colors based on correlation strength
                                  let bgClass = "bg-slate-100 text-slate-600";
                                  if (coef === 1) {
                                    bgClass = "bg-slate-200 text-slate-900 font-bold";
                                  } else if (coef >= 0.8) {
                                    bgClass = "bg-emerald-500 text-white font-bold shadow-sm shadow-emerald-500/10";
                                  } else if (coef >= 0.40) {
                                    bgClass = "bg-emerald-100 text-emerald-800 font-bold";
                                  } else if (coef <= -0.70) {
                                    bgClass = "bg-rose-500 text-white font-bold shadow-sm shadow-rose-500/10";
                                  } else if (coef <= -0.30) {
                                    bgClass = "bg-rose-100 text-rose-800 font-bold";
                                  }

                                  return (
                                    <td
                                      key={p2}
                                      onClick={() => setActiveCorrelationPair({ p1, p2 })}
                                      className={`p-2 cursor-pointer transition active:scale-95 text-xs select-none ${bgClass} border-r border-slate-50`}
                                      title={`Corrélation ${p1} vs ${p2} : ${coef.toFixed(2)}`}
                                    >
                                      {coef >= 0 ? `+${coef.toFixed(2)}` : coef.toFixed(2)}
                                    </td>
                                  );
                                })}
                              </tr>
                            ));
                          })()}
                        </tbody>
                      </table>
                    </div>

                    {/* CORRELATION DETAIL WINDOW */}
                    <AnimatePresence mode="wait">
                      {activeCorrelationPair && (
                        <motion.div
                          initial={{ opacity: 0, y: 5 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 5 }}
                          className="bg-amber-50 border border-amber-100 p-3 rounded-xl text-[10.5px] space-y-2 text-amber-900 animate-fade-in"
                        >
                          <div className="flex items-center justify-between">
                            <strong className="font-bold uppercase tracking-wide">
                              Analyse Synthétique : {activeCorrelationPair.p1} x {activeCorrelationPair.p2}
                            </strong>
                            <button
                              onClick={() => setActiveCorrelationPair(null)}
                              className="text-[9px] font-bold text-amber-500 hover:text-amber-800 cursor-pointer"
                            >
                              Fermer [X]
                            </button>
                          </div>
                          
                          {(() => {
                            const p1 = activeCorrelationPair.p1;
                            const p2 = activeCorrelationPair.p2;
                            const CORRELATIONS: Record<string, Record<string, number>> = {
                              EURUSD: { EURUSD: 1.00, GBPUSD: 0.88, USDJPY: -0.45, AUDUSD: 0.76, GBPJPY: 0.15, EURGBP: -0.35 },
                              GBPUSD: { EURUSD: 0.88, GBPUSD: 1.00, USDJPY: -0.38, AUDUSD: 0.71, GBPJPY: 0.42, EURGBP: -0.73 },
                              USDJPY: { EURUSD: -0.45, GBPUSD: -0.38, USDJPY: 1.00, AUDUSD: -0.29, GBPJPY: 0.65, EURGBP: 0.12 },
                              AUDUSD: { EURUSD: 0.76, GBPUSD: 0.71, USDJPY: -0.29, AUDUSD: 1.00, GBPJPY: 0.18, EURGBP: -0.24 },
                              GBPJPY: { EURUSD: 0.15, GBPUSD: 0.42, USDJPY: 0.65, AUDUSD: 0.18, GBPJPY: 1.00, EURGBP: -0.38 },
                              EURGBP: { EURUSD: -0.35, GBPUSD: -0.73, USDJPY: 0.12, AUDUSD: -0.24, GBPJPY: -0.38, EURGBP: 1.00 }
                            };
                            const coef = CORRELATIONS[p1][p2];

                            if (p1 === p2) {
                              return <p>La paire est identique à elle-même (100% corrélée).</p>;
                            } else if (coef >= 0.8) {
                              return <p>⚠️ <strong>Corrélation positive extrême (+{coef.toFixed(2)}) :</strong> EUR/USD et GBP/USD évoluent presque à l&apos;identique car elles ont le dollar pour contrepartie. Ouvrir deux breakouts acheteurs en même temps revient à doubler inconsidérément votre risque. Réduisez la taille de risque par deux si vous traitez les deux !</p>;
                            } else if (coef >= 0.4) {
                              return <p>📈 <strong>Corrélation positive modérée (+{coef.toFixed(2)}) :</strong> Ces paires partagent des flux communs. Un breakout dans la même direction sur les deux a de grandes chances d&apos;aboutir au même résultat. Utile pour filtrer les faux signaux.</p>;
                            } else if (coef <= -0.7) {
                              return <p>🛑 <strong>Corrélation négative extrême ({coef.toFixed(2)}) :</strong> Ces paires se déplacent dans des sens opposés (comme EUR/USD et EUR/GBP). Si l&apos;une casse à la hausse, l&apos;autre cassera probablement à la baisse. Prendre des breakouts haussiers sur les deux simultanément crée une couverture réciproque stérile qui annule vos gains.</p>;
                            } else if (coef <= -0.3) {
                              return <p>📉 <strong>Corrélation négative modérée ({coef.toFixed(2)}) :</strong> Ces paires s&apos;opposent sur de grands mouvements macro-économiques. Gardez un œil sur ces divergences pour déceler si l&apos;USD est intrinsèquement fort ou faible à l&apos;ouverture de Londres.</p>;
                            } else {
                              return <p>🌐 <strong>Corrélation neutre ({coef >= 0 ? `+${coef.toFixed(2)}` : coef.toFixed(2)}) :</strong> Devises indépendantes. Idéal pour une diversification totale des breakouts car le sort de l&apos;un n&apos;influence pas du tout l&apos;autre.</p>;
                            }
                          })()}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Curated ECONOMIC CALENDAR & Volatility Strike Simulator */}
                  <div className="bg-white border border-slate-100 p-6 rounded-2xl shadow-sm space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2">
                        <Calendar className="h-4 w-4 text-emerald-500" />
                        Calendrier Macro et Simulateur d&apos;Annonce
                      </h4>
                      <span className="text-[10px] font-mono font-bold bg-amber-50 text-amber-700 px-2 py-0.5 rounded">Filtre Actif</span>
                    </div>

                    <p className="text-[10.5px] text-slate-500 leading-relaxed">
                      L&apos;établissement du range de Londres entre 8h et 9h est sensible aux annonces économiques flash. Voici les alertes de volatilité en cours s&apos;appliquant à la paire <strong>{selectedPair.symbol}</strong> :
                    </p>

                    {/* ECONOMIC EVENTS TABLE */}
                    <div className="space-y-2 mt-2">
                      {(() => {
                        const baseCurrency = selectedPair.symbol.substring(0, 3);
                        const quoteCurrency = selectedPair.symbol.substring(3);

                        const ECONOMIC_EVENTS = [
                          { time: "09:00", currency: "EUR", impact: "HIGH", event: "PMI Allemand (L&apos;indice Flash)", expected: "42.0", actual: "41.8" },
                          { time: "09:30", currency: "GBP", impact: "HIGH", event: "PMI Manufacturier UK (Output)", expected: "51.2", actual: "51.6" },
                          { time: "08:45", currency: "EUR", impact: "MEDIUM", event: "Climat des Affaires Français Insee", expected: "99.0", actual: "98.0" },
                          { time: "14:30", currency: "USD", impact: "HIGH", event: "CPI Volatilité IPC US (Inflation)", expected: "3.4%", actual: "3.5%" },
                          { time: "14:30", currency: "USD", impact: "HIGH", event: "NFP - Rapport Mensuel d&apos;Emploi US", expected: "180K", actual: "210K" },
                          { time: "16:00", currency: "USD", impact: "HIGH", event: "Indice ISM Non-Manufacturier US", expected: "50.8", actual: "51.2" },
                          { time: "23:30", currency: "JPY", impact: "MEDIUM", event: "Taux d&apos;Inflation National Japonais", expected: "2.5%", actual: "2.4%" },
                          { time: "01:30", currency: "AUD", impact: "HIGH", event: "Décision du Taux d&apos;Intérêt du RBA", expected: "4.35%", actual: "4.35%" }
                        ];

                        const matchingEvents = ECONOMIC_EVENTS.filter(e => e.currency === baseCurrency || e.currency === quoteCurrency);

                        const triggerNewsStrike = (evt: any) => {
                          setIsSimulatingNews(true);
                          setLastSimulatedNews(null);
                          
                          setTimeout(() => {
                            const slip = parseFloat((Math.random() * 2.5 + 0.5).toFixed(1));
                            const pipsMoved = Math.floor(Math.random() * 45 + 15);
                            const direction = Math.random() > 0.5 ? "HAUSSIER" : "BAISSIER";
                            
                            setLastSimulatedNews({
                              name: evt.event,
                              impact: evt.impact,
                              volatility: pipsMoved,
                              slip,
                              direction: `${direction} pour le ${evt.currency}`
                            });
                            setIsSimulatingNews(false);
                            
                            // Rich audio chime triggering
                            try {
                              const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
                              const osc = audioCtx.createOscillator();
                              const gain = audioCtx.createGain();
                              osc.connect(gain);
                              gain.connect(audioCtx.destination);
                              osc.frequency.setValueAtTime(350, audioCtx.currentTime);
                              osc.frequency.exponentialRampToValueAtTime(700, audioCtx.currentTime + 0.2);
                              gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
                              gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.2);
                              osc.start();
                              osc.stop(audioCtx.currentTime + 0.2);
                            } catch (_) {}

                          }, 1200);
                        };

                        if (matchingEvents.length === 0) {
                          return (
                            <div className="text-center py-4 bg-slate-50 text-[11px] text-slate-400 border border-slate-100 rounded-lg italic">
                              Aucune nouvelle majeure de premier plan aujourd&apos;hui pour {selectedPair.symbol}.
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-2">
                            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1 border border-slate-100 p-2 rounded-xl bg-slate-50/50 text-[10.5px]">
                              {matchingEvents.map((evt, idx) => (
                                <div key={idx} className="flex items-center justify-between border-b border-slate-50 pb-1.5 last:border-0 last:pb-0 hover:bg-slate-50/70 p-1 rounded transition">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono bg-slate-100 text-slate-650 px-1.5 py-0.5 rounded text-[9.5px]">
                                      {evt.time}
                                    </span>
                                    <span className={`px-1 py-0.5 rounded text-[8px] font-black tracking-wide ${
                                      evt.impact === "HIGH" ? "bg-rose-150 text-rose-700" : "bg-amber-100 text-amber-700"
                                    }`}>
                                      {evt.impact === "HIGH" ? "🔴 HIGH" : "🟠 MED"}
                                    </span>
                                    <span className="font-bold text-slate-750">{evt.currency}</span>
                                    <span className="text-slate-600 truncate max-w-[120px] sm:max-w-xs">{evt.event}</span>
                                  </div>

                                  <button
                                    onClick={() => triggerNewsStrike(evt)}
                                    disabled={isSimulatingNews}
                                    className="px-2 py-1 bg-slate-900 text-white rounded text-[9px] hover:bg-slate-800 disabled:bg-slate-300 font-bold active:scale-95 transition cursor-pointer"
                                  >
                                    Tester Impact ⚡
                                  </button>
                                </div>
                              ))}
                            </div>

                            {/* NEWS STRIKE REEVALUATION SCREEN */}
                            {isSimulatingNews && (
                              <div className="flex items-center justify-center gap-2 bg-slate-900 border border-slate-950 p-4 rounded-xl text-center text-xs text-white">
                                <RefreshCw className="h-4 w-4 animate-spin text-emerald-400" />
                                <span className="font-mono">Analyse des flux de liquidité au moment du flash...</span>
                              </div>
                            )}

                            {lastSimulatedNews && !isSimulatingNews && (
                              <motion.div
                                initial={{ scale: 0.95, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                className="bg-[#1e293b] border border-slate-950 text-slate-200 p-4 rounded-xl space-y-2 relative shadow-lg"
                              >
                                <button
                                  onClick={() => setLastSimulatedNews(null)}
                                  className="absolute right-3 top-3 text-slate-450 hover:text-white font-mono text-xs font-black cursor-pointer"
                                >
                                  [X]
                                </button>
                                <div className="flex items-center gap-1.5">
                                  <Flame className="h-4 w-4 text-rose-400 animate-pulse" />
                                  <strong className="text-xs text-white font-bold uppercase">Résultat du Stress Test : {lastSimulatedNews.name}</strong>
                                </div>
                                <p className="text-[10.5px] leading-relaxed text-slate-305">
                                  Lancement de l&apos;annonce surprise : le prix a décalé de <span className="font-mono text-rose-300 font-bold">+{lastSimulatedNews.volatility} Pips</span> avec un glissement d&apos;exécution (Slippage) de <span className="font-mono text-amber-300 font-bold">{lastSimulatedNews.slip} Pips</span> sur vos ordres à seuil de déclenchement (Stop Order).
                                </p>
                                <div className="p-2 bg-slate-900 border border-slate-800 rounded-lg text-[10px] text-emerald-400 font-bold">
                                  💡 Conseil de Survie : Évitez de laisser vos ordres automatiques de breakout actifs durant un communiqué rouge 🔴. Écartez-vous 5 minutes avant l&apos;annonce pour préserver votre capital !
                                </div>
                              </motion.div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* Core System Feedback Banner */}
          {gptError && (
            <div className="bg-rose-50 border border-rose-100 p-4 rounded-2xl flex items-start gap-3 mt-4 text-xs text-rose-800">
              <AlertTriangle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <strong className="block font-bold">Erreur du terminal connecté :</strong>
                <p className="mt-1 leading-relaxed text-[11px] text-rose-650">{gptError}</p>
              </div>
            </div>
          )}

        </section>

      </main>

      {/* FOOTER & TELEMETRY */}
      <footer id="main_app_footer" className="bg-white border-t border-slate-100 py-6 px-8 mt-12 text-center text-xs text-slate-400 space-y-2 font-mono">
        <p>© 2026 Forex Terminal Breakout. Tous droits réservés.</p>
        <p className="text-[10px] text-slate-500">
          * Les performances simulées ne préjugent pas des performances réelles. Trading CFD comporte des risques élevés.
        </p>
      </footer>

    </div>
  );
}
