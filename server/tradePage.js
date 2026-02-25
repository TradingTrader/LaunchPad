// ============================================================
// Trade Page Generator v6.0 — Pro Trading Terminal
// TradingView + Indicators + Depth Chart + WebSocket + Wallet
// ============================================================

import { getTradePageCSS } from './tradePageStyles.js';
import { getTradePageScript } from './tradePageScript.js';

function e(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function generateTradePage(state) {
  const priceUSD = (state.currentPrice * 150).toFixed(8);
  const mcapUSD = (state.marketCapSOL * 150).toFixed(0);
  const progress = state.progressPct.toFixed(1);
  const trades = state.trades || [];
  const holders = state.holders || {};
  const sortedHolders = Object.entries(holders).sort((a, b) => b[1] - a[1]).slice(0, 10);
  const totalHeld = Object.values(holders).reduce((s, v) => s + v, 0) || 1;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0">
  <title>Trade $${e(state.symbol)} \u2014 LaunchPad Express</title>
  <meta name="description" content="${e(state.name)} \u2014 Trade on the bonding curve. Market Cap: ${mcapUSD} USD">
  <meta property="og:title" content="$${e(state.symbol)} on LaunchPad Express">
  <meta property="og:description" content="Price: ${priceUSD} | MCap: ${mcapUSD} USD | Trade now!">
  <meta property="og:type" content="website">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="$${e(state.symbol)} — ${e(state.name)}">
  <meta name="twitter:description" content="Price: ${priceUSD} | MCap: $${Number(mcapUSD).toLocaleString()} | ${state.tradeCount} trades | Trade on LaunchPad Express">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <script src="https://unpkg.com/lightweight-charts@4.1.3/dist/lightweight-charts.standalone.production.js"><\/script>
  <style>${getTradePageCSS()}</style>
</head>
<body>
  <div class="bg-fx"><div class="orb o1"></div><div class="orb o2"></div><div class="orb o3"></div></div>
  <div class="container">
    <nav class="nav">
      <a href="/discover" class="nav-brand">\u{1F680} LaunchPad Express</a>
      <div class="nav-links">
        <a href="/discover" class="nav-link">\u{1F525} Discover</a>
        <a href="/token/${state.mintAddress}" class="nav-link">\u{1F4C4} Info</a>
        <a href="https://solscan.io/token/${state.mintAddress}" target="_blank" class="nav-link">\u{1F50D} Solscan</a>
        <button class="nav-link share-x" onclick="shareOnX()" title="Share on X">\u{1D54F} Share</button>
        <a href="/" class="nav-link primary">\u2728 Create</a>
      </div>
    </nav>

    <!-- Demo Trading Banner -->
    <div class="demo-banner">
      <div class="demo-icon">\u{1F6A7}</div>
      <div class="demo-text">
        <strong>Simulated Trading Mode</strong> \u2014 On-chain bonding curve trading coming soon!
        Charts and trades are demo data. <a href="/" class="demo-cta">Create a REAL token now \u2192</a>
      </div>
    </div>

    <!-- Token Header -->
    <div class="tk-header">
      ${state.imageUrl ? `<img src="${state.imageUrl}" class="tk-logo" onerror="this.style.display='none'">` : `<div class="tk-logo-ph">\u{1FA99}</div>`}
      <div class="tk-info">
        <div class="tk-name">${e(state.name)} <span class="tk-badge ${state.graduated ? 'grad' : 'live'}">${state.graduated ? '\u{1F393} Graduated' : '\u{1F7E2} LIVE'}</span></div>
        <div class="tk-sym">$${e(state.symbol)} \u00b7 ${state.mintAddress.slice(0, 6)}...${state.mintAddress.slice(-4)}</div>
      </div>
      <div class="tk-price-live">
        <div id="livePrice">${state.currentPrice < 0.0001 ? state.currentPrice.toExponential(4) : state.currentPrice.toFixed(8)}</div>
        <div class="tk-price-usd">~$${priceUSD} USD</div>
      </div>
    </div>

    <!-- Stats Bar -->
    <div class="stats-bar">
      <div class="stat-card"><div class="stat-label">Market Cap</div><div class="stat-value green" id="liveMcap">${state.marketCapSOL.toFixed(2)} SOL</div></div>
      <div class="stat-card"><div class="stat-label">MCap USD</div><div class="stat-value">$${Number(mcapUSD).toLocaleString()}</div></div>
      <div class="stat-card"><div class="stat-label">Volume 24h</div><div class="stat-value purple" id="liveVol">${state.volume24h.toFixed(2)} SOL</div></div>
      <div class="stat-card"><div class="stat-label">Trades</div><div class="stat-value" id="liveTrades">${state.tradeCount}</div></div>
      <div class="stat-card"><div class="stat-label">Holders</div><div class="stat-value cyan" id="liveHolders">${state.holderCount}</div></div>
      <div class="stat-card"><div class="stat-label">24h Change</div><div class="stat-value green" id="liveChange">+0.0%</div></div>
    </div>

    <!-- KOTH Crown Banner -->
    <div class="koth-banner" id="kothBanner" style="display:none">
      <div class="koth-crown">\u{1F451}</div>
      <div class="koth-info">
        <div class="koth-title">King of the Hill</div>
        <div class="koth-details"><span id="kothWallet">...</span> \u2014 <span id="kothAmount">0</span> SOL <span class="koth-timer" id="kothTimer">0:00</span></div>
      </div>
    </div>

    <!-- Main Grid: Chart + Trade Panel -->
    <div class="main-grid">

      <!-- Chart Panel -->
      <div class="chart-panel">
        <div class="chart-controls">
          <div class="chart-tabs">
            <button class="chart-tab active" onclick="setChartInterval(60000)" id="int-1m">1m</button>
            <button class="chart-tab" onclick="setChartInterval(300000)" id="int-5m">5m</button>
            <button class="chart-tab" onclick="setChartInterval(900000)" id="int-15m">15m</button>
            <button class="chart-tab" onclick="setChartInterval(3600000)" id="int-1h">1h</button>
          </div>
          <div class="chart-tools">
            <button class="chart-tool-btn active" data-ct="candle" onclick="setChartType('candle')">\u{1F4CA} Candle</button>
            <button class="chart-tool-btn" data-ct="area" onclick="setChartType('area')">\u{1F4C8} Area</button>
            <button class="chart-tool-btn fullscreen-btn" id="fsBtn" onclick="toggleFullscreen()" title="Fullscreen">\u26F6</button>
          </div>
        </div>

        <!-- Indicator Chips -->
        <div class="indicator-bar">
          <div class="ind-chip" id="ind-ma7" onclick="toggleIndicator('ma7')"><span class="ind-dot" style="background:#f59e0b"></span>MA 7</div>
          <div class="ind-chip" id="ind-ma25" onclick="toggleIndicator('ma25')"><span class="ind-dot" style="background:#3b82f6"></span>MA 25</div>
          <div class="ind-chip" id="ind-ma99" onclick="toggleIndicator('ma99')"><span class="ind-dot" style="background:#ec4899"></span>MA 99</div>
          <div class="ind-chip" id="ind-ema12" onclick="toggleIndicator('ema12')"><span class="ind-dot" style="background:#06b6d4"></span>EMA 12</div>
          <div class="ind-chip" id="ind-ema26" onclick="toggleIndicator('ema26')"><span class="ind-dot" style="background:#8b5cf6"></span>EMA 26</div>
          <div class="ind-chip" id="ind-bb" onclick="toggleIndicator('bb')"><span class="ind-dot" style="background:#fbbf24"></span>BB</div>
          <div class="ind-chip" id="ind-rsi" onclick="toggleIndicator('rsi')"><span class="ind-dot" style="background:#a78bfa"></span>RSI</div>
          <div class="ind-chip active" id="ind-vol" onclick="toggleIndicator('vol')"><span class="ind-dot" style="background:#6366f1"></span>VOL</div>
        </div>

        <!-- Crosshair OHLC Info -->
        <div class="chart-crosshair-info" id="crosshairInfo"></div>

        <!-- Main Chart -->
        <div id="tvChart"></div>

        <!-- RSI Sub-chart -->
        <div id="rsiChart"></div>
      </div>

      <!-- Trade Panel -->
      <div class="trade-panel">
        <div class="wallet-bar">
          <button class="wallet-btn" id="walletBtn" onclick="connectWallet()">\u{1F47B} Connect Phantom</button>
          <div>
            <div class="wallet-addr" id="walletAddr"></div>
            <div class="wallet-bal" id="walletBal"></div>
          </div>
        </div>

        <!-- Slippage -->
        <div class="slippage-bar">
          <span class="slip-label">\u2699 Slippage</span>
          <div class="slip-btns">
            <button class="slip-btn" data-slip="0.5" onclick="setSlippage(0.5)">0.5%</button>
            <button class="slip-btn active" data-slip="1" onclick="setSlippage(1)">1%</button>
            <button class="slip-btn" data-slip="5" onclick="setSlippage(5)">5%</button>
            <button class="slip-btn" data-slip="10" onclick="setSlippage(10)">10%</button>
          </div>
          <input type="number" class="slip-custom" id="slipCustom" placeholder="Custom" oninput="setCustomSlippage()">
        </div>

        <div class="trade-tabs">
          <div class="trade-tab buy active" id="buyTab" onclick="switchTab('buy')">BUY</div>
          <div class="trade-tab sell" id="sellTab" onclick="switchTab('sell')">SELL</div>
        </div>

        <!-- Buy Form -->
        <div class="trade-form" id="buyForm">
          <div class="quick-amounts">
            <button class="quick-btn" onclick="setAmt('buy',0.1)">0.1</button>
            <button class="quick-btn" onclick="setAmt('buy',0.5)">0.5</button>
            <button class="quick-btn" onclick="setAmt('buy',1)">1</button>
            <button class="quick-btn" onclick="setAmt('buy',5)">5</button>
            <button class="quick-btn" onclick="setAmt('buy',10)">10</button>
          </div>
          <div class="input-group">
            <input type="number" id="buyAmtInput" placeholder="0.00" step="0.01" min="0.001" oninput="updatePreview('buy')">
            <span class="suffix">SOL</span>
          </div>
          <div class="trade-preview" id="buyPreview">
            <div class="preview-row"><span class="preview-label">You receive</span><span class="preview-value" id="buyTokensOut">\u2014</span></div>
            <div class="preview-row"><span class="preview-label">Price impact</span><span class="preview-value" id="buyImpact">\u2014</span></div>
            <div class="preview-row"><span class="preview-label">Fee (1%)</span><span class="preview-value" id="buyFee">\u2014</span></div>
          </div>
          <button class="trade-btn buy-btn" id="buyBtn" onclick="executeTrade('buy')" ${state.graduated ? 'disabled' : ''}>${state.graduated ? 'GRADUATED' : '\u{1F680} BUY $' + e(state.symbol)}</button>
        </div>

        <!-- Sell Form -->
        <div class="trade-form hidden" id="sellForm">
          <div class="quick-amounts">
            <button class="quick-btn" onclick="setAmt('sell',25)">25%</button>
            <button class="quick-btn" onclick="setAmt('sell',50)">50%</button>
            <button class="quick-btn" onclick="setAmt('sell',75)">75%</button>
            <button class="quick-btn" onclick="setAmt('sell',100)">100%</button>
            <button class="quick-btn" onclick="setAmt('sell','custom')">Custom</button>
          </div>
          <div class="input-group">
            <input type="number" id="sellAmtInput" placeholder="0" step="1" min="1" oninput="updatePreview('sell')">
            <span class="suffix">TOKENS</span>
          </div>
          <div class="trade-preview" id="sellPreview">
            <div class="preview-row"><span class="preview-label">You receive</span><span class="preview-value" id="sellSolOut">\u2014</span></div>
            <div class="preview-row"><span class="preview-label">Price impact</span><span class="preview-value" id="sellImpact">\u2014</span></div>
            <div class="preview-row"><span class="preview-label">Fee (1%)</span><span class="preview-value" id="sellFee">\u2014</span></div>
          </div>
          <button class="trade-btn sell-btn" id="sellBtn" onclick="executeTrade('sell')" ${state.graduated ? 'disabled' : ''}>${state.graduated ? 'GRADUATED' : '\u{1F4B0} SELL $' + e(state.symbol)}</button>
        </div>
      </div>
    </div>

    <!-- Graduation Progress -->
    <div class="grad-bar">
      <div class="grad-header">
        <span class="grad-title">\u{1F393} Graduation Progress \u2014 Bonding Curve \u2192 DEX</span>
        <span class="grad-pct" id="liveProgress">${progress}%</span>
      </div>
      <div class="grad-track"><div class="grad-fill" id="gradFill" style="width:${progress}%"></div></div>
      <div class="grad-labels"><span class="grad-label">0 SOL</span><span class="grad-label">${state.graduationTarget} SOL Target</span></div>
    </div>

    <!-- Depth Chart -->
    <div class="depth-panel">
      <div class="depth-header">
        <span>\u{1F4CA} Bonding Curve Depth</span>
        <span style="font-size:.65rem;color:rgba(240,240,245,.25);font-weight:400">Simulated AMM Liquidity</span>
      </div>
      <canvas id="depthCanvas"></canvas>
    </div>

    <!-- Bottom: Trades + Holders -->
    <div class="bottom-panels">
      <!-- Recent Trades -->
      <div class="feed-panel">
        <div class="feed-header"><div class="feed-live-dot"></div>Recent Trades <span style="color:rgba(240,240,245,.2);font-weight:400;font-size:.7rem;margin-left:auto" id="wsStatus">Connecting...</span></div>
        <div style="max-height:300px;overflow-y:auto">
          <table class="feed-table">
            <thead><tr><th>Type</th><th>SOL</th><th>Tokens</th><th>Price</th><th>Trader</th><th>Time</th></tr></thead>
            <tbody id="feedBody">
              ${trades.map(t => `<tr class="${t.type}"><td>${t.type === 'buy' ? '\u{1F7E2} Buy' : '\u{1F534} Sell'}</td><td>${t.solAmount.toFixed(4)}</td><td>${Number(t.tokenAmount).toLocaleString()}</td><td>${t.price < 0.0001 ? t.price.toExponential(2) : t.price.toFixed(8)}</td><td>${t.trader.slice(0, 4)}...${t.trader.slice(-4)}</td><td>${new Date(t.timestamp).toLocaleTimeString()}</td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Top Holders -->
      <div class="holders-panel">
        <div class="feed-header">\u{1F451} Top Holders</div>
        <div style="max-height:300px;overflow-y:auto" id="holdersBody">
          ${sortedHolders.length === 0 ? '<div style="padding:2rem;text-align:center;color:rgba(240,240,245,.2);font-size:.8rem">No holders yet</div>' : sortedHolders.map(([addr, bal], i) => {
    const pct = ((bal / totalHeld) * 100).toFixed(1);
    const isDev = addr === state.creator;
    return `<div class="holder-row${isDev ? ' dev' : ''}">
              <span class="holder-rank">${i === 0 ? '\u{1F451}' : i === 1 ? '\u{1F948}' : i === 2 ? '\u{1F949}' : (i + 1)}</span>
              <span class="holder-addr">${addr.slice(0, 6)}...${addr.slice(-4)}</span>
              <div class="holder-bar-wrap"><div class="holder-bar-fill" style="width:${pct}%"></div></div>
              <span class="holder-pct">${pct}%</span>
            </div>`;
  }).join('')}
        </div>
      </div>
    </div>

    <!-- Chat Panel -->
    <div class="chat-panel">
      <div class="chat-tabs">
        <button class="chat-tab-btn active" data-tab="chat" onclick="switchChatTab('chat')">\u{1F4AC} Chat <span id="chatCount" style="color:rgba(240,240,245,.25);font-weight:400;font-size:.65rem;margin-left:4px">0</span></button>
        <button class="chat-tab-btn" data-tab="reactions" onclick="switchChatTab('reactions')">\u{1F525} Reactions</button>
      </div>
      <div class="chat-content active" id="chatTab-chat">
        <div class="chat-messages" id="chatMessages">
          <div class="chat-empty">No comments yet. Be the first! \u{1F4AC}</div>
        </div>
        <div class="chat-react-bar">
          <button class="chat-react-pick" title="Rocket" onclick="quickReact('\\u{1F680}')">\u{1F680}</button>
          <button class="chat-react-pick" title="Fire" onclick="quickReact('\\u{1F525}')">\u{1F525}</button>
          <button class="chat-react-pick" title="Diamond" onclick="quickReact('\\u{1F48E}')">\u{1F48E}</button>
          <button class="chat-react-pick" title="Chart Up" onclick="quickReact('\\u{1F4C8}')">\u{1F4C8}</button>
          <button class="chat-react-pick" title="Chart Down" onclick="quickReact('\\u{1F4C9}')">\u{1F4C9}</button>
          <button class="chat-react-pick" title="Skull" onclick="quickReact('\\u{1F480}')">\u{1F480}</button>
          <button class="chat-react-pick" title="Laugh" onclick="quickReact('\\u{1F602}')">\u{1F602}</button>
        </div>
        <div class="chat-input-bar">
          <textarea class="chat-input" id="chatInput" placeholder="Type a message..." rows="1" onkeydown="handleChatKey(event)"></textarea>
          <button class="chat-send-btn" id="chatSendBtn" onclick="postComment()">\u{1F4E8} Send</button>
        </div>
      </div>
      <div class="chat-content" id="chatTab-reactions">
        <div class="chat-messages" style="padding:2rem;text-align:center;color:rgba(240,240,245,.2);font-size:.8rem">\u{1F525} Top reactions coming soon...</div>
      </div>
    </div>
  </div>

  <div class="toast-container" id="toasts"></div>
  <script>${getTradePageScript(state.mintAddress, e(state.symbol), state.graduated)}<\/script>
</body>
</html>`;
}
