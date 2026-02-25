// ============================================================
// LaunchPad Express v3.0 — Main Application
// ============================================================

import { Buffer } from 'buffer';
window.Buffer = Buffer;

import { WalletManager } from './modules/wallet.js';
import { createToken, uploadMetadata } from './modules/tokenCreator.js';
import { downloadLandingPage } from './modules/landingGenerator.js';
import { downloadSocialKit } from './modules/socialKit.js';
import { downloadCertificate } from './modules/trustCert.js';
import { NETWORK, EXPLORER_URLS, PLATFORM_FEE_SOL } from './config.js';

// ============================================================
// State
// ============================================================
const wallet = new WalletManager();
let currentStep = 0;
let imageFile = null;
let imageDataUrl = null;
let launchResult = null;

// ============================================================
// DOM
// ============================================================
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const el = {
    connectWalletBtn: $('#connectWalletBtn'),
    walletBtnText: $('#walletBtnText'),
    networkName: $('#networkName'),
    heroSection: $('#heroSection'),
    wizardSection: $('#wizardSection'),
    resultsSection: $('#resultsSection'),
    startBtn: $('#startBtn'),
    steps: [null, $('#step1'), $('#step2'), $('#step3'), $('#step4')],
    progressSteps: $$('.progress-step'),
    tokenName: $('#tokenName'),
    tokenSymbol: $('#tokenSymbol'),
    tokenSupply: $('#tokenSupply'),
    tokenDecimals: $('#tokenDecimals'),
    tokenDescription: $('#tokenDescription'),
    tokenImage: $('#tokenImage'),
    imageUploadArea: $('#imageUploadArea'),
    imagePreview: $('#imagePreview'),
    uploadPlaceholder: $('#uploadPlaceholder'),
    tokenWebsite: $('#tokenWebsite'),
    tokenTwitter: $('#tokenTwitter'),
    tokenTelegram: $('#tokenTelegram'),
    tokenDiscord: $('#tokenDiscord'),
    revokeMint: $('#revokeMint'),
    revokeFreeze: $('#revokeFreeze'),
    reviewName: $('#reviewName'),
    reviewSymbol: $('#reviewSymbol'),
    reviewSupply: $('#reviewSupply'),
    reviewDecimals: $('#reviewDecimals'),
    reviewMint: $('#reviewMint'),
    reviewFreeze: $('#reviewFreeze'),
    reviewImagePreview: $('#reviewImagePreview'),
    launchBtn: $('#launchBtn'),
    launchModal: $('#launchModal'),
    launchStatus: $('#launchStatus'),
    launchSubstatus: $('#launchSubstatus'),
    walletModal: $('#walletModal'),
    walletOptions: $('#walletOptions'),
    closeWalletModal: $('#closeWalletModal'),
    resultTokenName: $('#resultTokenName'),
    resultTokenSymbol: $('#resultTokenSymbol'),
    resultTokenImage: $('#resultTokenImage'),
    resultMintAddress: $('#resultMintAddress'),
    resultTokenPageLink: $('#resultTokenPageLink'),
    resultTradePageLink: $('#resultTradePageLink'),
    copyAddressBtn: $('#copyAddressBtn'),
    solscanLink: $('#solscanLink'),
    solanaExplorerLink: $('#solanaExplorerLink'),
    downloadLanding: $('#downloadLanding'),
    downloadSocialKit: $('#downloadSocialKit'),
    downloadCertificate: $('#downloadCertificate'),
    createAnotherBtn: $('#createAnotherBtn'),
    toastContainer: $('#toastContainer'),
};

// ============================================================
// Init
// ============================================================
function init() {
    el.networkName.textContent = NETWORK === 'devnet' ? 'Devnet' : 'Mainnet';

    wallet.onConnect = () => {
        el.walletBtnText.textContent = `${wallet.walletName} · ${wallet.getShortAddress()}`;
        el.connectWalletBtn.classList.add('connected');
        showToast(`✅ Connected to ${wallet.walletName}: ${wallet.getShortAddress()}`, 'success');
    };

    wallet.onDisconnect = () => {
        el.walletBtnText.textContent = 'Connect Wallet';
        el.connectWalletBtn.classList.remove('connected');
        showToast('Wallet disconnected', 'info');
    };

    loadLaunchCount();
    bindEvents();
}

