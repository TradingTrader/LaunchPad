import express from 'express';
import multer from 'multer';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import crypto from 'crypto';
import http from 'http';
import { WebSocketServer } from 'ws';
import { initCurve, getBuyQuote, getSellQuote, executeBuy, executeSell, getCurveState, getAllCurves, getOHLC } from './server/bondingCurve.js';
import { generateTradePage } from './server/tradePage.js';
import { addComment, getComments, addReaction, getCommentCount } from './server/comments.js';
import { recordTradeForKOTH, getKing, getTrending } from './server/kingOfHill.js';
import { generateReferralCode, resolveReferral, recordReferralFee, getReferralDashboard, getReferralLeaderboard } from './server/referrals.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });
const PORT = process.env.PORT || 3001;

// ============================================================
// WebSocket â€” Real-time trade broadcasting
// ============================================================
const wsClients = new Map(); // mint -> Set of ws clients

wss.on('connection', (ws, req) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const mint = url.searchParams.get('mint') || 'global';
    if (!wsClients.has(mint)) wsClients.set(mint, new Set());
    wsClients.get(mint).add(ws);
    ws.mintRoom = mint;
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('close', () => {
        const room = wsClients.get(ws.mintRoom);
        if (room) { room.delete(ws); if (room.size === 0) wsClients.delete(ws.mintRoom); }
    });
    // Send initial state
    const state = getCurveState(mint);
    if (state) ws.send(JSON.stringify({ type: 'state', data: state }));
});

// Heartbeat
setInterval(() => {
    wss.clients.forEach(ws => {
        if (!ws.isAlive) return ws.terminate();
        ws.isAlive = false;
        ws.ping();
    });
}, 30000);

function broadcast(mint, message) {
    const msg = JSON.stringify(message);
    const room = wsClients.get(mint);
    if (room) room.forEach(ws => { if (ws.readyState === 1) ws.send(msg); });
    // Also broadcast to global listeners
    const global = wsClients.get('global');
    if (global) global.forEach(ws => { if (ws.readyState === 1) ws.send(msg); });
}

// ============================================================
// Middleware
// ============================================================

// Security headers (production)
if (process.env.NODE_ENV === 'production') {
    app.use((_req, res, next) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');
        res.setHeader('X-XSS-Protection', '1; mode=block');
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
        res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
        next();
    });
}

app.use(cors());
app.use(express.json());

// Rate limiting (in-memory, per IP)
const rateLimitMap = new Map();
const RATE_LIMIT_WINDOW = 60 * 1000; // 1 minute
const RATE_LIMIT_MAX = 30; // 30 requests per minute

function rateLimit(req, res, next) {
    const ip = req.ip || req.connection.remoteAddress;
    const now = Date.now();
    if (!rateLimitMap.has(ip)) {
        rateLimitMap.set(ip, { count: 1, windowStart: now });
        return next();
    }
    const entry = rateLimitMap.get(ip);
    if (now - entry.windowStart > RATE_LIMIT_WINDOW) {
        entry.count = 1;
        entry.windowStart = now;
        return next();
    }
    entry.count++;
    if (entry.count > RATE_LIMIT_MAX) {
        return res.status(429).json({ error: 'Too many requests. Please wait.' });
    }
    next();
}
app.use('/api', rateLimit);

// Clean rate limit map every 5 minutes
setInterval(() => {
    const now = Date.now();
    for (const [ip, entry] of rateLimitMap) {
        if (now - entry.windowStart > RATE_LIMIT_WINDOW * 2) rateLimitMap.delete(ip);
    }
}, 5 * 60 * 1000);

// ============================================================
// Directory Setup
// ============================================================
const uploadsDir = path.join(__dirname, 'public', 'uploads');
const metadataDir = path.join(__dirname, 'public', 'metadata');
const dataDir = path.join(__dirname, 'data');

