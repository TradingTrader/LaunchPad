// ============================================================
// Comments & Chat System v1.0
// Per-token threaded comments with reactions & real-time
// ============================================================

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import crypto from 'crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const COMMENTS_DIR = path.join(__dirname, '..', 'data', 'comments');

// Ensure directory exists
if (!fs.existsSync(COMMENTS_DIR)) fs.mkdirSync(COMMENTS_DIR, { recursive: true });

// ============================================================
// Profanity Filter (basic)
// ============================================================
const BLOCKED_WORDS = ['scam', 'rugpull', 'rug pull', 'ponzi', 'hack'];
function filterText(text) {
    let clean = text;
    BLOCKED_WORDS.forEach(word => {
        const regex = new RegExp(word, 'gi');
        clean = clean.replace(regex, '*'.repeat(word.length));
    });
    return clean;
}

function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/[<>]/g, '').trim().substring(0, 500);
}

// ============================================================
// Rate Limiting
// ============================================================
const rateLimits = new Map(); // wallet -> lastCommentTime
const RATE_LIMIT_MS = 10000; // 10 seconds between comments

function checkRateLimit(wallet) {
    const last = rateLimits.get(wallet) || 0;
    const now = Date.now();
    if (now - last < RATE_LIMIT_MS) {
        return { allowed: false, retryAfter: Math.ceil((RATE_LIMIT_MS - (now - last)) / 1000) };
    }
    rateLimits.set(wallet, now);
    return { allowed: true };
}

// ============================================================
// Database (JSON per token)
// ============================================================
function getCommentsPath(mintAddress) {
    return path.join(COMMENTS_DIR, `${mintAddress}.json`);
}

function loadComments(mintAddress) {
    try {
        const fp = getCommentsPath(mintAddress);
        if (fs.existsSync(fp)) {
            return JSON.parse(fs.readFileSync(fp, 'utf-8'));
        }
    } catch (e) { console.error('Comments load error:', e.message); }
    return { comments: [], stats: { total: 0, participants: [] } };
}

function saveComments(mintAddress, data) {
    try {
        fs.writeFileSync(getCommentsPath(mintAddress), JSON.stringify(data, null, 2));
    } catch (e) { console.error('Comments save error:', e.message); }
}

// ============================================================
// Available Reactions
// ============================================================
const VALID_REACTIONS = ['🚀', '🔥', '💎', '🗑️', '😂', '💀', '📈', '📉'];

// ============================================================
// Public API
// ============================================================

/**
 * Add a comment to a token
 */
export function addComment(mintAddress, { wallet, text, replyTo = null }) {
    if (!wallet || !text) return { error: 'Wallet and text required' };
    if (text.length < 1) return { error: 'Comment too short' };
    if (text.length > 500) return { error: 'Comment too long (max 500 chars)' };

    // Rate limit
    const rl = checkRateLimit(wallet);
    if (!rl.allowed) return { error: `Rate limited. Retry in ${rl.retryAfter}s` };

    const data = loadComments(mintAddress);

    // Validate replyTo exists
    if (replyTo && !data.comments.find(c => c.id === replyTo)) {
        return { error: 'Reply target not found' };
    }

    const comment = {
        id: crypto.randomBytes(8).toString('hex'),
        wallet: sanitize(wallet),
        text: filterText(sanitize(text)),
        replyTo: replyTo || null,
        reactions: {},
        timestamp: Date.now(),
        edited: false,
    };

    data.comments.push(comment);
    data.stats.total++;
    if (!data.stats.participants.includes(wallet)) {
        data.stats.participants.push(wallet);
    }

    saveComments(mintAddress, data);

    return { success: true, comment };
}

/**
 * Get paginated comments for a token
 */
export function getComments(mintAddress, { page = 1, limit = 50, sort = 'newest' } = {}) {
    const data = loadComments(mintAddress);
    let comments = [...data.comments];

    // Sort
    if (sort === 'newest') {
        comments.sort((a, b) => b.timestamp - a.timestamp);
    } else if (sort === 'oldest') {
        comments.sort((a, b) => a.timestamp - b.timestamp);
    } else if (sort === 'reactions') {
        comments.sort((a, b) => {
            const aTotal = Object.values(a.reactions).reduce((s, v) => s + v, 0);
            const bTotal = Object.values(b.reactions).reduce((s, v) => s + v, 0);
            return bTotal - aTotal;
        });
    }

    // Paginate
    const start = (page - 1) * limit;
    const paged = comments.slice(start, start + limit);

    // Build thread structure
    const threaded = paged.map(c => ({
        ...c,
        replies: data.comments
            .filter(r => r.replyTo === c.id)
            .sort((a, b) => a.timestamp - b.timestamp)
            .slice(0, 10), // Max 10 replies shown inline
    }));

    return {
        comments: threaded.filter(c => !c.replyTo), // Only top-level
        total: data.stats.total,
        participants: data.stats.participants.length,
        page,
        totalPages: Math.ceil(data.comments.filter(c => !c.replyTo).length / limit),
    };
}

/**
 * Add a reaction to a comment
 */
export function addReaction(mintAddress, commentId, { wallet, emoji }) {
    if (!wallet || !emoji) return { error: 'Wallet and emoji required' };
    if (!VALID_REACTIONS.includes(emoji)) return { error: 'Invalid reaction' };

    const data = loadComments(mintAddress);
    const comment = data.comments.find(c => c.id === commentId);
    if (!comment) return { error: 'Comment not found' };

    // Toggle reaction (add or remove)
    if (!comment.reactions[emoji]) comment.reactions[emoji] = 0;
    comment.reactions[emoji]++;
    if (comment.reactions[emoji] <= 0) delete comment.reactions[emoji];

    saveComments(mintAddress, data);

    return { success: true, reactions: comment.reactions };
}

/**
 * Get comment count for a token (for discovery page)
 */
export function getCommentCount(mintAddress) {
    const data = loadComments(mintAddress);
    return data.stats.total;
}
