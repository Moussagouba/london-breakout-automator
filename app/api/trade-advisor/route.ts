import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";

// Helper to lazily initialize Gemini Client
function getAIClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("La clé API GEMINI_API_KEY est manquante dans l'environnement.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

export async function POST(req: NextRequest) {
  try {
    const ai = getAIClient();
    const body = await req.json();
    const { mode, data } = body;

    if (!mode) {
      return NextResponse.json({ error: "Le paramètre 'mode' est requis." }, { status: 400 });
    }

    if (mode === "analyze") {
      const { metrics, pair, sl, tp, breakoutPips, indicators, tradesCount } = data;

      const systemInstruction = `Tu es un analyste quantitatif et trader Forex de classe mondiale qui s'exprime en français.
Analyse les résultats de backtesting fournis par l'utilisateur pour la stratégie de breakout de Londres (8h-9h).
Donne des critiques constructives et des suggestions d'optimisation précises basées sur la gestion du capital (Pips, Win Rate, Drawdown, Profit Factor), les conditions de volatilité (ATR) et d'autres indicateurs techniques (RSI, Bollinger Bands, SMA).
Sois pragmatique, direct, professionnel et formule des conseils applicables immédiatement. Utilise le format Markdown avec des sections bien espacées.`;

      const prompt = `Voici les résultats de mon backtest :
- Paire de devises : ${pair}
- Nombre de transactions : ${tradesCount}
- Net Pips : ${metrics.netPips} pips
- Taux de réussite (Win Rate) : ${metrics.winRate.toFixed(2)}%
- Profit Factor : ${metrics.profitFactor}
- Drawdown Maximal : ${metrics.maxDrawdownPips} pips
- Rendement du Capital : ${metrics.profitPercent.toFixed(2)}% (Solde final: $${metrics.finalBalance.toFixed(2)} à partir de $${metrics.initialBalance.toFixed(2)})

Paramètres de la stratégie :
- Cassure de référence (Breakout Trigger) : ${breakoutPips} pips au-delà du range 8h-9h de Londres
- Stop Loss : ${sl} pips
- Take Profit : ${tp} pips

Indicateurs Techniques activés :
${indicators.smaEnabled ? `- Moyenne Mobile Simple (SMA) activée (Période: ${indicators.smaPeriod})` : "- Moyenne Mobile (SMA) : Désactivée"}
${indicators.rsiEnabled ? `- RSI activé (Période: ${indicators.rsiPeriod})` : "- RSI : Désactivé"}
${indicators.atrEnabled ? `- ATR activé (Période: ${indicators.atrPeriod})` : "- ATR : Désactivé"}
${indicators.bbEnabled ? `- Bandes de Bollinger activées (Période: ${indicators.bbPeriod}, Écart-Type: ${indicators.bbStdDev})` : "- Bandes de Bollinger : Désactivées"}

Analyse ces performances et donne-moi un rapport détaillé en français comprenant :
1. Une critique des performances globales (Win Rate, Profit Factor, Drawdown).
2. L'explication de l'impact des indicateurs sélectionnés ou comment les utiliser pour filtrer les faux signaux (ex: éviter les breakouts si l'ATR est trop bas ou bbstdev resserrées).
3. Des recommandations concrètes pour ajuster le ratio Risk-Reward (Stop Loss / Take Profit) pour cette paire spécifique.
4. Une astuce exclusive pour surmonter les pièges des cassures de sessions.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      return NextResponse.json({ report: response.text });
    } 
    
    if (mode === "generate_indicator") {
      const { indicatorPrompt } = data;

      const systemInstruction = `Tu es un développeur expert en TradingView Pine Script et en indicateurs JavaScript pour terminaux forex complexes.
Génère un code d'indicateur personnalisé de haute qualité basé sur la description de l'utilisateur, rédigé en français.
Donne du code Pine Script v5 propre, documenté, accompagné d'une explication brève des formules mathématiques utilisées et de la manière d'interpréter ses signaux sur un graphique Forex.`;

      const prompt = `Génère un indicateur de trading personnalisé basé sur la demande suivante : "${indicatorPrompt}".
Fournis :
1. Une introduction de l'indicateur et sa logique mathématique.
2. Le code Pine Script v5 complet, prêt à être copié-collé sur TradingView.
3. Des instructions claires expliquant comment cet indicateur s'intègre au mieux pour filtrer une stratégie de breakout (comme celle de 8h-9h de Londres).`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          systemInstruction,
          temperature: 0.5,
        }
      });

      return NextResponse.json({ code: response.text });
    }

    return NextResponse.json({ error: "Mode non supporté" }, { status: 400 });

  } catch (error: any) {
    console.error("Gemini API Error:", error);
    return NextResponse.json({ error: "Erreur serveur lors de la connexion à l'IA.", details: error.message }, { status: 500 });
  }
}
