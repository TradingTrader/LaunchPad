// ============================================================
// LaunchPad Express — Configuration
// ============================================================
// In production, set environment variables:
//   VITE_NETWORK=mainnet-beta
//   VITE_FEE_WALLET=YourWalletAddress
//   VITE_RPC_URL=https://your-rpc-endpoint.com
//   VITE_PLATFORM_FEE=0.15
// ============================================================

// === NETWORK ===
// Reads from env in production, defaults to devnet for local dev
export const NETWORK = import.meta.env?.VITE_NETWORK || 'devnet';

// Solana RPC endpoints
export const RPC_ENDPOINTS = {
  'devnet': 'https://api.devnet.solana.com',
  'mainnet-beta': import.meta.env?.VITE_RPC_URL || 'https://api.mainnet-beta.solana.com',
};

export const SOLANA_RPC_URL = RPC_ENDPOINTS[NETWORK];

// === FEE CONFIGURATION ===
// Your wallet address that receives the platform fee
export const FEE_WALLET = import.meta.env?.VITE_FEE_WALLET || '3wMFDpvWdTSD2fWkq7YZLt52TPQhYBTNbfUg5WNxDuoR';

// Fee in SOL per token creation
export const PLATFORM_FEE_SOL = Number(import.meta.env?.VITE_PLATFORM_FEE || 0.15);

// === METADATA SERVER ===
export const METADATA_API_URL = '/api/metadata';

// === EXPLORER URLS ===
export const EXPLORER_URLS = {
  'devnet': {
    solscan: 'https://solscan.io/token/{address}?cluster=devnet',
    explorer: 'https://explorer.solana.com/address/{address}?cluster=devnet',
  },
  'mainnet-beta': {
    solscan: 'https://solscan.io/token/{address}',
    explorer: 'https://explorer.solana.com/address/{address}',
  },
};

// === TOKEN DEFAULTS ===
export const DEFAULT_DECIMALS = 9;
export const MAX_NAME_LENGTH = 32;
export const MAX_SYMBOL_LENGTH = 10;
