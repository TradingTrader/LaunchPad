// ============================================================
// LaunchPad Express — Bonding Curve Engine
// Pump.fun-style Constant Product AMM
// ============================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ============================================================
// Constants
// ============================================================
const CURVE_DB_PATH = path.join(__dirname, '..', 'data', 'curves.json');

// Pump.fun-style parameters
const INITIAL_VIRTUAL_SOL = 30;           // Virtual SOL reserves (sets initial price)
const INITIAL_VIRTUAL_TOKENS = 1_000_000_000; // 1B virtual token reserves
const GRADUATION_MCAP_SOL = 400;          // ~$60k at $150/SOL → graduate to Raydium
const PLATFORM_FEE_PCT = 1;              // 1% fee on each trade
const MIN_TRADE_SOL = 0.001;             // Minimum buy/sell in SOL
const MAX_TRADE_SOL = 100;               // Maximum single trade in SOL

// ============================================================
// Database
// ============================================================
function loadCurves() {
    try {
        if (fs.existsSync(CURVE_DB_PATH)) {
            return JSON.parse(fs.readFileSync(CURVE_DB_PATH, 'utf-8'));
        }
    } catch (e) { console.error('Curve DB read error:', e); }
    return {};
}

function saveCurves(curves) {
    try {
        const dir = path.dirname(CURVE_DB_PATH);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(CURVE_DB_PATH, JSON.stringify(curves, null, 2));
    } catch (e) { console.error('Curve DB write error:', e); }
}

// ============================================================
// Initialize a new bonding curve for a token
// ============================================================
export function initCurve(mintAddress, tokenData) {
    const curves = loadCurves();

    if (curves[mintAddress]) {
        return curves[mintAddress]; // Already exists
    }

    const totalSupply = Number(tokenData.supply) || 1_000_000_000;

    const curve = {
        mintAddress,
        name: tokenData.name || '',
        symbol: tokenData.symbol || '',
        imageUrl: tokenData.imageUrl || '',
        description: tokenData.description || '',
        creator: tokenData.creator || '',

        // AMM State (constant product: x * y = k)
        virtualSolReserves: INITIAL_VIRTUAL_SOL,
        virtualTokenReserves: totalSupply,
        realSolReserves: 0,
        realTokensBought: 0,
        totalSupply,

        // Market stats
        currentPrice: INITIAL_VIRTUAL_SOL / totalSupply,
        marketCapSOL: 0,
        volume24h: 0,
        tradeCount: 0,
        holders: {},
        holderCount: 0,

        // Graduation
        graduated: false,
        graduatedAt: null,

        // Trade history
        trades: [],
        priceHistory: [
            { t: Date.now(), p: INITIAL_VIRTUAL_SOL / totalSupply, v: 0 }
        ],

        createdAt: new Date().toISOString(),
    };

    curves[mintAddress] = curve;
    saveCurves(curves);
    return curve;
}

// ============================================================
// Get current price (SOL per token)
// ============================================================
export function getPrice(mintAddress) {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return null;
    return curve.virtualSolReserves / curve.virtualTokenReserves;
}

// ============================================================
// Get quote for buying tokens with SOL
// ============================================================
export function getBuyQuote(mintAddress, solAmount) {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return null;
    if (curve.graduated) return { error: 'Token graduated to DEX' };

    const solIn = Number(solAmount);
    if (solIn < MIN_TRADE_SOL) return { error: `Minimum buy is ${MIN_TRADE_SOL} SOL` };
    if (solIn > MAX_TRADE_SOL) return { error: `Maximum buy is ${MAX_TRADE_SOL} SOL` };

    const fee = solIn * (PLATFORM_FEE_PCT / 100);
    const solAfterFee = solIn - fee;

    // Constant product formula: x * y = k
    // tokens_out = virtualTokenReserves - k / (virtualSolReserves + solAfterFee)
    const k = curve.virtualSolReserves * curve.virtualTokenReserves;
    const newSolReserves = curve.virtualSolReserves + solAfterFee;
    const newTokenReserves = k / newSolReserves;
    const tokensOut = curve.virtualTokenReserves - newTokenReserves;

    if (tokensOut <= 0) return { error: 'Insufficient liquidity' };

    const avgPrice = solAfterFee / tokensOut;
    const newPrice = newSolReserves / newTokenReserves;
    const priceImpact = ((newPrice - curve.currentPrice) / curve.currentPrice * 100).toFixed(2);
    const newMarketCap = newPrice * curve.totalSupply;

    return {
        tokensOut: Math.floor(tokensOut),
        solIn,
        fee,
        avgPrice,
        newPrice,
        priceImpact,
        newMarketCapSOL: newMarketCap,
        willGraduate: newMarketCap >= GRADUATION_MCAP_SOL,
    };
}