async function loadLaunchCount() {
    try {
        const resp = await fetch('/api/health');
        const data = await resp.json();
        const statEl = $('#statLaunched');
        if (statEl && data.tokensCreated) statEl.textContent = data.tokensCreated;
    } catch (_) { /* ignore */ }
}

// ============================================================
// Events
// ============================================================
function bindEvents() {
    // Wallet
    el.connectWalletBtn.addEventListener('click', handleWalletClick);
    if (el.closeWalletModal) el.closeWalletModal.addEventListener('click', () => el.walletModal.classList.add('hidden'));

    // Hero
    el.startBtn.addEventListener('click', () => {
        if (!wallet.connected) {
            showWalletModal(() => {
                if (wallet.connected) goToStep(1);
            });
        } else {
            goToStep(1);
        }
    });

    // Nav buttons
    $('#backToHero')?.addEventListener('click', goToHero);
    $('#nextToStep2')?.addEventListener('click', () => validateAndGo(2));
    $('#backToStep1')?.addEventListener('click', () => goToStep(1));
    $('#nextToStep3')?.addEventListener('click', () => goToStep(3));
    $('#backToStep2')?.addEventListener('click', () => goToStep(2));
    $('#nextToStep4')?.addEventListener('click', () => { populateReview(); goToStep(4); });
    $('#backToStep3')?.addEventListener('click', () => goToStep(3));
    el.launchBtn.addEventListener('click', handleLaunch);

    // Image
    el.imageUploadArea.addEventListener('click', () => el.tokenImage.click());
    el.tokenImage.addEventListener('change', (e) => processImage(e.target.files[0]));
    el.imageUploadArea.addEventListener('dragover', (e) => { e.preventDefault(); el.imageUploadArea.style.borderColor = '#7c3aed'; });
    el.imageUploadArea.addEventListener('dragleave', () => { el.imageUploadArea.style.borderColor = ''; });
    el.imageUploadArea.addEventListener('drop', (e) => {
        e.preventDefault(); el.imageUploadArea.style.borderColor = '';
        const file = e.dataTransfer.files[0];
        if (file?.type.startsWith('image/')) processImage(file);
    });

    // Symbol uppercase
    el.tokenSymbol.addEventListener('input', (e) => {
        e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    });

    // Results
    el.copyAddressBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(el.resultMintAddress.textContent);
        showToast('📋 Address copied!', 'success');
    });
    el.downloadLanding.addEventListener('click', () => { if (launchResult) { downloadLandingPage(getDownloadData()); showToast('⬇️ Landing page downloaded!', 'success'); } });
    el.downloadSocialKit.addEventListener('click', () => { if (launchResult) { downloadSocialKit(getDownloadData()); showToast('⬇️ Social kit downloading...', 'success'); } });
    el.downloadCertificate.addEventListener('click', () => { if (launchResult) { downloadCertificate(getDownloadData()); showToast('⬇️ Certificate downloaded!', 'success'); } });
    el.createAnotherBtn.addEventListener('click', resetApp);
}

// ============================================================
// Wallet Modal
// ============================================================
function showWalletModal(onSuccess) {
    if (!el.walletModal || !el.walletOptions) {
        // Fallback: auto-connect
        wallet.autoConnect().then(() => onSuccess?.()).catch(err => showToast('❌ ' + err.message, 'error'));
        return;
    }

    const wallets = wallet.getAvailableWallets();
    el.walletOptions.innerHTML = wallets.map(w => `
    <button class="wallet-option ${w.installed ? '' : 'not-installed'}" data-wallet="${w.id}" ${!w.installed ? `data-url="${w.url}"` : ''}>
      <span class="wallet-opt-icon">${w.icon}</span>
      <span class="wallet-opt-name">${w.name}</span>
      <span class="wallet-opt-status">${w.installed ? 'Connect →' : 'Install →'}</span>
    </button>
  `).join('');

    el.walletModal.classList.remove('hidden');

    // Bind option clicks
    el.walletOptions.querySelectorAll('.wallet-option').forEach(btn => {
        btn.addEventListener('click', async () => {
            const walletId = btn.dataset.wallet;
            const url = btn.dataset.url;
            if (url && !WALLETS_INSTALLED.includes(walletId)) {
                window.open(url, '_blank');
                return;
            }
            try {
                await wallet.connect(walletId);
                el.walletModal.classList.add('hidden');
                onSuccess?.();
            } catch (err) {
                showToast('❌ ' + err.message, 'error');
            }
        });
    });
}

