// ============================================================
// LaunchPad Express — Trust Certificate Generator (Canvas API)
// ============================================================

/**
 * Generate a Trust Certificate image (1200x800)
 */
export function generateCertificate(tokenData) {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 800;
    const ctx = canvas.getContext('2d');

    const {
        name = 'My Token',
        symbol = 'TOKEN',
        mintAddress = '',
        supply = '1,000,000,000',
        decimals = 9,
        revokeMint = true,
        revokeFreeze = true,
    } = tokenData;

    const date = new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
    });

    // === Background ===
    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 800);
    bgGrad.addColorStop(0, '#06060e');
    bgGrad.addColorStop(0.4, '#0a0a1a');
    bgGrad.addColorStop(1, '#06060e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 800);

    // Decorative orbs
    drawOrb(ctx, 100, 100, 200, 'rgba(124, 58, 237, 0.08)');
    drawOrb(ctx, 1100, 700, 180, 'rgba(6, 182, 212, 0.06)');

    // === Outer border with gradient ===
    const borderGrad = ctx.createLinearGradient(0, 0, 1200, 800);
    borderGrad.addColorStop(0, '#7c3aed');
    borderGrad.addColorStop(0.5, '#06b6d4');
    borderGrad.addColorStop(1, '#10b981');
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 3;
    roundRect(ctx, 20, 20, 1160, 760, 24);
    ctx.stroke();

    // Inner border
    ctx.strokeStyle = 'rgba(255,255,255,0.05)';
    ctx.lineWidth = 1;
    roundRect(ctx, 35, 35, 1130, 730, 18);
    ctx.stroke();

    // === Header ===
    ctx.textAlign = 'center';

    // Shield icon
    ctx.font = '56px Arial';
    ctx.fillText('🛡️', 600, 100);

    // Title
    const titleGrad = ctx.createLinearGradient(300, 0, 900, 0);
    titleGrad.addColorStop(0, '#7c3aed');
    titleGrad.addColorStop(0.5, '#06b6d4');
    titleGrad.addColorStop(1, '#10b981');
    ctx.fillStyle = titleGrad;
    ctx.font = 'bold 36px Inter, Arial, sans-serif';
    ctx.fillText('TRUST CERTIFICATE', 600, 155);

    // Subtitle
    ctx.fillStyle = 'rgba(240, 240, 245, 0.4)';
    ctx.font = '18px Inter, Arial, sans-serif';
    ctx.fillText('Verified Token Security Report', 600, 188);

    // Divider
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(200, 210);
    ctx.lineTo(1000, 210);
    ctx.stroke();

    // === Token Info ===
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Inter, Arial, sans-serif';
    ctx.fillText(`${name}`, 600, 270);

    ctx.fillStyle = titleGrad;
    ctx.font = 'bold 28px Inter, Arial, sans-serif';
    ctx.fillText(`$${symbol}`, 600, 310);

    // === Security Checks ===
    const checks = [
        {
            label: 'Mint Authority',
            status: revokeMint,
            detail: revokeMint ? 'REVOKED — Supply fixed forever' : 'ACTIVE — Supply can change',
        },
        {
            label: 'Freeze Authority',
            status: revokeFreeze,
            detail: revokeFreeze ? 'REVOKED — Accounts cannot be frozen' : 'ACTIVE — Accounts can be frozen',
        },
    ];

    let yPos = 380;
    checks.forEach((check) => {
        // Background
        ctx.fillStyle = check.status
            ? 'rgba(16, 185, 129, 0.06)'
            : 'rgba(236, 72, 153, 0.06)';
        roundRect(ctx, 150, yPos - 25, 900, 60, 12);
        ctx.fill();
        ctx.strokeStyle = check.status
            ? 'rgba(16, 185, 129, 0.15)'
            : 'rgba(236, 72, 153, 0.15)';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Check icon
        ctx.textAlign = 'left';
        ctx.font = '24px Arial';
        ctx.fillText(check.status ? '✅' : '⚠️', 175, yPos + 8);

        // Label
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 18px Inter, Arial, sans-serif';
        ctx.fillText(check.label, 220, yPos + 2);

        // Detail
        ctx.fillStyle = check.status ? '#10b981' : '#ec4899';
        ctx.font = '16px Inter, Arial, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(check.detail, 1020, yPos + 2);

        ctx.textAlign = 'center';
        yPos += 80;
    });

    // === Token Details ===
    yPos += 10;
    const details = [
        { label: 'Total Supply', value: Number(supply).toLocaleString() },
        { label: 'Decimals', value: String(decimals) },
    ];

    details.forEach((detail, i) => {
        const x = i === 0 ? 380 : 820;
        ctx.fillStyle = 'rgba(255,255,255,0.03)';
        roundRect(ctx, x - 180, yPos - 20, 360, 55, 10);
        ctx.fill();

        ctx.fillStyle = 'rgba(240, 240, 245, 0.35)';
        ctx.font = '14px Inter, Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(detail.label.toUpperCase(), x, yPos);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 20px Inter, Arial, sans-serif';
        ctx.fillText(detail.value, x, yPos + 28);
    });

    // === Mint Address ===
    yPos += 80;
    ctx.fillStyle = 'rgba(240, 240, 245, 0.25)';
    ctx.font = '13px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`Mint: ${mintAddress}`, 600, yPos);

    // === Footer ===
    // Date
    ctx.fillStyle = 'rgba(240, 240, 245, 0.3)';
    ctx.font = '15px Inter, Arial, sans-serif';
    ctx.fillText(`Issued: ${date}`, 600, 700);

    // Verified badge
    const badgeGrad = ctx.createLinearGradient(350, 0, 850, 0);
    badgeGrad.addColorStop(0, 'rgba(16, 185, 129, 0.1)');
    badgeGrad.addColorStop(1, 'rgba(6, 182, 212, 0.1)');
    ctx.fillStyle = badgeGrad;
    roundRect(ctx, 350, 720, 500, 45, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.2)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 18px Inter, Arial, sans-serif';
    ctx.fillText('🏆 Verified by LaunchPad Express', 600, 750);

    return canvas;
}

/**
 * Download the trust certificate as PNG
 */
export function downloadCertificate(tokenData) {
    const canvas = generateCertificate(tokenData);
    const link = document.createElement('a');
    link.download = `${tokenData.symbol || 'token'}-trust-certificate.png`;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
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