[uploadsDir, metadataDir, dataDir].forEach(dir => {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Serve static files
app.use('/uploads', express.static(uploadsDir));
app.use('/metadata', express.static(metadataDir));

// ============================================================
// Token Database (JSON file)
// ============================================================
const DB_PATH = path.join(dataDir, 'tokens.json');

function loadTokens() {
    try {
        if (fs.existsSync(DB_PATH)) {
            return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
        }
    } catch (e) { console.error('DB read error:', e); }
    return { tokens: [], stats: { totalCreated: 0, totalFeesSOL: 0 } };
}

function saveTokens(db) {
    try {
        fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    } catch (e) { console.error('DB write error:', e); }
}

// ============================================================
// Multer Config
// ============================================================
const storage = multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir),
    filename: (_req, file, cb) => {
        const ext = path.extname(file.originalname).toLowerCase();
        const allowed = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
        if (!allowed.includes(ext)) return cb(new Error('Invalid file type'));
        const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${ext}`;
        cb(null, uniqueName);
    },
});
const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype.startsWith('image/')) cb(null, true);
        else cb(new Error('Only image files are allowed'));
    },
});

// ============================================================
// API Routes
// ============================================================

// Health check
app.get('/api/health', (_req, res) => {
    const db = loadTokens();
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        tokensCreated: db.stats.totalCreated,
        version: '3.0.0',
    });
});

// Upload metadata
app.post('/api/metadata', upload.single('image'), (req, res) => {
    try {
        const { name, symbol, description, mintAddress } = req.body;
        if (!name || !symbol) return res.status(400).json({ error: 'Name and symbol required' });

        const imageUrl = req.file
            ? `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`
            : req.body.imageUrl || '';

        const metadata = {
            name: sanitize(name),
            symbol: sanitize(symbol),
            description: sanitize(description || ''),
            image: imageUrl,
            external_url: req.body.website || '',
            properties: {
                files: imageUrl ? [{ uri: imageUrl, type: req.file?.mimetype || 'image/png' }] : [],
                category: 'fungible',
            },
            attributes: [],
        };

        const metadataFilename = `${mintAddress || Date.now()}.json`;
        const metadataPath = path.join(metadataDir, metadataFilename);
        fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

        const metadataUrl = `${req.protocol}://${req.get('host')}/metadata/${metadataFilename}`;
        res.json({ success: true, metadataUrl, imageUrl });
    } catch (error) {
        console.error('Metadata upload error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Register created token
app.post('/api/token', (req, res) => {
    try {
        const { mintAddress, name, symbol, supply, decimals, description,
            website, twitter, telegram, discord, signature,
            revokeMint, revokeFreeze, imageUrl, creator, fee } = req.body;

        if (!mintAddress || !name || !symbol) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const db = loadTokens();
        const tokenEntry = {
            id: crypto.randomBytes(8).toString('hex'),
            mintAddress: sanitize(mintAddress),
            name: sanitize(name),
            symbol: sanitize(symbol),
            supply: String(supply),
            decimals: Number(decimals) || 9,
            description: sanitize(description || ''),
            website: sanitize(website || ''),
            twitter: sanitize(twitter || ''),
            telegram: sanitize(telegram || ''),
            discord: sanitize(discord || ''),
            imageUrl: imageUrl || '',
            signature: signature || '',
            creator: creator || '',
            revokeMint: !!revokeMint,
            revokeFreeze: !!revokeFreeze,
            fee: Number(fee) || 0.15,
            createdAt: new Date().toISOString(),
        };

        db.tokens.push(tokenEntry);
        db.stats.totalCreated++;
        db.stats.totalFeesSOL += tokenEntry.fee;
        saveTokens(db);

        const tokenPageUrl = `${req.protocol}://${req.get('host')}/token/${mintAddress}`;
        const tradePageUrl = `${req.protocol}://${req.get('host')}/trade/${mintAddress}`;

        // Auto-initialize bonding curve
        initCurve(mintAddress, tokenEntry);

        res.json({ success: true, tokenPageUrl, tradePageUrl, id: tokenEntry.id });
    } catch (error) {
        console.error('Token registration error:', error);
        res.status(500).json({ error: error.message });
    }
});

// Get all tokens (for admin)
app.get('/api/tokens', (req, res) => {
    const db = loadTokens();
    res.json({
        tokens: db.tokens.map(t => ({
            mintAddress: t.mintAddress,
            name: t.name,
            symbol: t.symbol,
            supply: t.supply,
            creator: t.creator,
            createdAt: t.createdAt,
            fee: t.fee,
            imageUrl: t.imageUrl,
        })),
        stats: db.stats,
    });
});

// Get single token
app.get('/api/token/:mint', (req, res) => {
    const db = loadTokens();
    const token = db.tokens.find(t => t.mintAddress === req.params.mint);
    if (!token) return res.status(404).json({ error: 'Token not found' });
    res.json(token);
});

// ============================================================
// Public Token Page (hosted landing page)
// ============================================================
app.get('/token/:mint', (req, res) => {
    const db = loadTokens();
    const token = db.tokens.find(t => t.mintAddress === req.params.mint);
    if (!token) {
        return res.status(404).send(generateErrorPage('Token Not Found', 'This token has not been registered on LaunchPad Express.'));
    }
    res.send(generateTokenPage(token));
});

// ============================================================
// Admin Dashboard
// ============================================================
app.get('/admin', (_req, res) => {
    const db = loadTokens();
    res.send(generateAdminPage(db));
});

// ============================================================
// Trading API (Bonding Curve)
// ============================================================

// Get buy quote
app.get('/api/trade/:mint/buy-quote', (req, res) => {
    const { amount } = req.query;
    if (!amount) return res.status(400).json({ error: 'Amount required' });
    const quote = getBuyQuote(req.params.mint, Number(amount));
    if (!quote) return res.status(404).json({ error: 'Token not found' });
    res.json(quote);
});

// Get sell quote
app.get('/api/trade/:mint/sell-quote', (req, res) => {
    const { amount } = req.query;
    if (!amount) return res.status(400).json({ error: 'Amount required' });
    const quote = getSellQuote(req.params.mint, Number(amount));
    if (!quote) return res.status(404).json({ error: 'Token not found' });
    res.json(quote);
});

// Execute buy
app.post('/api/trade/:mint/buy', (req, res) => {
    const { solAmount, buyer, signature, referralCode } = req.body;
    if (!solAmount || !buyer) return res.status(400).json({ error: 'Missing fields' });
    const result = executeBuy(req.params.mint, solAmount, buyer, signature);
    if (result.success) {
        broadcast(req.params.mint, { type: 'trade', data: result.trade, state: getCurveState(req.params.mint) });
        // KOTH tracking
        recordTradeForKOTH(req.params.mint, { type: 'buy', solAmount: Number(solAmount), trader: buyer, timestamp: Date.now() });
        // Referral fee
        if (referralCode) {
            const referrer = resolveReferral(referralCode);
            if (referrer && referrer !== buyer) {
                recordReferralFee(referrer, { tradeFee: result.trade.fee, tradeType: 'buy', tokenMint: req.params.mint, trader: buyer });
            }
        }
    }
    res.json(result);
});

// Execute sell
app.post('/api/trade/:mint/sell', (req, res) => {
    const { tokenAmount, seller, signature, referralCode } = req.body;
    if (!tokenAmount || !seller) return res.status(400).json({ error: 'Missing fields' });
    const result = executeSell(req.params.mint, tokenAmount, seller, signature);
    if (result.success) {
        broadcast(req.params.mint, { type: 'trade', data: result.trade, state: getCurveState(req.params.mint) });
        // Referral fee
        if (referralCode) {
            const referrer = resolveReferral(referralCode);
            if (referrer && referrer !== seller) {
                recordReferralFee(referrer, { tradeFee: result.trade.fee, tradeType: 'sell', tokenMint: req.params.mint, trader: seller });
            }
        }
    }
    res.json(result);
});

// Get curve state
app.get('/api/trade/:mint', (req, res) => {
    const state = getCurveState(req.params.mint);
    if (!state) return res.status(404).json({ error: 'Token not found' });
    res.json(state);
});

// List all tradeable tokens
app.get('/api/trade', (_req, res) => {
    res.json(getAllCurves());
});

// OHLC candle data for TradingView charts
app.get('/api/trade/:mint/ohlc', (req, res) => {
    const interval = parseInt(req.query.interval) || 60000;
    const candles = getOHLC(req.params.mint, interval);
    res.json(candles);
});

// ============================================================
// Trending & KOTH API
// ============================================================

// Get trending tokens
app.get('/api/trending', (_req, res) => {
    const allTokens = getAllCurves();
    const commentCounts = {};
    allTokens.forEach(t => { commentCounts[t.mintAddress] = getCommentCount(t.mintAddress); });
    const trending = getTrending(allTokens, commentCounts, 20);
    res.json({ trending });
});

// Get KOTH for a token
app.get('/api/trade/:mint/king', (req, res) => {
    const king = getKing(req.params.mint);
    res.json({ king });
});

// ============================================================
// Referral API
// ============================================================

// Generate referral code
app.post('/api/referral/generate', (req, res) => {
    const { wallet } = req.body;
    if (!wallet) return res.status(400).json({ error: 'Wallet required' });
    const result = generateReferralCode(wallet);
    res.json(result);
});

// Get referral dashboard
app.get('/api/referral/:wallet', (req, res) => {
    const dashboard = getReferralDashboard(req.params.wallet);
    res.json(dashboard);
});

// Get referral leaderboard
app.get('/api/referral-leaderboard', (_req, res) => {
    const leaderboard = getReferralLeaderboard(10);
    res.json({ leaderboard });
});

// ============================================================
// Comment API Routes
// ============================================================

// Get comments for a token
app.get('/api/trade/:mint/comments', (req, res) => {
    const { page, limit, sort } = req.query;
    const result = getComments(req.params.mint, {
        page: parseInt(page) || 1,
        limit: parseInt(limit) || 50,
        sort: sort || 'newest',
    });
    res.json(result);
});

// Post a comment
app.post('/api/trade/:mint/comment', (req, res) => {
    const { wallet, text, replyTo } = req.body;
    if (!wallet || !text) return res.status(400).json({ error: 'Wallet and text required' });
    const result = addComment(req.params.mint, { wallet, text, replyTo });
    if (result.error) return res.status(400).json(result);
    // Broadcast to WebSocket room
    broadcast(req.params.mint, { type: 'comment', data: result.comment });
    res.json(result);
});

// Add reaction to a comment
app.post('/api/trade/:mint/comment/:id/react', (req, res) => {
    const { wallet, emoji } = req.body;
    const result = addReaction(req.params.mint, req.params.id, { wallet, emoji });
    if (result.error) return res.status(400).json(result);
    broadcast(req.params.mint, { type: 'reaction', commentId: req.params.id, reactions: result.reactions });
    res.json(result);
});

// ============================================================
// Trading Page (Pump.fun style)
// ============================================================
app.get('/trade/:mint', (req, res) => {
    const state = getCurveState(req.params.mint);
    if (!state) return res.status(404).send(generateErrorPage('Token Not Found', 'This token is not available for trading.'));
    res.send(generateTradePage(state));
});

// ============================================================
// Discovery Page (Browse all tokens â€” pump.fun homepage style)
// ============================================================
app.get('/discover', (_req, res) => {
    const tokens = getAllCurves();
    const db = loadTokens();
    // Build comment counts for trending
    const commentCounts = {};
    tokens.forEach(t => { commentCounts[t.mintAddress] = getCommentCount(t.mintAddress); });
    const trending = getTrending(tokens, commentCounts, 100);
    res.send(generateDiscoverPage(trending, db.stats, commentCounts));
});


// ============================================================
// Production: Serve Vite build for token creator (root /)
// Dev: Vite dev server runs on port 3000, proxies /api to 3001
// ============================================================
const distPath = path.join(__dirname, 'dist');
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction && fs.existsSync(distPath)) {
    // Serve static assets from Vite build
    app.use(express.static(distPath));
    // Root route serves the Vite SPA (token creation wizard)
    app.get('/', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
    });
} else {
    // In dev mode, root redirects to discover (Vite runs on :3000)
    app.get('/', (_req, res) => {
        res.redirect('/discover');
    });
}

// ============================================================
// Start Server
// ============================================================
server.listen(PORT, () => {
    const db = loadTokens();
    console.log(`\nðŸš€ LaunchPad Express API Server v4.0`);
    console.log(`ðŸ“¡ API:        http://localhost:${PORT}`);
    console.log(`ðŸ”Œ WebSocket:  ws://localhost:${PORT}`);
    console.log(`ðŸ“Š Admin:      http://localhost:${PORT}/admin`);
    console.log(`ðŸ”¥ Discover:   http://localhost:${PORT}/discover`);
    console.log(`ðŸ’± Trade:      http://localhost:${PORT}/trade/{mint}`);
    console.log(`ðŸ“ Uploads:    ${uploadsDir}`);
    console.log(`ðŸ’¾ Database:   ${DB_PATH}`);
    console.log(`ðŸª™ Tokens:     ${db.stats.totalCreated} created`);
    console.log(`ðŸ’° Revenue:    ${db.stats.totalFeesSOL.toFixed(2)} SOL earned\n`);
});

// ============================================================
// Helpers
// ============================================================
function sanitize(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/[<>]/g, '').trim().substring(0, 500);
}

