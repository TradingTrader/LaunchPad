// ============================================================
// LaunchPad Express — Social Media Kit Generator (Canvas API)
// ============================================================

/**
 * Generate a Twitter/X banner image (1500x500)
 */
export function generateBanner(tokenData) {
    const canvas = document.createElement('canvas');
    canvas.width = 1500;
    canvas.height = 500;
    const ctx = canvas.getContext('2d');

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 1500, 500);
    bgGrad.addColorStop(0, '#06060e');
    bgGrad.addColorStop(0.5, '#0c0c1a');
    bgGrad.addColorStop(1, '#06060e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1500, 500);

    // Decorative gradient orbs
    drawOrb(ctx, 200, 100, 250, 'rgba(124, 58, 237, 0.15)');
    drawOrb(ctx, 1300, 400, 200, 'rgba(6, 182, 212, 0.12)');
    drawOrb(ctx, 750, 250, 300, 'rgba(124, 58, 237, 0.06)');

    // Grid pattern
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.02)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 1500; x += 60) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 500); ctx.stroke();
    }
    for (let y = 0; y <= 500; y += 60) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(1500, y); ctx.stroke();
    }

    // Token name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(tokenData.name || 'My Token', 750, 210);

    // Symbol with gradient underline
    const symbolGrad = ctx.createLinearGradient(550, 0, 950, 0);
    symbolGrad.addColorStop(0, '#7c3aed');
    symbolGrad.addColorStop(1, '#06b6d4');
    ctx.fillStyle = symbolGrad;
    ctx.font = 'bold 42px Inter, Arial, sans-serif';
    ctx.fillText(`$${tokenData.symbol || 'TOKEN'}`, 750, 275);

    // Gradient line
    ctx.strokeStyle = symbolGrad;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(550, 300);
    ctx.lineTo(950, 300);
    ctx.stroke();

    // Description
    if (tokenData.description) {
        ctx.fillStyle = 'rgba(240, 240, 245, 0.5)';
        ctx.font = '24px Inter, Arial, sans-serif';
        const desc = tokenData.description.length > 80
            ? tokenData.description.substring(0, 77) + '...'
            : tokenData.description;
        ctx.fillText(desc, 750, 350);
    }

    // Bottom branding
    ctx.fillStyle = 'rgba(240, 240, 245, 0.25)';
    ctx.font = '18px Inter, Arial, sans-serif';
    ctx.fillText('Built with LaunchPad Express 🚀', 750, 460);

    return canvas;
}

/**
 * Generate a profile picture (400x400)
 */
export function generateProfilePic(tokenData) {
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');

    // Background
    const bgGrad = ctx.createRadialGradient(200, 200, 0, 200, 200, 280);
    bgGrad.addColorStop(0, '#12122a');
    bgGrad.addColorStop(1, '#06060e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 400, 400);

    // Decorative ring
    const ringGrad = ctx.createLinearGradient(50, 50, 350, 350);
    ringGrad.addColorStop(0, '#7c3aed');
    ringGrad.addColorStop(0.5, '#06b6d4');
    ringGrad.addColorStop(1, '#10b981');
    ctx.strokeStyle = ringGrad;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(200, 180, 100, 0, Math.PI * 2);
    ctx.stroke();

    // Inner glow
    drawOrb(ctx, 200, 180, 80, 'rgba(124, 58, 237, 0.15)');

    // Symbol text in center
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 60px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`$${(tokenData.symbol || 'TKN').substring(0, 5)}`, 200, 180);

    // Name below
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.fillStyle = 'rgba(240, 240, 245, 0.8)';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(truncateText(tokenData.name || 'My Token', 15), 200, 330);

    // Branding
    ctx.fillStyle = 'rgba(240, 240, 245, 0.2)';
    ctx.font = '14px Inter, Arial, sans-serif';
    ctx.fillText('LaunchPad Express 🚀', 200, 375);

    return canvas;
}

/**
 * Generate a square social post image (1080x1080)
 */