function handleWalletClick() {
    if (wallet.connected) {
        wallet.disconnect();
        return;
    }
    showWalletModal();
}

// ============================================================
// Navigation
// ============================================================
function goToHero() {
    currentStep = 0;
    el.heroSection.classList.remove('hidden');
    el.wizardSection.classList.add('hidden');
    el.resultsSection.classList.add('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToStep(step) {
    currentStep = step;
    el.heroSection.classList.add('hidden');
    el.wizardSection.classList.remove('hidden');
    el.resultsSection.classList.add('hidden');
    el.steps.forEach((s, i) => { if (i > 0) s.classList.toggle('active', i === step); });
    el.progressSteps.forEach((s, i) => {
        s.classList.toggle('active', i + 1 === step);
        s.classList.toggle('completed', i + 1 < step);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function goToResults() {
    el.heroSection.classList.add('hidden');
    el.wizardSection.classList.add('hidden');
    el.resultsSection.classList.remove('hidden');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ============================================================
// Validation
// ============================================================
function validateAndGo(step) {
    if (step === 2) {
        const name = el.tokenName.value.trim();
        const symbol = el.tokenSymbol.value.trim();
        const supply = el.tokenSupply.value;
        const decimals = parseInt(el.tokenDecimals.value);

        if (!name || name.length < 2) { showToast('⚠️ Token name must be at least 2 characters', 'error'); el.tokenName.focus(); return; }
        if (name.length > 32) { showToast('⚠️ Token name max 32 characters', 'error'); el.tokenName.focus(); return; }
        if (!symbol || symbol.length < 2) { showToast('⚠️ Symbol must be at least 2 characters', 'error'); el.tokenSymbol.focus(); return; }
        if (symbol.length > 10) { showToast('⚠️ Symbol max 10 characters', 'error'); el.tokenSymbol.focus(); return; }
        if (!supply || Number(supply) <= 0) { showToast('⚠️ Supply must be greater than 0', 'error'); el.tokenSupply.focus(); return; }
        if (Number(supply) > 1e18) { showToast('⚠️ Supply is too large', 'error'); el.tokenSupply.focus(); return; }
        if (isNaN(decimals) || decimals < 0 || decimals > 18) { showToast('⚠️ Decimals must be 0-18', 'error'); el.tokenDecimals.focus(); return; }
    }
    goToStep(step);
}

// ============================================================
// Image
// ============================================================
function processImage(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { showToast('⚠️ Image must be under 5MB', 'error'); return; }
    if (!file.type.startsWith('image/')) { showToast('⚠️ Only image files allowed', 'error'); return; }
    imageFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
        imageDataUrl = e.target.result;
        el.imagePreview.src = imageDataUrl;
        el.imagePreview.classList.remove('hidden');
        el.uploadPlaceholder.classList.add('hidden');
    };
    reader.readAsDataURL(file);
}

// ============================================================
// Review
// ============================================================
function populateReview() {
    el.reviewName.textContent = el.tokenName.value.trim();
    el.reviewSymbol.textContent = '$' + el.tokenSymbol.value.trim();
    el.reviewSupply.textContent = Number(el.tokenSupply.value).toLocaleString();
    el.reviewDecimals.textContent = el.tokenDecimals.value;
    const setReview = (elem, revoked) => {
        elem.textContent = revoked ? '🔒 Revoked' : '⚠️ Active';
        elem.style.color = revoked ? '#10b981' : '#ec4899';
    };
    setReview(el.reviewMint, el.revokeMint.checked);
    setReview(el.reviewFreeze, el.revokeFreeze.checked);
    el.reviewImagePreview.innerHTML = imageDataUrl
        ? `<img src="${imageDataUrl}" alt="Logo" style="max-width:80px;max-height:80px;border-radius:12px;border:2px solid rgba(255,255,255,0.1)">`
        : '';
}

// ============================================================
// LAUNCH
// ============================================================
async function handleLaunch() {
    if (!wallet.connected) { showToast('⚠️ Connect your wallet first', 'error'); return; }

    const tokenData = {
        name: el.tokenName.value.trim(),
        symbol: el.tokenSymbol.value.trim(),
        supply: el.tokenSupply.value,
        decimals: parseInt(el.tokenDecimals.value) || 9,
        description: el.tokenDescription.value.trim(),
        website: el.tokenWebsite.value.trim(),
        twitter: el.tokenTwitter.value.trim(),
        telegram: el.tokenTelegram.value.trim(),
        discord: el.tokenDiscord?.value?.trim() || '',
        revokeMintAuthority: el.revokeMint.checked,
        revokeFreezeAuthority: el.revokeFreeze.checked,
    };

    el.launchModal.classList.remove('hidden');
    resetProgressItems();
    updateProgress('upload', 'active');
    el.launchStatus.textContent = 'Preparing launch...';
    el.launchSubstatus.textContent = 'Uploading token metadata and image';

    try {
        // 1. Upload metadata
        let metadataUri = '';
        try {
            const metaResult = await uploadMetadata(tokenData, imageFile);
            metadataUri = metaResult.metadataUrl || '';
            updateProgress('upload', 'done');
        } catch (metaErr) {
            console.warn('Metadata upload skipped:', metaErr);
            updateProgress('upload', 'done');
        }

        // 2. Create token on-chain
        el.launchStatus.textContent = 'Creating your token...';
        el.launchSubstatus.textContent = 'Please approve the transaction in your wallet';

        const result = await createToken(
            { ...tokenData, metadataUri },
            wallet,
            (step, status) => updateProgress(step, status)
        );

        // 3. Register token on server
        el.launchStatus.textContent = 'Registering token...';
        el.launchSubstatus.textContent = 'Saving token data for your public page';

        let tokenPageUrl = '';
        try {
            const regResp = await fetch('/api/token', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mintAddress: result.mintAddress,
                    name: tokenData.name,
                    symbol: tokenData.symbol,
                    supply: tokenData.supply,
                    decimals: tokenData.decimals,
                    description: tokenData.description,
                    website: tokenData.website,
                    twitter: tokenData.twitter,
                    telegram: tokenData.telegram,
                    discord: tokenData.discord,
                    signature: result.signature,
                    revokeMint: tokenData.revokeMintAuthority,
                    revokeFreeze: tokenData.revokeFreezeAuthority,
                    creator: wallet.getAddress(),
                    fee: PLATFORM_FEE_SOL,
                    imageUrl: metadataUri ? '' : '',
                }),
            });
            const regData = await regResp.json();
            tokenPageUrl = regData.tokenPageUrl || '';
            var tradePageUrl = regData.tradePageUrl || '';
        } catch (regErr) {
            console.warn('Token registration skipped:', regErr);
        }

        // SUCCESS
        launchResult = { ...result, ...tokenData, imageDataUrl, metadataUri, tokenPageUrl, tradePageUrl: tradePageUrl || '' };
        showResults(launchResult);
        el.launchModal.classList.add('hidden');
        showToast('🎉 Token launched successfully!', 'success');

    } catch (err) {
        console.error('Launch error:', err);
        el.launchModal.classList.add('hidden');

        let msg = err.message || 'Unknown error';
        if (msg.includes('insufficient')) msg = 'Insufficient SOL balance. You need ~0.16 SOL.';
        else if (msg.includes('User rejected')) msg = 'Transaction rejected by user.';
        else if (msg.includes('blockhash')) msg = 'Network timeout. Please try again.';
        showToast('❌ ' + msg, 'error');
    }
}

function updateProgress(step, status) {
    const item = $(`#prog-${step}`);
    if (!item) return;
    const icon = item.querySelector('.prog-icon');
    item.classList.remove('active', 'done', 'error');
    if (status === 'active') { item.classList.add('active'); icon.textContent = '⏳'; }
    else if (status === 'done') { item.classList.add('done'); icon.textContent = '✅'; }
    else if (status === 'error') { item.classList.add('error'); icon.textContent = '❌'; }
}

function resetProgressItems() {
    $$('.progress-item').forEach(item => {
        item.classList.remove('active', 'done', 'error');
        item.querySelector('.prog-icon').textContent = '⏳';
    });
}

// ============================================================
// Results
// ============================================================
function showResults(result) {
    const urls = EXPLORER_URLS[NETWORK];
    el.resultTokenName.textContent = result.name;
    el.resultTokenSymbol.textContent = '$' + result.symbol;
    el.resultMintAddress.textContent = result.mintAddress;

    if (result.imageDataUrl) {
        el.resultTokenImage.src = result.imageDataUrl;
        el.resultTokenImage.style.display = 'block';
    } else {
        el.resultTokenImage.style.display = 'none';
    }

    el.solscanLink.href = urls.solscan.replace('{address}', result.mintAddress);
    el.solanaExplorerLink.href = urls.explorer.replace('{address}', result.mintAddress);

    // Show public token page link
    if (el.resultTokenPageLink && result.tokenPageUrl) {
        el.resultTokenPageLink.href = result.tokenPageUrl;
        el.resultTokenPageLink.textContent = '🌐 Public Token Page';
        el.resultTokenPageLink.style.display = 'inline-flex';
    }

    // Show trade page link
    if (el.resultTradePageLink && result.tradePageUrl) {
        el.resultTradePageLink.href = result.tradePageUrl;
        el.resultTradePageLink.textContent = '💱 Trade Now';
        el.resultTradePageLink.style.display = 'inline-flex';
    }

    goToResults();
}

function getDownloadData() {
    return {
        name: launchResult.name,
        symbol: launchResult.symbol,
        description: launchResult.description || '',
        supply: launchResult.supply,
        decimals: launchResult.decimals,
        mintAddress: launchResult.mintAddress,
        imageDataUrl: launchResult.imageDataUrl || '',
        website: launchResult.website || '',
        twitter: launchResult.twitter || '',
        telegram: launchResult.telegram || '',
        discord: launchResult.discord || '',
        revokeMint: launchResult.revokeMintAuthority,
        revokeFreeze: launchResult.revokeFreezeAuthority,
        network: NETWORK,
    };
}

// ============================================================
// Toast
// ============================================================
function showToast(message, type = 'info') {
    const icons = { success: '✅', error: '❌', info: 'ℹ️', warning: '⚠️' };
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<span class="toast-icon">${icons[type] || 'ℹ️'}</span><span>${message}</span>`;
    el.toastContainer.appendChild(toast);
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100px)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// ============================================================
// Reset
// ============================================================
function resetApp() {
    currentStep = 0;
    imageFile = null;
    imageDataUrl = null;
    launchResult = null;
    ['tokenName', 'tokenSymbol', 'tokenSupply', 'tokenDescription', 'tokenWebsite', 'tokenTwitter', 'tokenTelegram'].forEach(id => {
        const input = $(`#${id}`);
        if (input) input.value = '';
    });
    if (el.tokenDiscord) el.tokenDiscord.value = '';
    el.tokenDecimals.value = '9';
    el.revokeMint.checked = true;
    el.revokeFreeze.checked = true;
    el.imagePreview.classList.add('hidden');
    el.uploadPlaceholder.classList.remove('hidden');
    el.imagePreview.src = '';
    resetProgressItems();
    loadLaunchCount();
    goToHero();
}

// ============================================================
// Start
// ============================================================
init();