// ============================================================
// HTML Page Generators
// ============================================================
function generateTokenPage(token) {
    const explorerUrl = `https://solscan.io/token/${token.mintAddress}`;
    const formattedSupply = Number(token.supply).toLocaleString();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${e(token.name)} ($${e(token.symbol)}) â€” Token Info</title>
  <meta name="description" content="${e(token.description || token.name + ' on Solana')}">
  <meta property="og:title" content="${e(token.name)} ($${e(token.symbol)})">
  <meta property="og:description" content="${e(token.description || 'A verified Solana token launched with LaunchPad Express')}">
  <meta property="og:image" content="${token.imageUrl || ''}">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${e(token.name)} ($${e(token.symbol)})">
  <meta name="twitter:description" content="${e(token.description || 'A verified Solana token')}">
  <meta name="twitter:image" content="${token.imageUrl || ''}">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>${getTokenPageCSS()}</style>
</head>
<body>
  <div class="bg-fx"><div class="orb o1"></div><div class="orb o2"></div></div>
  <div class="container">
    <nav class="nav">
      <a href="/" class="nav-brand">ðŸš€ LaunchPad Express</a>
      <a href="${explorerUrl}" target="_blank" class="nav-link">View on Solscan â†’</a>
    </nav>
    <div class="hero">
      ${token.imageUrl
            ? `<img src="${token.imageUrl}" alt="${e(token.name)}" class="token-logo" onerror="this.style.display='none'">`
            : `<div class="token-logo-placeholder">ðŸª™</div>`}
      <h1>${e(token.name)}</h1>
      <div class="symbol-badge">$${e(token.symbol)}</div>
      ${token.description ? `<p class="desc">${e(token.description)}</p>` : ''}
      <div class="links">
        <a href="${explorerUrl}" target="_blank" class="link-btn">ðŸ” Solscan</a>
        ${token.website ? `<a href="${e(token.website)}" target="_blank" class="link-btn">ðŸŒ Website</a>` : ''}
        ${token.twitter ? `<a href="https://twitter.com/${e(token.twitter.replace('@', ''))}" target="_blank" class="link-btn">ð• Twitter</a>` : ''}
        ${token.telegram ? `<a href="https://${token.telegram.startsWith('t.me') ? e(token.telegram) : 't.me/' + e(token.telegram)}" target="_blank" class="link-btn">âœˆï¸ Telegram</a>` : ''}
        ${token.discord ? `<a href="https://${token.discord.startsWith('discord') ? e(token.discord) : 'discord.gg/' + e(token.discord)}" target="_blank" class="link-btn">ðŸ’¬ Discord</a>` : ''}
      </div>
    </div>
    <div class="card">
      <div class="card-title">ðŸ“Š Tokenomics</div>
      <div class="grid">
        <div class="info-item"><div class="info-label">Total Supply</div><div class="info-value">${formattedSupply}</div></div>
        <div class="info-item"><div class="info-label">Decimals</div><div class="info-value">${token.decimals}</div></div>
        <div class="info-item full"><div class="info-label">Token Mint Address</div><div class="info-value mono">${token.mintAddress}</div></div>
        <div class="info-item full"><div class="info-label">Creator</div><div class="info-value mono">${token.creator || 'Unknown'}</div></div>
      </div>
    </div>
    <div class="card">
      <div class="card-title">ðŸ›¡ï¸ Security Audit</div>
      <div class="checks">
        <div class="check-item ${token.revokeMint ? 'pass' : 'warn'}">
          <span class="check-icon">${token.revokeMint ? 'âœ…' : 'âš ï¸'}</span>
          <div><strong>Mint Authority</strong><br><span>${token.revokeMint ? 'Revoked â€” Fixed supply forever' : 'Active â€” Supply can be increased'}</span></div>
        </div>
        <div class="check-item ${token.revokeFreeze ? 'pass' : 'warn'}">
          <span class="check-icon">${token.revokeFreeze ? 'âœ…' : 'âš ï¸'}</span>
          <div><strong>Freeze Authority</strong><br><span>${token.revokeFreeze ? 'Revoked â€” Accounts cannot be frozen' : 'Active â€” Accounts can be frozen'}</span></div>
        </div>
      </div>
      <div class="verified-badge">ðŸ† Verified by LaunchPad Express â€¢ Launched ${new Date(token.createdAt).toLocaleDateString()}</div>
    </div>
    <footer>
      <p>Powered by <a href="/">LaunchPad Express</a> ðŸš€ â€” The #1 Token Launchpad on Solana</p>
      <p class="footer-sub">Create your token at <a href="/">launchpadexpress.com</a></p>
    </footer>
  </div>
</body>
</html>`;
}

function generateAdminPage(db) {
    const tokenRows = db.tokens.slice().reverse().map(t => `
    <tr>
      <td><div class="token-cell">${t.imageUrl ? `<img src="${t.imageUrl}" class="mini-logo">` : 'ðŸª™'}<div><strong>${e(t.name)}</strong><br><span class="muted">$${e(t.symbol)}</span></div></div></td>
      <td class="mono">${t.mintAddress.slice(0, 6)}...${t.mintAddress.slice(-4)}</td>
      <td>${Number(t.supply).toLocaleString()}</td>
      <td class="mono">${t.creator ? t.creator.slice(0, 4) + '...' + t.creator.slice(-4) : 'â€”'}</td>
      <td>${t.fee} SOL</td>
      <td>${new Date(t.createdAt).toLocaleDateString()}</td>
      <td><a href="/token/${t.mintAddress}" target="_blank" class="view-link">View â†’</a></td>
    </tr>`).join('');

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Admin Dashboard â€” LaunchPad Express</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400&display=swap" rel="stylesheet">
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;background:#06060e;color:#f0f0f5;min-height:100vh;padding:2rem}
    .container{max-width:1100px;margin:0 auto}
    h1{font-size:2rem;font-weight:900;margin-bottom:.5rem}
    .subtitle{color:rgba(240,240,245,.5);margin-bottom:2rem}
    .stats-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:1rem;margin-bottom:2.5rem}
    .stat-card{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:16px;padding:1.5rem;text-align:center}
    .stat-val{font-size:2rem;font-weight:800;background:linear-gradient(135deg,#7c3aed,#06b6d4);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
    .stat-lbl{font-size:.8rem;color:rgba(240,240,245,.4);text-transform:uppercase;letter-spacing:.05em;margin-top:4px;font-weight:600}
    table{width:100%;border-collapse:separate;border-spacing:0;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.08);border-radius:16px;overflow:hidden}
    th{text-align:left;padding:14px 16px;font-size:.75rem;text-transform:uppercase;letter-spacing:.05em;color:rgba(240,240,245,.4);border-bottom:1px solid rgba(255,255,255,.08);font-weight:700}
    td{padding:12px 16px;border-bottom:1px solid rgba(255,255,255,.04);font-size:.9rem}
    tr:last-child td{border-bottom:none}
    tr:hover td{background:rgba(124,58,237,.04)}
    .mono{font-family:'JetBrains Mono',monospace;font-size:.8rem;color:#06b6d4}
    .muted{font-size:.8rem;color:rgba(240,240,245,.4)}
    .token-cell{display:flex;align-items:center;gap:10px}
    .mini-logo{width:32px;height:32px;border-radius:50%;object-fit:cover}
    .view-link{color:#7c3aed;text-decoration:none;font-weight:600;font-size:.85rem}
    .view-link:hover{text-decoration:underline}
    .empty{text-align:center;padding:3rem;color:rgba(240,240,245,.3)}
    .refresh{display:inline-block;padding:8px 20px;background:linear-gradient(135deg,#7c3aed,#06b6d4);border:none;border-radius:10px;color:white;font-weight:600;cursor:pointer;text-decoration:none;font-size:.85rem;margin-bottom:1.5rem}
    @media(max-width:768px){.stats-grid{grid-template-columns:1fr 1fr}table{font-size:.8rem}}
  </style>
</head>
<body>
  <div class="container">
    <h1>ðŸš€ Admin Dashboard</h1>
    <p class="subtitle">LaunchPad Express â€” Revenue & Token Tracker</p>
    <div class="stats-grid">
      <div class="stat-card"><div class="stat-val">${db.stats.totalCreated}</div><div class="stat-lbl">Tokens Created</div></div>
      <div class="stat-card"><div class="stat-val">${db.stats.totalFeesSOL.toFixed(2)}</div><div class="stat-lbl">SOL Earned</div></div>
      <div class="stat-card"><div class="stat-val">$${(db.stats.totalFeesSOL * 150).toFixed(0)}</div><div class="stat-lbl">USD Estimate</div></div>
      <div class="stat-card"><div class="stat-val">${db.tokens.length > 0 ? new Date(db.tokens[db.tokens.length - 1].createdAt).toLocaleDateString() : 'â€”'}</div><div class="stat-lbl">Last Launch</div></div>
    </div>
    <a href="/admin" class="refresh">ðŸ”„ Refresh</a>
    ${db.tokens.length === 0
            ? '<div class="empty">No tokens created yet. Launch your first token to see it here!</div>'
            : `<table>
        <thead><tr><th>Token</th><th>Mint</th><th>Supply</th><th>Creator</th><th>Fee</th><th>Date</th><th></th></tr></thead>
        <tbody>${tokenRows}</tbody>
      </table>`}
  </div>
</body>
</html>`;
}