// ============================================================
// Get quote for selling tokens for SOL
// ============================================================
export function getSellQuote(mintAddress, tokenAmount) {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return null;
    if (curve.graduated) return { error: 'Token graduated to DEX' };

    const tokensIn = Number(tokenAmount);
    if (tokensIn <= 0) return { error: 'Invalid token amount' };

    // Constant product: SOL_out = virtualSolReserves - k / (virtualTokenReserves + tokensIn)
    const k = curve.virtualSolReserves * curve.virtualTokenReserves;
    const newTokenReserves = curve.virtualTokenReserves + tokensIn;
    const newSolReserves = k / newTokenReserves;
    const solOut = curve.virtualSolReserves - newSolReserves;

    if (solOut <= 0 || solOut > curve.realSolReserves) return { error: 'Insufficient SOL reserves' };

    const fee = solOut * (PLATFORM_FEE_PCT / 100);
    const solAfterFee = solOut - fee;
    const avgPrice = solAfterFee / tokensIn;
    const newPrice = newSolReserves / newTokenReserves;
    const priceImpact = ((curve.currentPrice - newPrice) / curve.currentPrice * 100).toFixed(2);

    return {
        solOut: solAfterFee,
        tokensIn,
        fee,
        avgPrice,
        newPrice,
        priceImpact,
    };
}

// ============================================================
// Execute a buy
// ============================================================
export function executeBuy(mintAddress, solAmount, buyer, txSignature = '') {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return { error: 'Token not found' };
    if (curve.graduated) return { error: 'Token graduated' };

    const quote = getBuyQuote(mintAddress, solAmount);
    if (quote.error) return { error: quote.error };

    const solIn = Number(solAmount);
    const fee = solIn * (PLATFORM_FEE_PCT / 100);
    const solAfterFee = solIn - fee;

    // Update reserves
    curve.virtualSolReserves += solAfterFee;
    curve.realSolReserves += solAfterFee;
    curve.virtualTokenReserves -= quote.tokensOut;
    curve.realTokensBought += quote.tokensOut;

    // Update price
    curve.currentPrice = curve.virtualSolReserves / curve.virtualTokenReserves;
    curve.marketCapSOL = curve.currentPrice * curve.totalSupply;

    // Update holders
    const prevBalance = curve.holders[buyer] || 0;
    curve.holders[buyer] = prevBalance + quote.tokensOut;
    if (prevBalance === 0) curve.holderCount++;

    // Update stats
    curve.tradeCount++;
    curve.volume24h += solIn;

    // Record trade
    const trade = {
        type: 'buy',
        trader: buyer,
        solAmount: solIn,
        tokenAmount: quote.tokensOut,
        price: curve.currentPrice,
        fee,
        signature: txSignature,
        timestamp: Date.now(),
    };
    curve.trades.push(trade);

    // Price history
    curve.priceHistory.push({
        t: Date.now(),
        p: curve.currentPrice,
        v: solIn,
    });

    // Check graduation
    if (curve.marketCapSOL >= GRADUATION_MCAP_SOL && !curve.graduated) {
        curve.graduated = true;
        curve.graduatedAt = new Date().toISOString();
    }

    saveCurves(curves);

    return {
        success: true,
        tokensReceived: quote.tokensOut,
        newPrice: curve.currentPrice,
        marketCap: curve.marketCapSOL,
        graduated: curve.graduated,
        trade,
    };
}

