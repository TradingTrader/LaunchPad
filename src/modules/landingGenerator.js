// ============================================================
// LaunchPad Express — Professional Landing Page Generator
// ============================================================

/**
 * Generate a self-contained HTML landing page for a token
 * @param {Object} tokenData - Token information
 * @returns {string} - Complete HTML string
 */
export function generateLandingPage(tokenData) {
    const {
        name = 'My Token',
        symbol = 'TOKEN',
        description = '',
        supply = '1,000,000,000',
        decimals = 9,
        mintAddress = '',
        imageDataUrl = '',
        website = '',
        twitter = '',
        telegram = '',
        discord = '',
        revokeMint = true,
        revokeFreeze = true,
        network = 'devnet',
    } = tokenData;

    const explorerUrl = network === 'mainnet-beta'
        ? `https://solscan.io/token/${mintAddress}`
        : `https://solscan.io/token/${mintAddress}?cluster=devnet`;

    const formattedSupply = Number(supply).toLocaleString();

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${name} ($${symbol}) — Official Token Page</title>
  <meta name="description" content="${description || `${name} ($${symbol}) - A Solana SPL token. View tokenomics, security info, and community links.`}">
  <meta property="og:title" content="${name} ($${symbol})">
  <meta property="og:description" content="${description || `${name} - A verified Solana token`}">
  <meta property="og:type" content="website">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{
      --bg:#06060e;--bg2:rgba(255,255,255,0.03);--border:rgba(255,255,255,0.08);
      --text:#f0f0f5;--text2:rgba(240,240,245,0.6);--text3:rgba(240,240,245,0.35);
      --purple:#7c3aed;--cyan:#06b6d4;--green:#10b981;--pink:#ec4899;
      --grad:linear-gradient(135deg,#7c3aed,#06b6d4);
      --font:'Inter',-apple-system,sans-serif;--mono:'JetBrains Mono',monospace;
    }
    html{scroll-behavior:smooth;-webkit-font-smoothing:antialiased}
    body{font-family:var(--font);background:var(--bg);color:var(--text);min-height:100vh;overflow-x:hidden;line-height:1.6}
    .bg-fx{position:fixed;inset:0;z-index:0;overflow:hidden;pointer-events:none}
    .orb{position:absolute;border-radius:50%;filter:blur(100px);opacity:.12;animation:f 20s ease-in-out infinite}
    .o1{width:500px;height:500px;background:var(--purple);top:-150px;left:-150px}
    .o2{width:400px;height:400px;background:var(--cyan);top:50%;right:-200px;animation-delay:-7s}
    @keyframes f{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(40px,-30px) scale(1.1)}}
    .container{position:relative;z-index:1;max-width:720px;margin:0 auto;padding:2rem 1.5rem}
    .hero{text-align:center;padding:5rem 0 3rem}
    .token-logo{width:96px;height:96px;border-radius:50%;object-fit:cover;border:3px solid var(--border);margin-bottom:1.5rem;background:var(--bg2)}
    .token-logo-placeholder{width:96px;height:96px;border-radius:50%;border:3px solid var(--border);margin:0 auto 1.5rem;display:flex;align-items:center;justify-content:center;font-size:2.5rem;background:var(--bg2)}
    h1{font-size:2.5rem;font-weight:900;line-height:1.1;margin-bottom:.5rem}
    .symbol-badge{display:inline-block;padding:4px 14px;background:var(--grad);border-radius:8px;font-size:.9rem;font-weight:700;margin-bottom:1rem}
    .desc{font-size:1.05rem;color:var(--text2);max-width:500px;margin:0 auto 2rem}
    .links{display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-bottom:3rem}
    .link-btn{padding:10px 20px;background:var(--bg2);border:1px solid var(--border);border-radius:10px;color:var(--text2);text-decoration:none;font-size:.9rem;font-weight:600;transition:all .3s ease}
    .link-btn:hover{border-color:var(--purple);color:var(--text);background:rgba(124,58,237,.08)}
    .card{background:rgba(15,15,35,.7);backdrop-filter:blur(20px);border:1px solid var(--border);border-radius:20px;padding:2rem;margin-bottom:1.5rem}
    .card-title{font-size:1.2rem;font-weight:800;margin-bottom:1.25rem;display:flex;align-items:center;gap:8px}
    .grid{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
    .info-item{padding:12px 16px;background:var(--bg2);border-radius:10px;border:1px solid var(--border)}
    .info-label{font-size:.7rem;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;font-weight:600;margin-bottom:4px}
    .info-value{font-size:.95rem;font-weight:700;word-break:break-all}
    .info-value.mono{font-family:var(--mono);font-size:.8rem;color:var(--cyan)}
    .security-item{display:flex;align-items:center;gap:10px;padding:12px 16px;background:var(--bg2);border-radius:10px;border:1px solid var(--border)}
    .check{width:24px;height:24px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:.8rem;flex-shrink:0}
    .check.yes{background:rgba(16,185,129,.15);color:var(--green);border:1px solid rgba(16,185,129,.3)}
    .check.no{background:rgba(236,72,153,.1);color:var(--pink);border:1px solid rgba(236,72,153,.3)}
    .security-text h4{font-size:.9rem;font-weight:700;margin-bottom:2px}
    .security-text p{font-size:.8rem;color:var(--text3)}
    .badge{display:flex;align-items:center;justify-content:center;gap:10px;padding:1rem;background:rgba(16,185,129,.06);border:1px solid rgba(16,185,129,.15);border-radius:12px;color:var(--green);font-size:.85rem;font-weight:600;margin-top:1rem}
    footer{text-align:center;padding:2rem 0;color:var(--text3);font-size:.8rem;border-top:1px solid var(--border);margin-top:2rem}
    footer a{color:var(--purple);text-decoration:none}
    @media(max-width:600px){.grid{grid-template-columns:1fr}h1{font-size:1.8rem}.hero{padding:3rem 0 2rem}}
  </style>
</head>
<body>
  <div class="bg-fx"><div class="orb o1"></div><div class="orb o2"></div></div>
  <div class="container">
    <div class="hero">
      ${imageDataUrl ? `<img src="${imageDataUrl}" alt="${name}" class="token-logo">` : `<div class="token-logo-placeholder">🪙</div>`}
      <h1>${name}</h1>
      <div class="symbol-badge">$${symbol}</div>
      ${description ? `<p class="desc">${description}</p>` : ''}
      <div class="links">
        <a href="${explorerUrl}" target="_blank" class="link-btn">🔍 Solscan</a>
        ${website ? `<a href="${website}" target="_blank" class="link-btn">🌐 Website</a>` : ''}
        ${twitter ? `<a href="https://twitter.com/${twitter.replace('@', '')}" target="_blank" class="link-btn">🐦 Twitter</a>` : ''}
        ${telegram ? `<a href="https://${telegram.startsWith('t.me') ? telegram : 't.me/' + telegram}" target="_blank" class="link-btn">✈️ Telegram</a>` : ''}
        ${discord ? `<a href="https://${discord.startsWith('discord') ? discord : 'discord.gg/' + discord}" target="_blank" class="link-btn">💬 Discord</a>` : ''}
      </div>
    </div>
    <div class="card">
      <div class="card-title">📊 Tokenomics</div>
      <div class="grid">
        <div class="info-item">
          <div class="info-label">Total Supply</div>
          <div class="info-value">${formattedSupply}</div>
        </div>
        <div class="info-item">
          <div class="info-label">Decimals</div>
          <div class="info-value">${decimals}</div>
        </div>
        <div class="info-item" style="grid-column:1/-1">
          <div class="info-label">Token Address</div>
          <div class="info-value mono">${mintAddress}</div>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-title">🛡️ Security</div>
      <div style="display:flex;flex-direction:column;gap:.75rem">
        <div class="security-item">
          <div class="check ${revokeMint ? 'yes' : 'no'}">${revokeMint ? '✓' : '✗'}</div>
          <div class="security-text">
            <h4>Mint Authority</h4>
            <p>${revokeMint ? 'Revoked — Fixed supply forever' : 'Active — Supply can be increased'}</p>
          </div>
        </div>
        <div class="security-item">
          <div class="check ${revokeFreeze ? 'yes' : 'no'}">${revokeFreeze ? '✓' : '✗'}</div>
          <div class="security-text">
            <h4>Freeze Authority</h4>
            <p>${revokeFreeze ? 'Revoked — Accounts cannot be frozen' : 'Active — Accounts can be frozen'}</p>
          </div>
        </div>
      </div>
      <div class="badge">🏆 Verified by LaunchPad Express</div>
    </div>
    <footer>
      <p>Built with <a href="#">LaunchPad Express</a> — The #1 Token Launchpad on Solana 🚀</p>
    </footer>
  </div>
</body>
</html>`;
}

/**
 * Download the landing page as an HTML file
 */
export function downloadLandingPage(tokenData) {
    const html = generateLandingPage(tokenData);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tokenData.symbol || 'token'}-landing-page.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}
