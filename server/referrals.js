// ============================================================
// Referral System v1.0
// Fee splitting & referral tracking for viral growth
// ============================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REFERRALS_PATH = path.join(__dirname, '..', 'data', 'referrals.json');

const dataDir = path.dirname(REFERRALS_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

function loadReferrals() {
    try {
        if (fs.existsSync(REFERRALS_PATH)) return JSON.parse(fs.readFileSync(REFERRALS_PATH, 'utf-8'));
    } catch (e) { }
    return { codes: {}, wallets: {}, earnings: {} };
}

function saveReferrals(data) {
    try { fs.writeFileSync(REFERRALS_PATH, JSON.stringify(data, null, 2)); } catch (e) { }
}

// ============================================================
// Constants
// ============================================================
const REFERRER_FEE_PCT = 25; // Referrer gets 25% of the platform fee
const CODE_LENGTH = 8;

// ============================================================
// Public API
// ============================================================

/**
 * Generate a unique referral code for a wallet
 */
export function generateReferralCode(wallet) {
    if (!wallet) return { error: 'Wallet required' };

    const data = loadReferrals();

    // Check if wallet already has a code
    if (data.wallets[wallet]) {
        return { code: data.wallets[wallet], existing: true };
    }

    // Generate unique code
    const code = crypto.randomBytes(CODE_LENGTH / 2).toString('hex').toUpperCase();

    data.codes[code] = {
        wallet,
        createdAt: Date.now(),
        referrals: 0,
        totalEarnings: 0,
    };
    data.wallets[wallet] = code;
    data.earnings[wallet] = { total: 0, pending: 0, trades: [] };

    saveReferrals(data);

    return { code, existing: false, shareUrl: `/discover?ref=${code}` };
}

/**
 * Look up a referral code -> get referrer wallet
 */
export function resolveReferral(code) {
    if (!code) return null;
    const data = loadReferrals();
    const entry = data.codes[code.toUpperCase()];
    return entry ? entry.wallet : null;
}

/**
 * Record a referral fee from a trade
 * Call this when a trade is executed and the trader was referred
 */
export function recordReferralFee(referrerWallet, { tradeFee, tradeType, tokenMint, trader }) {
    if (!referrerWallet) return;

    const data = loadReferrals();
    const code = data.wallets[referrerWallet];
    if (!code) return;

    const referralFee = tradeFee * (REFERRER_FEE_PCT / 100);

    // Update code stats
    if (data.codes[code]) {
        data.codes[code].referrals++;
        data.codes[code].totalEarnings += referralFee;
    }

    // Update earnings
    if (!data.earnings[referrerWallet]) {
        data.earnings[referrerWallet] = { total: 0, pending: 0, trades: [] };
    }

    data.earnings[referrerWallet].total += referralFee;
    data.earnings[referrerWallet].pending += referralFee;
    data.earnings[referrerWallet].trades.push({
        fee: referralFee,
        type: tradeType,
        token: tokenMint,
        trader: trader.slice(0, 8),
        timestamp: Date.now(),
    });

    // Keep only last 100 trades
    if (data.earnings[referrerWallet].trades.length > 100) {
        data.earnings[referrerWallet].trades = data.earnings[referrerWallet].trades.slice(-100);
    }

    saveReferrals(data);

    return { referralFee, totalEarnings: data.earnings[referrerWallet].total };
}

/**
 * Get referral dashboard data for a wallet
 */
export function getReferralDashboard(wallet) {
    if (!wallet) return { error: 'Wallet required' };

    const data = loadReferrals();
    const code = data.wallets[wallet];

    if (!code) return { hasCode: false };

    const codeData = data.codes[code] || {};
    const earnings = data.earnings[wallet] || { total: 0, pending: 0, trades: [] };

    return {
        hasCode: true,
        code,
        shareUrl: `/discover?ref=${code}`,
        stats: {
            referrals: codeData.referrals || 0,
            totalEarnings: earnings.total,
            pendingEarnings: earnings.pending,
        },
        recentTrades: earnings.trades.slice(-10).reverse(),
    };
}

/**
 * Get leaderboard of top referrers
 */
export function getReferralLeaderboard(limit = 10) {
    const data = loadReferrals();
    const entries = Object.entries(data.codes)
        .map(([code, info]) => ({
            code,
            wallet: info.wallet.slice(0, 6) + '...' + info.wallet.slice(-4),
            referrals: info.referrals,
            earnings: info.totalEarnings,
        }))
        .sort((a, b) => b.earnings - a.earnings)
        .slice(0, limit);

    return entries;
}