function generateErrorPage(title, message) {
    return `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${title}</title>
  <style>body{font-family:'Inter',sans-serif;background:#06060e;color:#f0f0f5;display:flex;align-items:center;justify-content:center;min-height:100vh;text-align:center}
  .box{padding:3rem}.emoji{font-size:4rem;margin-bottom:1rem}h1{margin-bottom:.5rem}p{color:rgba(240,240,245,.5)}a{color:#7c3aed;text-decoration:none}</style></head>
  <body><div class="box"><div class="emoji">ðŸ”</div><h1>${title}</h1><p>${message}</p><p style="margin-top:1rem"><a href="/">â† Back to LaunchPad Express</a></p></div></body></html>`;
}

function getTokenPageCSS() {
    return `*{box-sizing:border-box;margin:0;padding:0}body{font-family:'Inter',sans-serif;background:#06060e;color:#f0f0f5;min-height:100vh;overflow-x:hidden;line-height:1.6}
  .bg-fx{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}.orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.12;animation:f 20s ease-in-out infinite}.o1{width:500px;height:500px;background:#7c3aed;top:-150px;left:-150px}.o2{width:400px;height:400px;background:#06b6d4;top:50%;right:-200px;animation-delay:-7s}@keyframes f{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,-30px) scale(1.1)}}
  .container{position:relative;z-index:1;max-width:720px;margin:0 auto;padding:1rem 1.5rem 2rem}
  .nav{display:flex;justify-content:space-between;align-items:center;padding:1rem 0;margin-bottom:1rem;border-bottom:1px solid rgba(255,255,255,.06)}.nav-brand{color:#f0f0f5;text-decoration:none;font-weight:800;font-size:1rem}.nav-link{color:#7c3aed;text-decoration:none;font-size:.85rem;font-weight:600}.nav-link:hover{text-decoration:underline}
  .hero{text-align:center;padding:2rem 0 2.5rem}
  .token-logo{width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.08);margin-bottom:1.5rem;background:rgba(255,255,255,.03)}
  .token-logo-placeholder{width:96px;height:96px;border-radius:50%;border:3px solid rgba(255,255,255,.08);margin:0 auto 1.5rem;display:flex;align-items:center;justify-content:center;font-size:2.5rem;background:rgba(255,255,255,.03)}
  h1{font-size:2.5rem;font-weight:900;line-height:1.1;margin-bottom:.5rem}
  .symbol-badge{display:inline-block;padding:4px 16px;background:linear-gradient(135deg,#7c3aed,#06b6d4);border-radius:8px;font-size:.9rem;font-weight:700;margin-bottom:1rem}
  .desc{font-size:1rem;color:rgba(240,240,245,.55);max-width:500px;margin:0 auto 1.5rem}
  .links{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:1.5rem}
  .link-btn{padding:10px 20px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.08);border-radius:10px;color:rgba(240,240,245,.6);text-decoration:none;font-size:.85rem;font-weight:600;transition:all .25s ease}.link-btn:hover{border-color:#7c3aed;color:#f0f0f5}
  .card{background:rgba(15,15,35,.65);backdrop-filter:blur(20px);border:1px solid rgba(255,255,255,.08);border-radius:20px;padding:1.75rem;margin-bottom:1.25rem}
  .card-title{font-size:1.15rem;font-weight:800;margin-bottom:1.25rem}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:.75rem}.full{grid-column:1/-1}
  .info-item{padding:12px 16px;background:rgba(255,255,255,.03);border-radius:10px;border:1px solid rgba(255,255,255,.05)}.info-label{font-size:.7rem;color:rgba(240,240,245,.35);text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-bottom:4px}.info-value{font-size:.95rem;font-weight:700;word-break:break-all}.info-value.mono{font-family:'JetBrains Mono',monospace;font-size:.75rem;color:#06b6d4}
  .checks{display:flex;flex-direction:column;gap:.75rem}
  .check-item{display:flex;align-items:flex-start;gap:12px;padding:14px 16px;border-radius:12px;border:1px solid rgba(255,255,255,.05)}.check-item.pass{background:rgba(16,185,129,.04);border-color:rgba(16,185,129,.12)}.check-item.warn{background:rgba(236,72,153,.04);border-color:rgba(236,72,153,.12)}.check-icon{font-size:1.3rem;flex-shrink:0;margin-top:2px}.check-item strong{font-size:.9rem}.check-item span{font-size:.8rem;color:rgba(240,240,245,.45)}
  .verified-badge{display:flex;align-items:center;justify-content:center;gap:8px;padding:.75rem;background:rgba(16,185,129,.06);border:1px solid rgba(16,185,129,.12);border-radius:10px;font-size:.8rem;color:#10b981;font-weight:600;margin-top:1rem}
  footer{text-align:center;padding:1.5rem 0;color:rgba(240,240,245,.3);font-size:.8rem;border-top:1px solid rgba(255,255,255,.06);margin-top:1rem}footer a{color:#7c3aed;text-decoration:none}.footer-sub{margin-top:4px;font-size:.75rem}
  @media(max-width:600px){.grid{grid-template-columns:1fr}h1{font-size:1.8rem}.hero{padding:1.5rem 0}}`;
}