// ============================================================
// Execute a sell
// ============================================================
export function executeSell(mintAddress, tokenAmount, seller, txSignature = '') {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return { error: 'Token not found' };
    if (curve.graduated) return { error: 'Token graduated' };

    const quote = getSellQuote(mintAddress, tokenAmount);
    if (quote.error) return { error: quote.error };

    const tokensIn = Number(tokenAmount);
    const fee = (curve.virtualSolReserves - (curve.virtualSolReserves * curve.virtualTokenReserves) / (curve.virtualTokenReserves + tokensIn)) * (PLATFORM_FEE_PCT / 100);

    // Update reserves
    curve.virtualTokenReserves += tokensIn;
    curve.virtualSolReserves -= (quote.solOut + fee);
    curve.realSolReserves -= (quote.solOut + fee);
    curve.realTokensBought -= tokensIn;

    // Update price
    curve.currentPrice = curve.virtualSolReserves / curve.virtualTokenReserves;
    curve.marketCapSOL = curve.currentPrice * curve.totalSupply;

    // Update holders
    curve.holders[seller] = (curve.holders[seller] || 0) - tokensIn;
    if (curve.holders[seller] <= 0) {
        delete curve.holders[seller];
        curve.holderCount--;
    }

    // Update stats
    curve.tradeCount++;
    curve.volume24h += quote.solOut;

    // Record trade
    const trade = {
        type: 'sell',
        trader: seller,
        solAmount: quote.solOut,
        tokenAmount: tokensIn,
        price: curve.currentPrice,
        fee,
        signature: txSignature,
        timestamp: Date.now(),
    };
    curve.trades.push(trade);
    curve.priceHistory.push({ t: Date.now(), p: curve.currentPrice, v: quote.solOut });

    saveCurves(curves);

    return {
        success: true,
        solReceived: quote.solOut,
        newPrice: curve.currentPrice,
        marketCap: curve.marketCapSOL,
        trade,
    };
}

// ============================================================
// Get full curve state
// ============================================================
export function getCurveState(mintAddress) {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve) return null;

    const progressPct = Math.min(100, (curve.marketCapSOL / GRADUATION_MCAP_SOL) * 100);
    const recentTrades = curve.trades.slice(-50).reverse();

    return {
        ...curve,
        holders: curve.holders || {}, // Expose holders for trade page
        trades: recentTrades,
        progressPct,
        graduationTarget: GRADUATION_MCAP_SOL,
    };
}

// ============================================================
// Get all active curves (for discovery page)
// ============================================================
export function getAllCurves() {
    const curves = loadCurves();
    return Object.values(curves)
        .map(c => ({
            mintAddress: c.mintAddress,
            name: c.name,
            symbol: c.symbol,
            imageUrl: c.imageUrl,
            creator: c.creator,
            currentPrice: c.currentPrice,
            marketCapSOL: c.marketCapSOL,
            volume24h: c.volume24h,
            tradeCount: c.tradeCount,
            holderCount: c.holderCount,
            graduated: c.graduated,
            createdAt: c.createdAt,
            progressPct: Math.min(100, (c.marketCapSOL / GRADUATION_MCAP_SOL) * 100),
        }))
        .sort((a, b) => (b.volume24h || 0) - (a.volume24h || 0));
}

// ============================================================
// Generate OHLC Candle Data (for TradingView charts)
// ============================================================
export function getOHLC(mintAddress, intervalMs = 60000) {
    const curves = loadCurves();
    const curve = curves[mintAddress];
    if (!curve || !curve.priceHistory || curve.priceHistory.length === 0) return [];

    const prices = curve.priceHistory;
    const candles = [];
    let bucketStart = Math.floor(prices[0].t / intervalMs) * intervalMs;
    let o = prices[0].p, h = prices[0].p, l = prices[0].p, c = prices[0].p, v = 0;

    for (let i = 0; i < prices.length; i++) {
        const pt = prices[i];
        const bucket = Math.floor(pt.t / intervalMs) * intervalMs;

        if (bucket !== bucketStart) {
            candles.push({ time: bucketStart / 1000, open: o, high: h, low: l, close: c, volume: v });
            // Fill gaps with flat candles
            let gap = bucketStart + intervalMs;
            while (gap < bucket) {
                candles.push({ time: gap / 1000, open: c, high: c, low: c, close: c, volume: 0 });
                gap += intervalMs;
            }
            bucketStart = bucket;
            o = c; h = pt.p; l = pt.p; c = pt.p; v = pt.v || 0;
        } else {
            h = Math.max(h, pt.p);
            l = Math.min(l, pt.p);
            c = pt.p;
            v += (pt.v || 0);
        }
    }
    // Push final candle
    candles.push({ time: bucketStart / 1000, open: o, high: h, low: l, close: c, volume: v });

    // Ensure we have at least a current candle
    const now = Math.floor(Date.now() / intervalMs) * intervalMs;
    if (candles.length > 0 && candles[candles.length - 1].time < now / 1000) {
        const lastClose = candles[candles.length - 1].close;
        candles.push({ time: now / 1000, open: lastClose, high: lastClose, low: lastClose, close: lastClose, volume: 0 });
    }

    return candles;
}