export function generatePostImage(tokenData) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    // Background
    const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1080);
    bgGrad.addColorStop(0, '#06060e');
    bgGrad.addColorStop(0.5, '#0e0e22');
    bgGrad.addColorStop(1, '#06060e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1080, 1080);

    // Decorative orbs
    drawOrb(ctx, 150, 200, 200, 'rgba(124, 58, 237, 0.12)');
    drawOrb(ctx, 900, 800, 180, 'rgba(6, 182, 212, 0.1)');
    drawOrb(ctx, 540, 540, 300, 'rgba(124, 58, 237, 0.04)');

    // "NEW TOKEN LAUNCH" badge
    const badgeGrad = ctx.createLinearGradient(290, 140, 790, 140);
    badgeGrad.addColorStop(0, '#7c3aed');
    badgeGrad.addColorStop(1, '#06b6d4');
    roundRect(ctx, 330, 120, 420, 50, 25);
    ctx.fillStyle = badgeGrad;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚀 NEW TOKEN LAUNCH', 540, 152);

    // Token name
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 72px Inter, Arial, sans-serif';
    ctx.fillText(truncateText(tokenData.name || 'My Token', 18), 540, 300);

    // Symbol
    const symGrad = ctx.createLinearGradient(340, 0, 740, 0);
    symGrad.addColorStop(0, '#7c3aed');
    symGrad.addColorStop(1, '#06b6d4');
    ctx.fillStyle = symGrad;
    ctx.font = 'bold 48px Inter, Arial, sans-serif';
    ctx.fillText(`$${tokenData.symbol || 'TOKEN'}`, 540, 370);

    // Divider
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(200, 420); ctx.lineTo(880, 420); ctx.stroke();

    // Stats grid
    const stats = [
        { label: 'SUPPLY', value: Number(tokenData.supply || 0).toLocaleString() },
        { label: 'DECIMALS', value: String(tokenData.decimals || 9) },
        { label: 'MINT AUTH', value: tokenData.revokeMint ? '🔒 REVOKED' : '⚠️ ACTIVE' },
        { label: 'FREEZE AUTH', value: tokenData.revokeFreeze ? '🔒 REVOKED' : '⚠️ ACTIVE' },
    ];

    ctx.textAlign = 'center';
    stats.forEach((stat, i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const x = col === 0 ? 350 : 730;
        const y = 500 + row * 130;

        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        roundRect(ctx, x - 160, y - 30, 320, 100, 12);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.stroke();

        ctx.fillStyle = 'rgba(240,240,245,0.35)';
        ctx.font = '16px Inter, Arial, sans-serif';
        ctx.fillText(stat.label, x, y);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px Inter, Arial, sans-serif';
        ctx.fillText(truncateText(stat.value, 18), x, y + 40);
    });

    // Description
    if (tokenData.description) {
        ctx.fillStyle = 'rgba(240, 240, 245, 0.45)';
        ctx.font = '22px Inter, Arial, sans-serif';
        const desc = tokenData.description.length > 70
            ? tokenData.description.substring(0, 67) + '...'
            : tokenData.description;
        ctx.fillText(desc, 540, 830);
    }

    // Trust badge
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    roundRect(ctx, 270, 880, 540, 50, 25);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.stroke();
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 20px Inter, Arial, sans-serif';
    ctx.fillText('🏆 Verified by LaunchPad Express', 540, 912);

    // Mint address at bottom
    ctx.fillStyle = 'rgba(240, 240, 245, 0.2)';
    ctx.font = '16px JetBrains Mono, monospace';
    const addr = tokenData.mintAddress || '';
    ctx.fillText(addr.length > 44 ? addr.substring(0, 20) + '...' + addr.substring(addr.length - 20) : addr, 540, 1000);

    // Bottom branding
    ctx.fillStyle = 'rgba(240, 240, 245, 0.15)';
    ctx.font = '16px Inter, Arial, sans-serif';
    ctx.fillText('launchpadexpress.io', 540, 1050);

    return canvas;
}

/**
 * Download all social kit images as individual PNGs
 */
export function downloadSocialKit(tokenData) {
    const banner = generateBanner(tokenData);
    const profile = generateProfilePic(tokenData);
    const post = generatePostImage(tokenData);

    downloadCanvas(banner, `${tokenData.symbol || 'token'}-banner-1500x500.png`);
    setTimeout(() => downloadCanvas(profile, `${tokenData.symbol || 'token'}-profile-400x400.png`), 300);
    setTimeout(() => downloadCanvas(post, `${tokenData.symbol || 'token'}-post-1080x1080.png`), 600);
}

// === Helpers ===

function drawOrb(ctx, x, y, radius, color) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
}

function truncateText(text, maxLen) {
    if (!text) return '';
    return text.length > maxLen ? text.substring(0, maxLen - 2) + '..' : text;
}

function downloadCanvas(canvas, filename) {
    const link = document.createElement('a');
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}
