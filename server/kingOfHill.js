// ============================================================
// King of the Hill & Trending Engine v1.0
// Gamification: Crowns for top buyers, trending algorithm
// ============================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const KOTH_PATH = path.join(__dirname, '..', 'data', 'koth.json');

// Ensure data dir
const dataDir = path.dirname(KOTH_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function loadKOTH() {
    try {
        if (fs.existsSync(KOTH_PATH)) return JSON.parse(fs.readFileSync(KOTH_PATH, 'utf-8'));
    } catch (e) { }
    return { kings: {}, trending: [] };
}

function saveKOTH(data) {
    try { fs.writeFileSync(KOTH_PATH, JSON.stringify(data, null, 2)); } catch (e) { }
}

// ============================================================
// King of the Hill — Largest single buy in the last hour
// ============================================================

/**
 * Record a trade for KOTH tracking
 */
export function recordTradeForKOTH(mintAddress, { type, solAmount, trader, timestamp }) {
    if (type !== 'buy') return; // Only buys count

    const data = loadKOTH();
    if (!data.kings[mintAddress]) {
        data.kings[mintAddress] = {
            currentKing: null,
            kingAmount: 0,
            kingWallet: '',
            kingTimestamp: 0,
            history: [],
        };
    }

    const king = data.kings[mintAddress];
    const oneHourAgo = Date.now() - 3600000;

    // Check if current king expired
    if (king.kingTimestamp < oneHourAgo) {
        king.currentKing = null;
        king.kingAmount = 0;
    }

    // New king?
    if (solAmount > king.kingAmount) {
        // Store previous king in history
        if (king.currentKing) {
            king.history.push({
                wallet: king.kingWallet,
                amount: king.kingAmount,
                timestamp: king.kingTimestamp,
                dethroned: Date.now(),
            });
            // Only keep last 20 entries
            if (king.history.length > 20) king.history = king.history.slice(-20);
        }

        king.currentKing = trader;
        king.kingWallet = trader;
        king.kingAmount = solAmount;
        king.kingTimestamp = timestamp || Date.now();
    }

    saveKOTH(data);
    return king;
}

/**
 * Get current king for a token
 */
export function getKing(mintAddress) {
    const data = loadKOTH();
    const king = data.kings[mintAddress];
    if (!king || !king.currentKing) return null;

    // Check expiry
    const oneHourAgo = Date.now() - 3600000;
    if (king.kingTimestamp < oneHourAgo) return null;

    return {
        wallet: king.kingWallet,
        amount: king.kingAmount,
        timestamp: king.kingTimestamp,
        timeLeft: Math.max(0, king.kingTimestamp + 3600000 - Date.now()),
        history: king.history.slice(-5),
    };
}

// ============================================================
// Trending Algorithm
// Score = (volume * 2) + (trades * 5) + (holderCount * 10) + (commentCount * 3) + recencyBonus
// ============================================================

/**
 * Calculate trending score for tokens
 */
export function calculateTrending(tokens, commentCounts = {}) {
    const scored = tokens.map(token => {
        const ageMs = Date.now() - new Date(token.createdAt).getTime();
        const ageHours = ageMs / 3600000;
        const recencyBonus = Math.max(0, 100 - ageHours * 2); // Newer = higher bonus, fades over ~50 hours

        const volumeScore = (token.volume24h || 0) * 2;
        const tradeScore = (token.tradeCount || 0) * 5;
        const holderScore = (token.holderCount || 0) * 10;
        const commentScore = (commentCounts[token.mintAddress] || 0) * 3;
        const priceScore = token.marketCapSOL > 0 ? Math.log10(token.marketCapSOL) * 15 : 0;

        const totalScore = volumeScore + tradeScore + holderScore + commentScore + priceScore + recencyBonus;

        const king = getKing(token.mintAddress);

        return {
            mintAddress: token.mintAddress,
            name: token.name,
            symbol: token.symbol,
            imageUrl: token.imageUrl,
            currentPrice: token.currentPrice,
            marketCapSOL: token.marketCapSOL,
            volume24h: token.volume24h,
            tradeCount: token.tradeCount,
            holderCount: token.holderCount,
            graduated: token.graduated,
            createdAt: token.createdAt,
            score: Math.round(totalScore * 100) / 100,
            king: king ? {
                wallet: king.wallet.slice(0, 6) + '...' + king.wallet.slice(-4),
                amount: king.amount,
                timeLeft: king.timeLeft,
            } : null,
            isTrending: totalScore > 50,
            isHot: totalScore > 100,
        };
    });

    // Sort by score descending
    scored.sort((a, b) => b.score - a.score);

    return scored;
}

/**
 * Get top trending tokens
 */
export function getTrending(tokens, commentCounts = {}, limit = 10) {
    return calculateTrending(tokens, commentCounts).slice(0, limit);
}
