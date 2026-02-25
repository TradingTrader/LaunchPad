// ============================================================
// LaunchPad Express — Multi-Wallet Connection Manager
// Supports: Phantom, Solflare, Backpack
// ============================================================

const WALLETS = {
    phantom: {
        name: 'Phantom',
        icon: '👻',
        url: 'https://phantom.app/',
        getProvider: () => window.phantom?.solana,
        check: () => !!window.phantom?.solana?.isPhantom,
    },
    solflare: {
        name: 'Solflare',
        icon: '🔆',
        url: 'https://solflare.com/',
        getProvider: () => window.solflare,
        check: () => !!window.solflare?.isSolflare,
    },
    backpack: {
        name: 'Backpack',
        icon: '🎒',
        url: 'https://backpack.app/',
        getProvider: () => window.backpack,
        check: () => !!window.backpack,
    },
};

export class WalletManager {
    constructor() {
        this.provider = null;
        this.publicKey = null;
        this.connected = false;
        this.walletName = null;
        this.onConnect = null;
        this.onDisconnect = null;
    }

    /**
     * Get list of available wallets
     */
    getAvailableWallets() {
        const available = [];
        for (const [key, wallet] of Object.entries(WALLETS)) {
            available.push({
                id: key,
                name: wallet.name,
                icon: wallet.icon,
                installed: wallet.check(),
                url: wallet.url,
            });
        }
        return available;
    }

    /**
     * Check if any wallet is installed
     */
    hasWallet() {
        return Object.values(WALLETS).some(w => w.check());
    }

    /**
     * Connect to a specific wallet
     */
    async connect(walletId = 'phantom') {
        const walletConfig = WALLETS[walletId];
        if (!walletConfig) throw new Error(`Unknown wallet: ${walletId}`);

        if (!walletConfig.check()) {
            window.open(walletConfig.url, '_blank');
            throw new Error(`${walletConfig.name} not installed. Please install it and reload.`);
        }

        try {
            const provider = walletConfig.getProvider();
            this.provider = provider;
            this.walletName = walletConfig.name;

            const resp = await provider.connect();
            this.publicKey = resp.publicKey;
            this.connected = true;

            // Listen for disconnect
            provider.on('disconnect', () => {
                this.publicKey = null;
                this.connected = false;
                this.walletName = null;
                if (this.onDisconnect) this.onDisconnect();
            });

            // Listen for account changes
            provider.on('accountChanged', (newPublicKey) => {
                if (newPublicKey) {
                    this.publicKey = newPublicKey;
                    if (this.onConnect) this.onConnect(this.getAddress());
                } else {
                    this.disconnect();
                }
            });

            if (this.onConnect) this.onConnect(this.getAddress());
            return this.publicKey;
        } catch (err) {
            this.provider = null;
            this.walletName = null;
            if (err.code === 4001) throw new Error('Connection rejected by user');
            throw err;
        }
    }

    /**
     * Auto-connect to the first available wallet
     */
    async autoConnect() {
        for (const [key, wallet] of Object.entries(WALLETS)) {
            if (wallet.check()) {
                return this.connect(key);
            }
        }
        throw new Error('No wallet found. Please install Phantom, Solflare, or Backpack.');
    }

    /**
     * Disconnect
     */
    async disconnect() {
        try {
            if (this.provider?.disconnect) await this.provider.disconnect();
        } catch (_) { /* ignore */ }
        this.provider = null;
        this.publicKey = null;
        this.connected = false;
        this.walletName = null;
        if (this.onDisconnect) this.onDisconnect();
    }

    /** Get full address */
    getAddress() {
        return this.publicKey ? this.publicKey.toString() : null;
    }

    /** Get shortened address */
    getShortAddress() {
        const addr = this.getAddress();
        if (!addr) return '';
        return `${addr.slice(0, 4)}...${addr.slice(-4)}`;
    }

    /** Sign and send a transaction */
    async signAndSendTransaction(transaction) {
        if (!this.provider || !this.connected) throw new Error('Wallet not connected');
        const { signature } = await this.provider.signAndSendTransaction(transaction);
        return signature;
    }

    /** Sign a transaction without sending */
    async signTransaction(transaction) {
        if (!this.provider || !this.connected) throw new Error('Wallet not connected');
        return await this.provider.signTransaction(transaction);
    }
}