function e(str) {
    if (typeof str !== 'string') return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}


// generateTradePage() is now imported from ./server/tradePage.js


// ============================================================
// Discovery Page Generator (Pump.fun Homepage Style)
// ============================================================
function generateDiscoverPage(tokens, stats, commentCounts = {}) {
    const tokenCards = tokens.map(t => {
        const priceStr = t.currentPrice < 0.0001
            ? t.currentPrice.toExponential(2)
            : t.currentPrice.toFixed(8);
        const mcapStr = t.marketCapSOL.toFixed(2);
        const progress = (t.progressPct || 0).toFixed ? (t.progressPct || 0).toFixed(0) : '0';
        const timeAgo = getTimeAgo(t.createdAt);
        const comments = commentCounts[t.mintAddress] || 0;

        // Badges
        let badges = '';
        if (t.graduated) badges += '<span class="tc-badge graduated">🎓 Graduated</span>';
        else if (t.isHot) badges += '<span class="tc-badge hot">🔥 HOT</span>';
        else if (t.isTrending) badges += '<span class="tc-badge trending">📈 Trending</span>';

        // KOTH crown
        let kothHtml = '';
        if (t.king) {
            kothHtml = `<div class="tc-koth">👑 <span class="tc-koth-wallet">${t.king.wallet}</span> <span class="tc-koth-amt">${t.king.amount.toFixed(2)} SOL</span></div>`;
        }

        return `<a href="/trade/${t.mintAddress}" class="token-card" id="card-${t.mintAddress}" data-score="${t.score || 0}" data-mcap="${t.marketCapSOL}" data-progress="${progress}" data-time="${new Date(t.createdAt).getTime()}">
          <div class="tc-header">
            ${t.imageUrl
                ? `<img src="${t.imageUrl}" class="tc-logo" onerror="this.style.display='none'">`
                : `<div class="tc-logo-ph">💰</div>`}
            <div class="tc-info">
              <div class="tc-name">${e(t.name)}</div>
              <div class="tc-sym">$${e(t.symbol)}${t.score ? ` <span class="tc-score">⚡${Math.round(t.score)}</span>` : ''}</div>
            </div>
            ${badges}
          </div>
          ${kothHtml}
          <div class="tc-stats">
            <div class="tc-stat"><span class="tc-stat-l">Price</span><span class="tc-stat-v green">${priceStr}</span></div>
            <div class="tc-stat"><span class="tc-stat-l">MCap</span><span class="tc-stat-v">${mcapStr} SOL</span></div>
            <div class="tc-stat"><span class="tc-stat-l">Volume</span><span class="tc-stat-v">${(t.volume24h || 0).toFixed(2)}</span></div>
            <div class="tc-stat"><span class="tc-stat-l">Holders</span><span class="tc-stat-v">${t.holderCount || 0}</span></div>
          </div>
          <div class="tc-progress">
            <div class="tc-prog-bar"><div class="tc-prog-fill" style="width:${progress}%"></div></div>
            <div class="tc-prog-label">${progress}% to graduation</div>
          </div>
          <div class="tc-footer">
            <span class="tc-creator">by ${t.creator ? t.creator.slice(0, 4) + '...' + t.creator.slice(-4) : '???'}</span>
            <span class="tc-meta">💬 ${comments} &bull; ${timeAgo}</span>
          </div>
        </a>`;
    }).join('');

    const totalMcap = tokens.reduce((s, t) => s + (t.marketCapSOL || 0), 0);
    const totalVolume = tokens.reduce((s, t) => s + (t.volume24h || 0), 0);
    const totalTrades = tokens.reduce((s, t) => s + (t.tradeCount || 0), 0);

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>LaunchPad Express — Discover & Trade Tokens on Solana</title>
  <meta name="description" content="Browse and trade the hottest tokens on Solana. Pump.fun-style bonding curve trading. ${tokens.length} tokens live.">
  <meta property="og:title" content="LaunchPad Express — Discover Tokens">
  <meta property="og:description" content="${tokens.length} tokens live. Total volume: ${totalVolume.toFixed(0)} SOL. Trade now on bonding curves.">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="LaunchPad Express — Discover Tokens">
  <meta name="twitter:description" content="${tokens.length} tokens live. ${totalTrades} trades. Trade on Solana bonding curves.">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg'><text y='32' font-size='32'>🚀</text></svg>">
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;background:#06060e;color:#f0f0f5;min-height:100vh;overflow-x:hidden}
    .bg-fx{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}
    .orb{position:absolute;border-radius:50%;filter:blur(120px);opacity:.1;animation:f 25s ease-in-out infinite}
    .o1{width:700px;height:700px;background:#7c3aed;top:-250px;left:-250px}
    .o2{width:500px;height:500px;background:#06b6d4;bottom:-200px;right:-200px;animation-delay:-10s}
    .o3{width:400px;height:400px;background:#ec4899;top:40%;left:60%;animation-delay:-15s;animation-duration:30s}
    @keyframes f{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(50px,-40px) scale(1.15)}}
    .container{position:relative;z-index:1;max-width:1300px;margin:0 auto;padding:1rem 1.5rem 3rem}
    .nav{display:flex;justify-content:space-between;align-items:center;padding:1rem 0;border-bottom:1px solid rgba(255,255,255,.06);margin-bottom:2rem}
    .nav-brand{color:#f0f0f5;text-decoration:none;font-weight:900;font-size:1.2rem;display:flex;align-items:center;gap:8px}
    .nav-links{display:flex;gap:10px;align-items:center}
    .nav-link{color:rgba(240,240,245,.5);text-decoration:none;font-size:.85rem;font-weight:600;padding:8px 16px;border:1px solid rgba(255,255,255,.08);border-radius:10px;transition:all .2s}.nav-link:hover{color:#f0f0f5;border-color:#7c3aed}
    .nav-link.primary{background:linear-gradient(135deg,#7c3aed,#ec4899);border:none;color:white}
    .hero-section{text-align:center;margin-bottom:2.5rem}
    .hero-section h1{font-size:clamp(2rem,5vw,3.2rem);font-weight:900;line-height:1.1;margin-bottom:.75rem;background:linear-gradient(135deg,#f0f0f5,#7c3aed,#06b6d4);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
    .hero-section p{color:rgba(240,240,245,.45);font-size:1.05rem;max-width:550px;margin:0 auto}
    .platform-stats{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:2rem}
    .ps-card{background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:14px;padding:16px;text-align:center}
    .ps-val{font-size:1.4rem;font-weight:800;background:linear-gradient(135deg,#7c3aed,#06b6d4);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text}
    .ps-lbl{font-size:.7rem;color:rgba(240,240,245,.35);text-transform:uppercase;letter-spacing:.04em;margin-top:2px;font-weight:600}
    .controls{display:flex;justify-content:space-between;align-items:center;margin-bottom:1.5rem;gap:12px;flex-wrap:wrap}
    .search-wrap{flex:1;min-width:250px;position:relative}
    .search-input{width:100%;padding:12px 16px 12px 42px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:12px;color:#f0f0f5;font-family:'Inter',sans-serif;font-size:.9rem;outline:none;transition:border-color .2s}
    .search-input:focus{border-color:#7c3aed}
    .search-input::placeholder{color:rgba(240,240,245,.25)}
    .search-icon{position:absolute;left:14px;top:50%;transform:translateY(-50%);font-size:1rem;color:rgba(240,240,245,.25)}
    .sort-btns{display:flex;gap:6px}
    .sort-btn{padding:8px 16px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:8px;color:rgba(240,240,245,.5);font-size:.8rem;font-weight:600;cursor:pointer;transition:all .2s;font-family:'Inter',sans-serif}.sort-btn:hover{border-color:#7c3aed;color:#f0f0f5}
    .sort-btn.active{background:linear-gradient(135deg,#7c3aed,#06b6d4);border-color:transparent;color:white}
    .token-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(290px,1fr));gap:14px}
    .token-card{display:block;background:rgba(15,15,35,.55);backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.06);border-radius:16px;padding:1.25rem;text-decoration:none;color:#f0f0f5;transition:all .25s;cursor:pointer;position:relative;overflow:hidden}
    .token-card:hover{border-color:rgba(124,58,237,.4);transform:translateY(-3px);box-shadow:0 8px 30px rgba(124,58,237,.12)}
    .tc-header{display:flex;align-items:center;gap:12px;margin-bottom:10px;position:relative}
    .tc-logo{width:44px;height:44px;border-radius:50%;object-fit:cover;border:2px solid rgba(255,255,255,.08);flex-shrink:0}
    .tc-logo-ph{width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;font-size:1.2rem;background:rgba(255,255,255,.03);flex-shrink:0}
    .tc-info{flex:1;min-width:0}
    .tc-name{font-weight:800;font-size:.95rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .tc-sym{font-size:.75rem;color:rgba(240,240,245,.4);font-weight:600}
    .tc-score{color:#7c3aed;font-size:.65rem;font-weight:700}
    .tc-badge{position:absolute;top:0;right:0;font-size:.6rem;padding:3px 8px;border-radius:6px;font-weight:700}
    .tc-badge.graduated{background:rgba(16,185,129,.12);color:#10b981;border:1px solid rgba(16,185,129,.2)}
    .tc-badge.hot{background:rgba(239,68,68,.12);color:#ef4444;border:1px solid rgba(239,68,68,.2);animation:pulse-hot 2s infinite}
    .tc-badge.trending{background:rgba(124,58,237,.12);color:#a78bfa;border:1px solid rgba(124,58,237,.2)}
    @keyframes pulse-hot{0%,100%{opacity:1}50%{opacity:.7}}
    .tc-koth{display:flex;align-items:center;gap:6px;padding:6px 10px;background:linear-gradient(135deg,rgba(255,215,0,.08),rgba(255,215,0,.02));border:1px solid rgba(255,215,0,.15);border-radius:8px;margin-bottom:10px;font-size:.7rem}
    .tc-koth-wallet{color:#ffd700;font-family:'JetBrains Mono',monospace;font-weight:600}
    .tc-koth-amt{color:rgba(255,215,0,.6);margin-left:auto}
    .tc-stats{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}
    .tc-stat{background:rgba(255,255,255,.02);border-radius:8px;padding:8px 10px}
    .tc-stat-l{display:block;font-size:.6rem;color:rgba(240,240,245,.3);text-transform:uppercase;letter-spacing:.04em;font-weight:600}
    .tc-stat-v{display:block;font-size:.8rem;font-weight:700;font-family:'JetBrains Mono',monospace;margin-top:2px;color:#f0f0f5}
    .tc-stat-v.green{color:#10b981}
    .tc-progress{margin-bottom:10px}
    .tc-prog-bar{width:100%;height:6px;background:rgba(255,255,255,.06);border-radius:3px;overflow:hidden}
    .tc-prog-fill{height:100%;background:linear-gradient(90deg,#7c3aed,#06b6d4,#10b981);border-radius:3px;transition:width .3s}
    .tc-prog-label{font-size:.65rem;color:rgba(240,240,245,.3);margin-top:4px;text-align:right}
    .tc-footer{display:flex;justify-content:space-between;align-items:center}
    .tc-creator{font-size:.7rem;color:rgba(240,240,245,.3);font-family:'JetBrains Mono',monospace}
    .tc-meta{font-size:.7rem;color:rgba(240,240,245,.25)}
    .empty-state{text-align:center;padding:4rem 2rem;color:rgba(240,240,245,.25)}
    .empty-state .emoji{font-size:3rem;margin-bottom:1rem}
    .empty-state h3{font-size:1.2rem;margin-bottom:.5rem;color:rgba(240,240,245,.5)}
    .empty-state p{max-width:400px;margin:0 auto .5rem}
    .empty-state a{color:#7c3aed;text-decoration:none;font-weight:600}
    .live-dot{width:8px;height:8px;background:#10b981;border-radius:50%;display:inline-block;margin-right:6px;animation:blink 2s infinite}
    @keyframes blink{0%,100%{opacity:1}50%{opacity:.3}}
    @media(max-width:768px){.platform-stats{grid-template-columns:repeat(3,1fr)}.controls{flex-direction:column}.sort-btns{width:100%;justify-content:stretch;overflow-x:auto}.sort-btn{flex:1;white-space:nowrap}}
    @media(max-width:480px){.platform-stats{grid-template-columns:1fr 1fr}.nav-links{gap:6px}.nav-link{padding:6px 12px;font-size:.75rem}}
  </style>
</head>
<body>
  <div class="bg-fx"><div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div></div>
  <div class="container">
    <nav class="nav">
      <a href="/discover" class="nav-brand">🚀 LaunchPad Express</a>
      <div class="nav-links">
        <span style="font-size:.75rem;color:rgba(240,240,245,.3)"><span class="live-dot"></span>${totalTrades} trades</span>
        <a href="/" class="nav-link primary">✨ Create Token</a>
      </div>
    </nav>
    <div class="hero-section">
      <h1>Discover 🔥 Tokens</h1>
      <p>Browse and trade the hottest tokens on Solana. Every token starts on a bonding curve — buy early, ride the wave.</p>
    </div>
    <div class="platform-stats">
      <div class="ps-card"><div class="ps-val">${tokens.length}</div><div class="ps-lbl">Tokens Live</div></div>
      <div class="ps-card"><div class="ps-val">${totalMcap.toFixed(1)}</div><div class="ps-lbl">Total MCap (SOL)</div></div>
      <div class="ps-card"><div class="ps-val">${totalVolume.toFixed(1)}</div><div class="ps-lbl">Volume (SOL)</div></div>
      <div class="ps-card"><div class="ps-val">${totalTrades}</div><div class="ps-lbl">Total Trades</div></div>
      <div class="ps-card"><div class="ps-val">${stats.totalFeesSOL.toFixed(2)}</div><div class="ps-lbl">Revenue (SOL)</div></div>
    </div>
    <div class="controls">
      <div class="search-wrap">
        <span class="search-icon">🔍</span>
        <input type="text" class="search-input" id="searchInput" placeholder="Search by name or symbol..." oninput="filterTokens()">
      </div>
      <div class="sort-btns">
        <button class="sort-btn active" onclick="sortBy('trending')" id="sort-trending">🔥 Trending</button>
        <button class="sort-btn" onclick="sortBy('new')" id="sort-new">🆕 Newest</button>
        <button class="sort-btn" onclick="sortBy('mcap')" id="sort-mcap">💰 MCap</button>
        <button class="sort-btn" onclick="sortBy('graduating')" id="sort-graduating">🎓 Graduating</button>
      </div>
    </div>
    ${tokens.length === 0
            ? `<div class="empty-state">
            <div class="emoji">🌟</div>
            <h3>No tokens yet!</h3>
            <p>Be the first to launch a token and start trading on the bonding curve.</p>
            <a href="/">Create Your Token →</a>
          </div>`
            : `<div class="token-grid" id="tokenGrid">${tokenCards}</div>`}
  </div>
  <script>
    const allCards = document.querySelectorAll('.token-card');
    function filterTokens() {
      const q = document.getElementById('searchInput').value.toLowerCase();
      allCards.forEach(card => {
        const text = card.textContent.toLowerCase();
        card.style.display = text.includes(q) ? '' : 'none';
      });
    }
    function sortBy(type) {
      document.querySelectorAll('.sort-btn').forEach(b => b.classList.remove('active'));
      document.getElementById('sort-' + type).classList.add('active');
      const grid = document.getElementById('tokenGrid');
      if (!grid) return;
      const cards = [...grid.children];
      cards.sort((a, b) => {
        switch(type) {
          case 'trending': return (parseFloat(b.dataset.score)||0) - (parseFloat(a.dataset.score)||0);
          case 'new': return (parseFloat(b.dataset.time)||0) - (parseFloat(a.dataset.time)||0);
          case 'mcap': return (parseFloat(b.dataset.mcap)||0) - (parseFloat(a.dataset.mcap)||0);
          case 'graduating': return (parseFloat(b.dataset.progress)||0) - (parseFloat(a.dataset.progress)||0);
          default: return 0;
        }
      });
      cards.forEach(c => grid.appendChild(c));
    }
    // Auto-refresh every 30 seconds
    setTimeout(() => location.reload(), 30000);
  </script>
</body>
</html>`;
}

function getTimeAgo(dateStr) {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return mins + 'm ago';
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return hrs + 'h ago';
    const days = Math.floor(hrs / 24);
    return days + 'd ago';
}
