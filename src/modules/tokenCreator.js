// ============================================================
// LaunchPad Express — SPL Token Creator with Metaplex Metadata
// ============================================================

import {
    Connection,
    PublicKey,
    SystemProgram,
    Transaction,
    Keypair,
    LAMPORTS_PER_SOL,
} from '@solana/web3.js';

import {
    createInitializeMintInstruction,
    TOKEN_PROGRAM_ID,
    MINT_SIZE,
    getMinimumBalanceForRentExemptMint,
    getAssociatedTokenAddress,
    createAssociatedTokenAccountInstruction,
    createMintToInstruction,
    createSetAuthorityInstruction,
    AuthorityType,
} from '@solana/spl-token';

import {
    createCreateMetadataAccountV3Instruction,
    PROGRAM_ID as METADATA_PROGRAM_ID,
} from '@metaplex-foundation/mpl-token-metadata';

import { SOLANA_RPC_URL, FEE_WALLET, PLATFORM_FEE_SOL } from '../config.js';

/**
 * Create and launch an SPL token on Solana
 * @param {Object} params - Token parameters
 * @param {Object} wallet - WalletManager instance
 * @param {Function} onProgress - Progress callback
 * @returns {Object} - Result with mint address, signature, etc.
 */
export async function createToken(params, wallet, onProgress = () => { }) {
    const {
        name,
        symbol,
        supply,
        decimals,
        metadataUri,
        revokeMintAuthority,
        revokeFreezeAuthority,
    } = params;

    const connection = new Connection(SOLANA_RPC_URL, 'confirmed');
    const payerPublicKey = wallet.publicKey;

    if (!payerPublicKey) {
        throw new Error('Wallet not connected');
    }

    // Step 1: Create transaction
    onProgress('create', 'active');

    const mintKeypair = Keypair.generate();
    const mintPublicKey = mintKeypair.publicKey;

    // Get rent for mint account
    const lamportsForMint = await getMinimumBalanceForRentExemptMint(connection);

    // Get associated token account for the payer
    const associatedTokenAddress = await getAssociatedTokenAddress(
        mintPublicKey,
        payerPublicKey
    );

    // Derive metadata PDA
    const [metadataPDA] = PublicKey.findProgramAddressSync(
        [
            Buffer.from('metadata'),
            METADATA_PROGRAM_ID.toBuffer(),
            mintPublicKey.toBuffer(),
        ],
        METADATA_PROGRAM_ID
    );

    // Build transaction
    const transaction = new Transaction();

    // --- Fee transfer to platform wallet ---
    const feeWalletPubkey = new PublicKey(FEE_WALLET);
    const feeLamports = Math.floor(PLATFORM_FEE_SOL * LAMPORTS_PER_SOL);

    transaction.add(
        SystemProgram.transfer({
            fromPubkey: payerPublicKey,
            toPubkey: feeWalletPubkey,
            lamports: feeLamports,
        })
    );

    // --- Create Mint Account ---
    transaction.add(
        SystemProgram.createAccount({
            fromPubkey: payerPublicKey,
            newAccountPubkey: mintPublicKey,
            space: MINT_SIZE,
            lamports: lamportsForMint,
            programId: TOKEN_PROGRAM_ID,
        })
    );

    // --- Initialize Mint ---
    transaction.add(
        createInitializeMintInstruction(
            mintPublicKey,
            decimals,
            payerPublicKey, // mint authority
            payerPublicKey, // freeze authority
            TOKEN_PROGRAM_ID
        )
    );

    onProgress('create', 'done');

    // --- Create Metaplex Metadata ---
    onProgress('metadata', 'active');

    const metadataData = {
        name: name,
        symbol: symbol,
        uri: metadataUri || '',
        sellerFeeBasisPoints: 0,
        creators: null,
        collection: null,
        uses: null,
    };

    transaction.add(
        createCreateMetadataAccountV3Instruction(
            {
                metadata: metadataPDA,
                mint: mintPublicKey,
                mintAuthority: payerPublicKey,
                payer: payerPublicKey,
                updateAuthority: payerPublicKey,
            },
            {
                createMetadataAccountArgsV3: {
                    data: metadataData,
                    isMutable: true,
                    collectionDetails: null,
                },
            }
        )
    );

    onProgress('metadata', 'done');

    // --- Create Associated Token Account ---
    onProgress('supply', 'active');

    transaction.add(
        createAssociatedTokenAccountInstruction(
            payerPublicKey,
            associatedTokenAddress,
            payerPublicKey,
            mintPublicKey
        )
    );

    // --- Mint Initial Supply ---
    const mintAmount = BigInt(supply) * BigInt(10 ** decimals);

    transaction.add(
        createMintToInstruction(
            mintPublicKey,
            associatedTokenAddress,
            payerPublicKey, // mint authority
            mintAmount
        )
    );

    onProgress('supply', 'done');

    // --- Security: Revoke Authorities ---
    onProgress('security', 'active');

    if (revokeMintAuthority) {
        transaction.add(
            createSetAuthorityInstruction(
                mintPublicKey,
                payerPublicKey,
                AuthorityType.MintTokens,
                null // setting to null = revoking
            )
        );
    }

    if (revokeFreezeAuthority) {
        transaction.add(
            createSetAuthorityInstruction(
                mintPublicKey,
                payerPublicKey,
                AuthorityType.FreezeAccount,
                null
            )
        );
    }

    onProgress('security', 'done');

    // --- Set recent blockhash and fee payer ---
    onProgress('done', 'active');

    const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash('confirmed');
    transaction.recentBlockhash = blockhash;
    transaction.lastValidBlockHeight = lastValidBlockHeight;
    transaction.feePayer = payerPublicKey;

    // The mint keypair must sign as well (since we're creating its account)
    transaction.partialSign(mintKeypair);

    // --- Sign and send via Phantom ---
    const signedTx = await wallet.signTransaction(transaction);
    const rawTransaction = signedTx.serialize();
    const signature = await connection.sendRawTransaction(rawTransaction, {
        skipPreflight: false,
        preflightCommitment: 'confirmed',
    });

    // Wait for confirmation
    await connection.confirmTransaction({
        signature,
        blockhash,
        lastValidBlockHeight,
    }, 'confirmed');

    onProgress('done', 'done');

    return {
        mintAddress: mintPublicKey.toString(),
        signature,
        associatedTokenAccount: associatedTokenAddress.toString(),
        metadataPDA: metadataPDA.toString(),
        decimals,
        supply,
        revokeMintAuthority,
        revokeFreezeAuthority,
    };
}

/**
 * Upload metadata to the server and get metadata URI
 */
export async function uploadMetadata(tokenData, imageFile) {
    const formData = new FormData();
    formData.append('name', tokenData.name);
    formData.append('symbol', tokenData.symbol);
    formData.append('description', tokenData.description || '');
    formData.append('website', tokenData.website || '');
    formData.append('mintAddress', tokenData.mintAddress || 'pending');

    if (imageFile) {
        formData.append('image', imageFile);
    } else if (tokenData.imageUrl) {
        formData.append('imageUrl', tokenData.imageUrl);
    }

    const response = await fetch('/api/metadata', {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        throw new Error('Failed to upload metadata');
    }

    return await response.json();
}
