// ============================================================
// Trade Page CSS v6.0 — Pro Trading Terminal Styles
// ============================================================

export function getTradePageCSS() {
    return `
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Inter',sans-serif;background:#06060e;color:#f0f0f5;min-height:100vh;overflow-x:hidden}
    .bg-fx{position:fixed;inset:0;z-index:0;pointer-events:none;overflow:hidden}
    .orb{position:absolute;border-radius:50%;filter:blur(120px);opacity:.08;animation:orbFloat 25s ease-in-out infinite}
    .o1{width:600px;height:600px;background:#7c3aed;top:-200px;left:-200px}
    .o2{width:500px;height:500px;background:#06b6d4;bottom:-200px;right:-200px;animation-delay:-10s}
    .o3{width:350px;height:350px;background:#ec4899;top:40%;left:60%;animation-delay:-16s}
    @keyframes orbFloat{0%,100%{transform:translate(0,0) scale(1)}50%{transform:translate(50px,-40px) scale(1.15)}}
    .container{position:relative;z-index:1;max-width:1400px;margin:0 auto;padding:.75rem 1rem 2rem}
    .nav{display:flex;justify-content:space-between;align-items:center;padding:.75rem 0;border-bottom:1px solid rgba(255,255,255,.04);margin-bottom:1rem}
    .nav-brand{color:#f0f0f5;text-decoration:none;font-weight:900;font-size:1.1rem;display:flex;align-items:center;gap:6px}
    .nav-links{display:flex;gap:8px;align-items:center}
    .nav-link{color:rgba(240,240,245,.4);text-decoration:none;font-size:.8rem;font-weight:600;padding:6px 12px;border:1px solid rgba(255,255,255,.06);border-radius:8px;transition:all .2s}.nav-link:hover{color:#f0f0f5;border-color:#7c3aed}
    .nav-link.primary{background:linear-gradient(135deg,#7c3aed,#ec4899);border:none;color:white}
    .tk-header{display:flex;align-items:center;gap:14px;margin-bottom:1rem;flex-wrap:wrap}
    .tk-logo{width:48px;height:48px;border-radius:50%;border:2px solid rgba(255,255,255,.08);object-fit:cover;flex-shrink:0}
    .tk-logo-ph{width:48px;height:48px;border-radius:50%;border:2px solid rgba(255,255,255,.08);display:flex;align-items:center;justify-content:center;font-size:1.4rem;background:rgba(255,255,255,.03);flex-shrink:0}
    .tk-info{flex:1;min-width:0}
    .tk-name{font-weight:900;font-size:1.3rem;display:flex;align-items:center;gap:8px}
    .tk-sym{font-size:.85rem;color:rgba(240,240,245,.35);font-weight:600}
    .tk-price-live{font-family:'JetBrains Mono',monospace;font-size:1.5rem;font-weight:700;color:#10b981;margin-left:auto;text-align:right}
    .tk-price-usd{font-size:.75rem;color:rgba(240,240,245,.3);font-weight:500}
    .tk-badge{font-size:.65rem;padding:3px 8px;border-radius:6px;font-weight:700}
    .tk-badge.grad{background:rgba(16,185,129,.12);color:#10b981;border:1px solid rgba(16,185,129,.2)}
    .tk-badge.live{background:rgba(239,68,68,.12);color:#ef4444;border:1px solid rgba(239,68,68,.2);animation:blink 1.5s infinite}
    @keyframes blink{0%,100%{opacity:1}50%{opacity:.4}}
    .stats-bar{display:grid;grid-template-columns:repeat(6,1fr);gap:10px;margin-bottom:1rem}
    .stat-card{background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05);border-radius:10px;padding:10px 12px;text-align:center}
    .stat-label{font-size:.6rem;color:rgba(240,240,245,.25);text-transform:uppercase;letter-spacing:.05em;font-weight:600}
    .stat-value{font-size:.95rem;font-weight:800;font-family:'JetBrains Mono',monospace;margin-top:2px}
    .stat-value.green{color:#10b981}.stat-value.purple{color:#7c3aed}.stat-value.red{color:#ef4444}.stat-value.cyan{color:#06b6d4}
    .main-grid{display:grid;grid-template-columns:1fr 340px;gap:14px}
    .chart-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;overflow:hidden;position:relative}
    .chart-controls{display:flex;justify-content:space-between;align-items:center;padding:8px 14px;border-bottom:1px solid rgba(255,255,255,.04);flex-wrap:wrap;gap:6px}
    .chart-tabs{display:flex;gap:4px}
    .chart-tab{padding:5px 12px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.05);border-radius:6px;color:rgba(240,240,245,.4);font-size:.7rem;font-weight:600;cursor:pointer;transition:all .2s;font-family:'Inter'}.chart-tab:hover{color:#f0f0f5}.chart-tab.active{background:#7c3aed;border-color:#7c3aed;color:white}
    .chart-tools{display:flex;gap:4px;align-items:center}
    .chart-tool-btn{padding:5px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.05);border-radius:6px;color:rgba(240,240,245,.4);font-size:.7rem;cursor:pointer;transition:all .2s;font-family:'Inter';white-space:nowrap}.chart-tool-btn:hover{color:#f0f0f5;border-color:rgba(124,58,237,.4)}.chart-tool-btn.active{background:rgba(124,58,237,.15);border-color:#7c3aed;color:#a78bfa}
    .chart-tool-btn.fullscreen-btn{font-size:.8rem;padding:5px 8px}
    .indicator-bar{display:flex;gap:4px;padding:6px 14px;border-bottom:1px solid rgba(255,255,255,.03);flex-wrap:wrap}
    .ind-chip{padding:3px 10px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.04);border-radius:5px;font-size:.6rem;font-weight:600;cursor:pointer;transition:all .15s;font-family:'JetBrains Mono';display:flex;align-items:center;gap:4px;user-select:none}
    .ind-chip:hover{border-color:rgba(124,58,237,.3)}.ind-chip.active{border-color:#7c3aed;background:rgba(124,58,237,.1)}
    .ind-dot{width:6px;height:6px;border-radius:50%;flex-shrink:0}
    #tvChart{width:100%;height:400px;transition:height .3s}
    #volumeChart{width:100%;height:80px}
    #rsiChart{width:100%;height:100px;border-top:1px solid rgba(255,255,255,.03)}
    .rsi-label{position:absolute;left:14px;font-size:.55rem;color:rgba(240,240,245,.2);font-family:'JetBrains Mono';font-weight:600;z-index:2}
    .chart-panel.fullscreen{position:fixed!important;inset:0;z-index:9999;border-radius:0;max-width:none;margin:0}
    .chart-panel.fullscreen #tvChart{height:calc(100vh - 200px)}
    .chart-panel.fullscreen #rsiChart{height:120px}
    .chart-crosshair-info{position:absolute;top:48px;left:14px;z-index:5;pointer-events:none;font-family:'JetBrains Mono',monospace;font-size:.65rem;display:flex;gap:12px;color:rgba(240,240,245,.4)}
    .chi-item{display:flex;gap:3px}.chi-label{color:rgba(240,240,245,.25)}.chi-val{font-weight:600}
    .chi-val.up{color:#10b981}.chi-val.down{color:#ef4444}

    /* Depth Chart */
    .depth-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;overflow:hidden;margin-top:14px;grid-column:1/2}
    .depth-header{padding:10px 14px;border-bottom:1px solid rgba(255,255,255,.04);font-weight:700;font-size:.8rem;display:flex;align-items:center;gap:6px;justify-content:space-between}
    #depthCanvas{width:100%;height:180px;display:block}

    /* Trade Panel */
    .trade-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;display:flex;flex-direction:column}
    .wallet-bar{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.04);display:flex;justify-content:space-between;align-items:center}
    .wallet-btn{padding:8px 16px;background:linear-gradient(135deg,#7c3aed,#9333ea);border:none;border-radius:8px;color:white;font-size:.8rem;font-weight:700;cursor:pointer;transition:all .2s;font-family:'Inter';display:flex;align-items:center;gap:6px}.wallet-btn:hover{transform:scale(1.02);box-shadow:0 4px 15px rgba(124,58,237,.3)}
    .wallet-btn.connected{background:linear-gradient(135deg,#10b981,#059669)}
    .wallet-addr{font-family:'JetBrains Mono',monospace;font-size:.75rem;color:rgba(240,240,245,.4)}
    .wallet-bal{font-family:'JetBrains Mono',monospace;font-size:.8rem;color:#10b981;font-weight:600}

    /* Slippage */
    .slippage-bar{padding:8px 14px;border-bottom:1px solid rgba(255,255,255,.03);display:flex;align-items:center;gap:8px}
    .slip-label{font-size:.65rem;color:rgba(240,240,245,.3);font-weight:600;white-space:nowrap}
    .slip-btns{display:flex;gap:4px}
    .slip-btn{padding:4px 10px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.05);border-radius:5px;color:rgba(240,240,245,.4);font-size:.65rem;font-weight:600;cursor:pointer;font-family:'JetBrains Mono';transition:all .15s}.slip-btn:hover{border-color:#7c3aed;color:#f0f0f5}.slip-btn.active{background:#7c3aed;border-color:#7c3aed;color:white}
    .slip-custom{width:50px;padding:4px 6px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.05);border-radius:5px;color:#f0f0f5;font-size:.65rem;font-family:'JetBrains Mono';outline:none;text-align:center}.slip-custom:focus{border-color:#7c3aed}

    .trade-tabs{display:flex;border-bottom:1px solid rgba(255,255,255,.04)}
    .trade-tab{flex:1;padding:12px;text-align:center;font-weight:700;font-size:.85rem;cursor:pointer;transition:all .2s;border-bottom:2px solid transparent}
    .trade-tab.buy{color:rgba(16,185,129,.5)}.trade-tab.buy.active{color:#10b981;border-color:#10b981;background:rgba(16,185,129,.05)}
    .trade-tab.sell{color:rgba(239,68,68,.5)}.trade-tab.sell.active{color:#ef4444;border-color:#ef4444;background:rgba(239,68,68,.05)}
    .trade-form{padding:14px;flex:1;display:flex;flex-direction:column;gap:10px}
    .trade-form.hidden{display:none}
    .quick-amounts{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}
    .quick-btn{padding:8px 4px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:6px;color:rgba(240,240,245,.5);font-size:.7rem;font-weight:600;cursor:pointer;transition:all .15s;font-family:'JetBrains Mono'}.quick-btn:hover{border-color:#7c3aed;color:#f0f0f5;background:rgba(124,58,237,.08)}
    .input-group{position:relative}
    .input-group input{width:100%;padding:12px 50px 12px 14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:10px;color:#f0f0f5;font-family:'JetBrains Mono',monospace;font-size:.95rem;outline:none;transition:border-color .2s}
    .input-group input:focus{border-color:#7c3aed}
    .input-group .suffix{position:absolute;right:14px;top:50%;transform:translateY(-50%);font-size:.75rem;color:rgba(240,240,245,.3);font-weight:600}
    .trade-preview{background:rgba(255,255,255,.02);border-radius:8px;padding:10px 12px}
    .preview-row{display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:.75rem}
    .preview-label{color:rgba(240,240,245,.3)}.preview-value{color:#f0f0f5;font-family:'JetBrains Mono',monospace;font-weight:600}
    .preview-value.green{color:#10b981}.preview-value.red{color:#ef4444}
    .trade-btn{width:100%;padding:14px;border:none;border-radius:10px;font-size:.9rem;font-weight:800;cursor:pointer;transition:all .2s;font-family:'Inter';letter-spacing:.02em}
    .trade-btn.buy-btn{background:linear-gradient(135deg,#10b981,#059669);color:white}.trade-btn.buy-btn:hover{box-shadow:0 4px 20px rgba(16,185,129,.3);transform:translateY(-1px)}
    .trade-btn.sell-btn{background:linear-gradient(135deg,#ef4444,#dc2626);color:white}.trade-btn.sell-btn:hover{box-shadow:0 4px 20px rgba(239,68,68,.3);transform:translateY(-1px)}
    .trade-btn:disabled{opacity:.4;cursor:not-allowed;transform:none!important;box-shadow:none!important}

    /* Graduation bar */
    .grad-bar{margin:1rem 0;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.04);border-radius:10px;padding:12px 14px}
    .grad-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px}
    .grad-title{font-size:.75rem;color:rgba(240,240,245,.4);font-weight:600}
    .grad-pct{font-size:.85rem;font-weight:800;color:#7c3aed;font-family:'JetBrains Mono',monospace}
    .grad-track{height:8px;background:rgba(255,255,255,.04);border-radius:4px;overflow:hidden}
    .grad-fill{height:100%;background:linear-gradient(90deg,#7c3aed,#06b6d4,#10b981);border-radius:4px;transition:width .5s ease}
    .grad-labels{display:flex;justify-content:space-between;margin-top:4px}
    .grad-label{font-size:.6rem;color:rgba(240,240,245,.2);font-family:'JetBrains Mono',monospace}

    /* Bottom panels */
    .bottom-panels{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:14px}
    .feed-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;overflow:hidden}
    .feed-header{padding:12px 14px;border-bottom:1px solid rgba(255,255,255,.04);font-weight:700;font-size:.85rem;display:flex;align-items:center;gap:8px}
    .feed-live-dot{width:8px;height:8px;background:#ef4444;border-radius:50%;animation:blink 1.5s infinite}
    .feed-table{width:100%;border-collapse:collapse}
    .feed-table th{padding:8px 14px;text-align:left;font-size:.65rem;color:rgba(240,240,245,.25);text-transform:uppercase;letter-spacing:.05em;font-weight:600;border-bottom:1px solid rgba(255,255,255,.03)}
    .feed-table td{padding:8px 14px;font-size:.8rem;font-family:'JetBrains Mono',monospace;border-bottom:1px solid rgba(255,255,255,.02)}
    .feed-table tr.buy td:first-child{color:#10b981}.feed-table tr.sell td:first-child{color:#ef4444}
    .feed-table tr{transition:background .2s}.feed-table tr:hover{background:rgba(255,255,255,.02)}
    .feed-table tr.flash-buy{animation:flashBuy .6s ease}.feed-table tr.flash-sell{animation:flashSell .6s ease}
    @keyframes flashBuy{0%{background:rgba(16,185,129,.15)}100%{background:transparent}}
    @keyframes flashSell{0%{background:rgba(239,68,68,.15)}100%{background:transparent}}

    /* Holders panel */
    .holders-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;overflow:hidden}
    .holder-row{display:flex;align-items:center;padding:8px 14px;border-bottom:1px solid rgba(255,255,255,.02);font-size:.75rem;gap:10px}
    .holder-rank{width:20px;font-weight:800;color:rgba(240,240,245,.3);font-family:'JetBrains Mono';text-align:center}
    .holder-addr{font-family:'JetBrains Mono';color:#06b6d4;flex:1}
    .holder-pct{font-weight:700;font-family:'JetBrains Mono';min-width:50px;text-align:right}
    .holder-bar-wrap{width:80px;height:6px;background:rgba(255,255,255,.04);border-radius:3px;overflow:hidden}
    .holder-bar-fill{height:100%;border-radius:3px;transition:width .3s}
    .holder-row:nth-child(1) .holder-bar-fill{background:#f59e0b}
    .holder-row:nth-child(2) .holder-bar-fill{background:#a78bfa}
    .holder-row:nth-child(3) .holder-bar-fill{background:#06b6d4}
    .holder-row .holder-bar-fill{background:#7c3aed}
    .holder-row.dev .holder-addr::after{content:'DEV';margin-left:6px;font-size:.5rem;padding:1px 4px;background:rgba(239,68,68,.15);color:#ef4444;border-radius:3px;font-weight:700}

    /* Chat Panel */
    .chat-panel{background:rgba(15,15,35,.55);backdrop-filter:blur(10px);border:1px solid rgba(255,255,255,.05);border-radius:14px;overflow:hidden;grid-column:1/-1;margin-top:14px}
    .chat-tabs{display:flex;border-bottom:1px solid rgba(255,255,255,.04)}
    .chat-tab-btn{flex:1;padding:10px;text-align:center;font-weight:700;font-size:.8rem;cursor:pointer;transition:all .2s;border-bottom:2px solid transparent;color:rgba(240,240,245,.3);background:none;border-top:none;border-left:none;border-right:none;font-family:'Inter'}
    .chat-tab-btn.active{color:#a78bfa;border-bottom-color:#7c3aed;background:rgba(124,58,237,.04)}
    .chat-tab-btn:hover{color:#f0f0f5}
    .chat-content{display:none}.chat-content.active{display:block}
    .chat-messages{max-height:350px;overflow-y:auto;padding:12px 14px;display:flex;flex-direction:column;gap:10px}
    .chat-msg{display:flex;gap:10px;animation:fadeIn .3s ease}
    @keyframes fadeIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}
    .chat-avatar{width:32px;height:32px;border-radius:50%;background:linear-gradient(135deg,#7c3aed,#06b6d4);display:flex;align-items:center;justify-content:center;font-size:.7rem;font-weight:700;flex-shrink:0;color:white}
    .chat-body{flex:1;min-width:0}
    .chat-meta{display:flex;align-items:center;gap:8px;margin-bottom:3px}
    .chat-wallet{font-family:'JetBrains Mono';font-size:.7rem;color:#06b6d4;font-weight:600}
    .chat-time{font-size:.6rem;color:rgba(240,240,245,.2)}
    .chat-text{font-size:.8rem;color:rgba(240,240,245,.65);line-height:1.4;word-break:break-word}
    .chat-reactions{display:flex;gap:4px;margin-top:4px;flex-wrap:wrap}
    .chat-react-btn{padding:2px 6px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.05);border-radius:4px;font-size:.65rem;cursor:pointer;transition:all .15s;display:flex;align-items:center;gap:2px}.chat-react-btn:hover{border-color:#7c3aed;background:rgba(124,58,237,.08)}
    .chat-react-btn .react-count{font-family:'JetBrains Mono';font-weight:600;color:rgba(240,240,245,.4)}
    .chat-reply-btn{padding:2px 6px;background:none;border:1px solid rgba(255,255,255,.04);border-radius:4px;font-size:.55rem;color:rgba(240,240,245,.2);cursor:pointer;font-family:'Inter';font-weight:600}.chat-reply-btn:hover{color:#a78bfa;border-color:#7c3aed}
    .chat-reply-tag{font-size:.6rem;color:#7c3aed;margin-bottom:2px;font-weight:600}
    .chat-input-bar{display:flex;gap:8px;padding:10px 14px;border-top:1px solid rgba(255,255,255,.04);align-items:center}
    .chat-input{flex:1;padding:10px 14px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.06);border-radius:8px;color:#f0f0f5;font-family:'Inter';font-size:.8rem;outline:none;resize:none;max-height:60px}.chat-input:focus{border-color:#7c3aed}
    .chat-send-btn{padding:10px 18px;background:linear-gradient(135deg,#7c3aed,#9333ea);border:none;border-radius:8px;color:white;font-weight:700;font-size:.8rem;cursor:pointer;transition:all .2s;font-family:'Inter';white-space:nowrap}.chat-send-btn:hover{transform:scale(1.02);box-shadow:0 4px 15px rgba(124,58,237,.3)}
    .chat-send-btn:disabled{opacity:.4;cursor:not-allowed;transform:none!important}
    .chat-empty{text-align:center;padding:2rem;color:rgba(240,240,245,.15);font-size:.8rem}
    .chat-react-bar{display:flex;gap:3px;padding:0 14px 8px}
    .chat-react-pick{padding:3px 6px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.04);border-radius:4px;font-size:.75rem;cursor:pointer;transition:all .15s}.chat-react-pick:hover{transform:scale(1.2);border-color:#7c3aed}

    /* Toast */
    .toast-container{position:fixed;top:20px;right:20px;z-index:9999;display:flex;flex-direction:column;gap:8px}
    .toast{padding:12px 18px;border-radius:10px;font-size:.8rem;font-weight:600;backdrop-filter:blur(10px);animation:slideIn .3s ease;display:flex;align-items:center;gap:8px;max-width:380px}
    .toast.success{background:rgba(16,185,129,.15);border:1px solid rgba(16,185,129,.3);color:#10b981}
    .toast.error{background:rgba(239,68,68,.15);border:1px solid rgba(239,68,68,.3);color:#ef4444}
    .toast.info{background:rgba(124,58,237,.15);border:1px solid rgba(124,58,237,.3);color:#a78bfa}
    @keyframes slideIn{from{transform:translateX(100px);opacity:0}to{transform:translateX(0);opacity:1}}

    /* Demo Banner */
    .demo-banner{display:flex;align-items:center;gap:12px;padding:12px 18px;background:linear-gradient(135deg,rgba(245,158,11,.08),rgba(245,158,11,.02));border:1px solid rgba(245,158,11,.25);border-radius:12px;margin-bottom:1rem;animation:demoPulse 4s ease-in-out infinite}
    .demo-icon{font-size:1.5rem}
    .demo-text{font-size:.8rem;color:rgba(240,240,245,.6);line-height:1.5}
    .demo-text strong{color:#f59e0b}
    .demo-cta{color:#7c3aed;text-decoration:none;font-weight:700;margin-left:4px}.demo-cta:hover{text-decoration:underline}
    @keyframes demoPulse{0%,100%{border-color:rgba(245,158,11,.25)}50%{border-color:rgba(245,158,11,.45)}}

    /* KOTH Crown Banner */
    .koth-banner{display:flex;align-items:center;gap:14px;padding:14px 18px;background:linear-gradient(135deg,rgba(255,215,0,.08),rgba(255,215,0,.02));border:1px solid rgba(255,215,0,.2);border-radius:14px;margin-bottom:1rem;animation:kothGlow 3s ease-in-out infinite}
    .koth-crown{font-size:2rem;filter:drop-shadow(0 0 8px rgba(255,215,0,.4))}
    .koth-info{flex:1}
    .koth-title{font-weight:800;font-size:.85rem;color:#ffd700;text-transform:uppercase;letter-spacing:.05em}
    .koth-details{font-size:.8rem;color:rgba(240,240,245,.5);margin-top:2px}
    .koth-details span{color:#ffd700;font-family:'JetBrains Mono',monospace;font-weight:600}
    .koth-timer{background:rgba(255,215,0,.1);padding:2px 8px;border-radius:4px;font-size:.7rem;margin-left:8px}
    @keyframes kothGlow{0%,100%{border-color:rgba(255,215,0,.2)}50%{border-color:rgba(255,215,0,.4)}}

    /* Share Button */
    .share-x{background:none;cursor:pointer;font-family:'Inter',sans-serif}
    .share-x:hover{background:rgba(29,161,242,.15)!important;border-color:rgba(29,161,242,.4)!important;color:#1da1f2!important}

    @media(max-width:900px){.main-grid{grid-template-columns:1fr}.stats-bar{grid-template-columns:repeat(3,1fr)}.bottom-panels{grid-template-columns:1fr}}
    @media(max-width:600px){.stats-bar{grid-template-columns:1fr 1fr}.tk-header{flex-direction:column;align-items:flex-start}.tk-price-live{margin-left:0;text-align:left}.chart-controls{flex-direction:column}.indicator-bar{overflow-x:auto}}
    `;
}
