// ============================================================
// Trade Page Client JS v6.0 — Pro Trading Terminal
// Indicators: MA, EMA, Bollinger Bands, RSI, Volume
// ============================================================

export function getTradePageScript(mintAddress, symbol, graduated) {
  const SYM = symbol;
  return `
    const MINT = '${mintAddress}';
    const SYM = '${SYM}';
    const HOST = location.origin;
    const WS_URL = (location.protocol==='https:'?'wss://':'ws://') + location.host;
    let walletPubkey = null;
    let currentInterval = 60000;
    let slippage = 1;
    let candleSeries, areaSeries, volumeSeries, tvChart;
    let rsiChart, rsiSeries, rsiUpperLine, rsiLowerLine;
    let maSeries = {}, emaSeries = {}, bbUpper, bbLower, bbMiddle;
    let rawCandles = [];

    // ========== Indicator State ==========
    const indicators = {
      ma7: { on: false, color: '#f59e0b', period: 7 },
      ma25: { on: false, color: '#3b82f6', period: 25 },
      ma99: { on: false, color: '#ec4899', period: 99 },
      ema12: { on: false, color: '#06b6d4', period: 12 },
      ema26: { on: false, color: '#8b5cf6', period: 26 },
      bb: { on: false, period: 20, stdDev: 2 },
      rsi: { on: false, period: 14 },
      vol: { on: true }
    };

    // ========== Indicator Math ==========
    function calcMA(data, period) {
      const result = [];
      for (let i = 0; i < data.length; i++) {
        if (i < period - 1) continue;
        let sum = 0;
        for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
        result.push({ time: data[i].time, value: sum / period });
      }
      return result;
    }

    function calcEMA(data, period) {
      const result = [];
      const k = 2 / (period + 1);
      let ema = data[0]?.close || 0;
      for (let i = 0; i < data.length; i++) {
        ema = data[i].close * k + ema * (1 - k);
        if (i >= period - 1) result.push({ time: data[i].time, value: ema });
      }
      return result;
    }

    function calcBB(data, period, stdDev) {
      const upper = [], lower = [], middle = [];
      for (let i = period - 1; i < data.length; i++) {
        let sum = 0;
        for (let j = i - period + 1; j <= i; j++) sum += data[j].close;
        const ma = sum / period;
        let variance = 0;
        for (let j = i - period + 1; j <= i; j++) variance += Math.pow(data[j].close - ma, 2);
        const std = Math.sqrt(variance / period);
        middle.push({ time: data[i].time, value: ma });
        upper.push({ time: data[i].time, value: ma + stdDev * std });
        lower.push({ time: data[i].time, value: ma - stdDev * std });
      }
      return { upper, lower, middle };
    }

    function calcRSI(data, period) {
      const result = [];
      if (data.length < period + 1) return result;
      let gainSum = 0, lossSum = 0;
      for (let i = 1; i <= period; i++) {
        const d = data[i].close - data[i - 1].close;
        if (d > 0) gainSum += d; else lossSum += Math.abs(d);
      }
      let avgGain = gainSum / period;
      let avgLoss = lossSum / period;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      result.push({ time: data[period].time, value: 100 - 100 / (1 + rs) });
      for (let i = period + 1; i < data.length; i++) {
        const d = data[i].close - data[i - 1].close;
        avgGain = (avgGain * (period - 1) + Math.max(d, 0)) / period;
        avgLoss = (avgLoss * (period - 1) + Math.max(-d, 0)) / period;
        const rs2 = avgLoss === 0 ? 100 : avgGain / avgLoss;
        result.push({ time: data[i].time, value: 100 - 100 / (1 + rs2) });
      }
      return result;
    }

    // ========== TradingView Chart Init ==========
    function initChart() {
      const el = document.getElementById('tvChart');
      tvChart = LightweightCharts.createChart(el, {
        width: el.clientWidth, height: 400,
        layout: { background:{type:'solid',color:'transparent'}, textColor:'rgba(240,240,245,0.4)', fontSize:11, fontFamily:"'JetBrains Mono',monospace" },
        grid: { vertLines:{color:'rgba(255,255,255,0.02)'}, horzLines:{color:'rgba(255,255,255,0.02)'} },
        crosshair: { mode: LightweightCharts.CrosshairMode.Normal, vertLine:{color:'rgba(124,58,237,0.3)',width:1,style:2}, horzLine:{color:'rgba(124,58,237,0.3)',width:1,style:2} },
        rightPriceScale: { borderColor:'rgba(255,255,255,0.04)', scaleMargins:{top:0.1,bottom:0.2} },
        timeScale: { borderColor:'rgba(255,255,255,0.04)', timeVisible:true, secondsVisible:false },
        handleScroll:true, handleScale:true
      });

      candleSeries = tvChart.addCandlestickSeries({ upColor:'#10b981', downColor:'#ef4444', borderUpColor:'#10b981', borderDownColor:'#ef4444', wickUpColor:'#10b981', wickDownColor:'#ef4444' });
      areaSeries = tvChart.addAreaSeries({ lineColor:'#7c3aed', topColor:'rgba(124,58,237,0.3)', bottomColor:'rgba(124,58,237,0.02)', lineWidth:2, visible:false });

      // Volume histogram on main chart
      volumeSeries = tvChart.addHistogramSeries({
        priceFormat:{type:'volume'}, priceScaleId:'vol',
        scaleMargins:{top:0.85,bottom:0}
      });
      tvChart.priceScale('vol').applyOptions({ scaleMargins:{top:0.85,bottom:0} });

      // MA lines (hidden by default)
      ['ma7','ma25','ma99'].forEach(k => {
        maSeries[k] = tvChart.addLineSeries({ color: indicators[k].color, lineWidth:1, visible:false, priceLineVisible:false, lastValueVisible:false });
      });
      ['ema12','ema26'].forEach(k => {
        emaSeries[k] = tvChart.addLineSeries({ color: indicators[k].color, lineWidth:1, lineStyle:2, visible:false, priceLineVisible:false, lastValueVisible:false });
      });

      // Bollinger Bands
      bbUpper = tvChart.addLineSeries({ color:'rgba(251,191,36,0.4)', lineWidth:1, visible:false, priceLineVisible:false, lastValueVisible:false });
      bbLower = tvChart.addLineSeries({ color:'rgba(251,191,36,0.4)', lineWidth:1, visible:false, priceLineVisible:false, lastValueVisible:false });
      bbMiddle = tvChart.addLineSeries({ color:'rgba(251,191,36,0.6)', lineWidth:1, lineStyle:2, visible:false, priceLineVisible:false, lastValueVisible:false });

      // RSI sub-chart
      initRSI();

      // Crosshair data
      tvChart.subscribeCrosshairMove(param => {
        if (!param.time || !param.seriesData) return;
        const cd = param.seriesData.get(candleSeries);
        if (!cd) return;
        const el = document.getElementById('crosshairInfo');
        if (!el) return;
        const dir = cd.close >= cd.open ? 'up' : 'down';
        el.innerHTML = '<span class="chi-item"><span class="chi-label">O</span><span class="chi-val '+dir+'">'+fmtP(cd.open)+'</span></span>'
          +'<span class="chi-item"><span class="chi-label">H</span><span class="chi-val '+dir+'">'+fmtP(cd.high)+'</span></span>'
          +'<span class="chi-item"><span class="chi-label">L</span><span class="chi-val '+dir+'">'+fmtP(cd.low)+'</span></span>'
          +'<span class="chi-item"><span class="chi-label">C</span><span class="chi-val '+dir+'">'+fmtP(cd.close)+'</span></span>';
      });

      loadCandles();
      new ResizeObserver(() => {
        tvChart.applyOptions({width:el.clientWidth});
        if(rsiChart) rsiChart.applyOptions({width:el.clientWidth});
      }).observe(el);
    }

    function fmtP(v) { return v < 0.0001 ? v.toExponential(3) : v.toFixed(8); }

    function initRSI() {
      const el = document.getElementById('rsiChart');
      if (!el) return;
      rsiChart = LightweightCharts.createChart(el, {
        width: el.clientWidth, height: 100,
        layout: { background:{type:'solid',color:'transparent'}, textColor:'rgba(240,240,245,0.3)', fontSize:10, fontFamily:"'JetBrains Mono',monospace" },
        grid: { vertLines:{color:'rgba(255,255,255,0.01)'}, horzLines:{color:'rgba(255,255,255,0.02)'} },
        rightPriceScale: { borderColor:'rgba(255,255,255,0.03)', scaleMargins:{top:0.05,bottom:0.05} },
        timeScale: { visible:false },
        handleScroll:false, handleScale:false,
        crosshair: { mode: LightweightCharts.CrosshairMode.Hidden }
      });
      rsiSeries = rsiChart.addLineSeries({ color:'#a78bfa', lineWidth:1.5, priceLineVisible:false, lastValueVisible:true });
      rsiUpperLine = rsiChart.addLineSeries({ color:'rgba(239,68,68,0.2)', lineWidth:1, lineStyle:2, priceLineVisible:false, lastValueVisible:false });
      rsiLowerLine = rsiChart.addLineSeries({ color:'rgba(16,185,129,0.2)', lineWidth:1, lineStyle:2, priceLineVisible:false, lastValueVisible:false });
      el.style.display = 'none';
    }

    // ========== Load & Update Data ==========
    async function loadCandles() {
      try {
        const r = await fetch(HOST+'/api/trade/'+MINT+'/ohlc?interval='+currentInterval);
        const c = await r.json();
        if(!c.length) return;
        rawCandles = c;
        candleSeries.setData(c);
        areaSeries.setData(c.map(x=>({time:x.time,value:x.close})));

        // Volume
        const volData = c.map(x => ({
          time: x.time, value: x.volume || 0,
          color: x.close >= x.open ? 'rgba(16,185,129,0.3)' : 'rgba(239,68,68,0.3)'
        }));
        volumeSeries.setData(volData);

        updateIndicators();
        tvChart.timeScale().fitContent();
      } catch(err){}
    }

    function updateIndicators() {
      const c = rawCandles;
      if (!c.length) return;

      // MA
      ['ma7','ma25','ma99'].forEach(k => {
        if (indicators[k].on) {
          maSeries[k].setData(calcMA(c, indicators[k].period));
          maSeries[k].applyOptions({visible:true});
        } else { maSeries[k].applyOptions({visible:false}); }
      });

      // EMA
      ['ema12','ema26'].forEach(k => {
        if (indicators[k].on) {
          emaSeries[k].setData(calcEMA(c, indicators[k].period));
          emaSeries[k].applyOptions({visible:true});
        } else { emaSeries[k].applyOptions({visible:false}); }
      });

      // Bollinger Bands
      if (indicators.bb.on) {
        const bb = calcBB(c, indicators.bb.period, indicators.bb.stdDev);
        bbUpper.setData(bb.upper); bbLower.setData(bb.lower); bbMiddle.setData(bb.middle);
        bbUpper.applyOptions({visible:true}); bbLower.applyOptions({visible:true}); bbMiddle.applyOptions({visible:true});
      } else {
        bbUpper.applyOptions({visible:false}); bbLower.applyOptions({visible:false}); bbMiddle.applyOptions({visible:false});
      }

      // RSI
      const rsiEl = document.getElementById('rsiChart');
      if (indicators.rsi.on && rsiSeries) {
        const rsiData = calcRSI(c, indicators.rsi.period);
        rsiSeries.setData(rsiData);
        if (rsiData.length > 0) {
          const lines70 = rsiData.map(d => ({time:d.time, value:70}));
          const lines30 = rsiData.map(d => ({time:d.time, value:30}));
          rsiUpperLine.setData(lines70);
          rsiLowerLine.setData(lines30);
        }
        if (rsiEl) rsiEl.style.display = 'block';
        if (rsiChart) rsiChart.timeScale().fitContent();
      } else {
        if (rsiEl) rsiEl.style.display = 'none';
      }

      // Volume visibility
      volumeSeries.applyOptions({ visible: indicators.vol.on });
    }

    function toggleIndicator(key) {
      indicators[key].on = !indicators[key].on;
      const chip = document.getElementById('ind-'+key);
      if (chip) chip.classList.toggle('active', indicators[key].on);
      updateIndicators();
    }

    // ========== Chart Controls ==========
    function setChartInterval(ms) {
      currentInterval = ms;
      document.querySelectorAll('.chart-tab').forEach(b=>b.classList.remove('active'));
      const id={60000:'int-1m',300000:'int-5m',900000:'int-15m',3600000:'int-1h'}[ms];
      if(id) document.getElementById(id).classList.add('active');
      loadCandles();
    }

    function setChartType(type) {
      document.querySelectorAll('.chart-tool-btn[data-ct]').forEach(b=>b.classList.remove('active'));
      const el = document.querySelector('.chart-tool-btn[data-ct="'+type+'"]');
      if(el) el.classList.add('active');
      candleSeries.applyOptions({visible:type==='candle'});
      areaSeries.applyOptions({visible:type==='area'});
    }

    function toggleFullscreen() {
      const panel = document.querySelector('.chart-panel');
      panel.classList.toggle('fullscreen');
      const isFS = panel.classList.contains('fullscreen');
      document.getElementById('fsBtn').textContent = isFS ? '\\u2716' : '\\u26F6';
      setTimeout(() => {
        tvChart.applyOptions({width: document.getElementById('tvChart').clientWidth});
        if(rsiChart) rsiChart.applyOptions({width: document.getElementById('rsiChart').clientWidth});
      }, 100);
    }

    // ========== Depth Chart ==========
    function drawDepthChart() {
      const canvas = document.getElementById('depthCanvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.clientWidth;
      const H = canvas.clientHeight;
      canvas.width = W * 2; canvas.height = H * 2;
      ctx.scale(2, 2);
      ctx.clearRect(0, 0, W, H);

      // Simulate bonding curve depth
      const steps = 50;
      const midX = W / 2;
      const maxY = H - 20;

      // Buy side (left, green)
      ctx.beginPath();
      ctx.moveTo(0, 10);
      for (let i = 0; i <= steps; i++) {
        const x = (i / steps) * midX;
        const depth = Math.pow(1 - i / steps, 0.5) * maxY * 0.8;
        ctx.lineTo(x, maxY - depth);
      }
      ctx.lineTo(midX, maxY);
      ctx.lineTo(0, maxY);
      ctx.closePath();
      const gBuy = ctx.createLinearGradient(0, 0, midX, 0);
      gBuy.addColorStop(0, 'rgba(16,185,129,0.25)');
      gBuy.addColorStop(1, 'rgba(16,185,129,0.05)');
      ctx.fillStyle = gBuy; ctx.fill();
      ctx.strokeStyle = 'rgba(16,185,129,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();

      // Sell side (right, red)
      ctx.beginPath();
      ctx.moveTo(W, 10);
      for (let i = 0; i <= steps; i++) {
        const x = W - (i / steps) * midX;
        const depth = Math.pow(1 - i / steps, 0.5) * maxY * 0.8;
        ctx.lineTo(x, maxY - depth);
      }
      ctx.lineTo(midX, maxY);
      ctx.lineTo(W, maxY);
      ctx.closePath();
      const gSell = ctx.createLinearGradient(W, 0, midX, 0);
      gSell.addColorStop(0, 'rgba(239,68,68,0.25)');
      gSell.addColorStop(1, 'rgba(239,68,68,0.05)');
      ctx.fillStyle = gSell; ctx.fill();
      ctx.strokeStyle = 'rgba(239,68,68,0.5)'; ctx.lineWidth = 1.5; ctx.stroke();

      // Center line
      ctx.beginPath();
      ctx.moveTo(midX, 5); ctx.lineTo(midX, maxY);
      ctx.strokeStyle = 'rgba(124,58,237,0.4)'; ctx.lineWidth = 1; ctx.setLineDash([4,4]); ctx.stroke(); ctx.setLineDash([]);

      // Labels
      ctx.font = "600 10px 'JetBrains Mono'";
      ctx.fillStyle = 'rgba(16,185,129,0.6)'; ctx.textAlign = 'left'; ctx.fillText('BIDS', 10, maxY + 14);
      ctx.fillStyle = 'rgba(239,68,68,0.6)'; ctx.textAlign = 'right'; ctx.fillText('ASKS', W - 10, maxY + 14);
      ctx.fillStyle = 'rgba(124,58,237,0.5)'; ctx.textAlign = 'center'; ctx.fillText('PRICE', midX, maxY + 14);
    }

    // ========== Slippage ==========
    function setSlippage(val) {
      slippage = val;
      document.querySelectorAll('.slip-btn').forEach(b => b.classList.remove('active'));
      const el = document.querySelector('.slip-btn[data-slip="'+val+'"]');
      if (el) el.classList.add('active');
      document.getElementById('slipCustom').value = '';
    }

    function setCustomSlippage() {
      const v = parseFloat(document.getElementById('slipCustom').value);
      if (v > 0 && v <= 50) {
        slippage = v;
        document.querySelectorAll('.slip-btn').forEach(b => b.classList.remove('active'));
      }
    }

    // ========== WebSocket ==========
    let ws;
    function connectWS() {
      ws = new WebSocket(WS_URL+'/?mint='+MINT);
      ws.onopen = ()=>{ document.getElementById('wsStatus').textContent='\\u26A1 Live'; document.getElementById('wsStatus').style.color='#10b981'; };
      ws.onclose = ()=>{ document.getElementById('wsStatus').textContent='Reconnecting...'; document.getElementById('wsStatus').style.color='#ef4444'; setTimeout(connectWS,3000); };
      ws.onerror = ()=>ws.close();
      ws.onmessage = (evt)=>{
        try{
          const m=JSON.parse(evt.data);
          if(m.type==='trade') handleLiveTrade(m.data,m.state);
          if(m.type==='state') updateUI(m.data);
          if(m.type==='comment') renderComment(m.data, true);
          if(m.type==='reaction') updateReaction(m.commentId, m.reactions);
        }catch(e){}
      };
    }

    function handleLiveTrade(trade,state) {
      playSound(trade.type);
      if(state) updateUI(state);
      const tbody=document.getElementById('feedBody');
      const row=document.createElement('tr');
      row.className=trade.type+' flash-'+trade.type;
      row.innerHTML='<td>'+(trade.type==='buy'?'\\u{1F7E2} Buy':'\\u{1F534} Sell')+'</td><td>'+trade.solAmount.toFixed(4)+'</td><td>'+Number(trade.tokenAmount).toLocaleString()+'</td><td>'+(trade.price<0.0001?trade.price.toExponential(2):trade.price.toFixed(8))+'</td><td>'+trade.trader.slice(0,4)+'...'+trade.trader.slice(-4)+'</td><td>'+new Date(trade.timestamp).toLocaleTimeString()+'</td>';
      tbody.insertBefore(row,tbody.firstChild);
      if(tbody.children.length>50) tbody.removeChild(tbody.lastChild);
      loadCandles();
      showToast((trade.type==='buy'?'\\u{1F7E2}':'\\u{1F534}')+' '+trade.trader.slice(0,6)+' '+trade.type+' '+trade.solAmount.toFixed(2)+' SOL', trade.type==='buy'?'success':'error');
    }

    function updateUI(s) {
      const p=s.currentPrice;
      document.getElementById('livePrice').textContent=p<0.0001?p.toExponential(4):p.toFixed(8);
      document.getElementById('liveMcap').textContent=s.marketCapSOL.toFixed(2)+' SOL';
      document.getElementById('liveVol').textContent=s.volume24h.toFixed(2)+' SOL';
      document.getElementById('liveTrades').textContent=s.tradeCount;
      document.getElementById('liveHolders').textContent=s.holderCount;
      const pr=s.progressPct.toFixed(1);
      document.getElementById('liveProgress').textContent=pr+'%';
      document.getElementById('gradFill').style.width=pr+'%';
      // Update 24h change
      const chg = document.getElementById('liveChange');
      if (chg && s.priceChange24h !== undefined) {
        const pct = s.priceChange24h.toFixed(1);
        chg.textContent = (pct >= 0 ? '+' : '') + pct + '%';
        chg.className = 'stat-value ' + (pct >= 0 ? 'green' : 'red');
      }
    }

    // ========== Sound ==========
    const AC=window.AudioContext||window.webkitAudioContext;
    let actx;
    function playSound(type){
      try{
        if(!actx) actx=new AC();
        const o=actx.createOscillator(),g=actx.createGain();
        o.connect(g);g.connect(actx.destination);o.type='sine';
        if(type==='buy'){o.frequency.setValueAtTime(880,actx.currentTime);o.frequency.linearRampToValueAtTime(1320,actx.currentTime+0.1);}
        else{o.frequency.setValueAtTime(660,actx.currentTime);o.frequency.linearRampToValueAtTime(330,actx.currentTime+0.1);}
        g.gain.setValueAtTime(0.06,actx.currentTime);g.gain.exponentialRampToValueAtTime(0.001,actx.currentTime+0.15);
        o.start();o.stop(actx.currentTime+0.15);
      }catch(e){}
    }

    // ========== Phantom Wallet ==========
    async function connectWallet() {
      const btn=document.getElementById('walletBtn');
      if(walletPubkey){walletPubkey=null;btn.textContent='\\u{1F47B} Connect Phantom';btn.classList.remove('connected');document.getElementById('walletAddr').textContent='';document.getElementById('walletBal').textContent='';return;}
      if(!window.solana?.isPhantom){showToast('\\u{1F47B} Install Phantom at phantom.app','error');window.open('https://phantom.app','_blank');return;}
      try{
        const resp=await window.solana.connect();
        walletPubkey=resp.publicKey.toString();
        btn.textContent='\\u{1F7E2} '+walletPubkey.slice(0,4)+'...'+walletPubkey.slice(-4);
        btn.classList.add('connected');
        document.getElementById('walletAddr').textContent=walletPubkey.slice(0,8)+'...'+walletPubkey.slice(-8);
        showToast('\\u{1F47B} Connected: '+walletPubkey.slice(0,6)+'...','success');
      }catch(err){showToast('\\u274C '+err.message,'error');}
    }

    // ========== Trading ==========
    function switchTab(t){
      document.getElementById('buyTab').classList.toggle('active',t==='buy');
      document.getElementById('sellTab').classList.toggle('active',t==='sell');
      document.getElementById('buyForm').classList.toggle('hidden',t!=='buy');
      document.getElementById('sellForm').classList.toggle('hidden',t!=='sell');
    }
    function setAmt(t,v){
      if(t==='buy') document.getElementById('buyAmtInput').value=v;
      else document.getElementById('sellAmtInput').value=v;
      updatePreview(t);
    }
    let pt;
    function updatePreview(t){clearTimeout(pt);pt=setTimeout(()=>fetchPreview(t),200);}

    async function fetchPreview(type){
      try{
        if(type==='buy'){
          const a=document.getElementById('buyAmtInput').value;
          if(!a||a<=0)return;
          const r=await fetch(HOST+'/api/trade/'+MINT+'/buy-quote?amount='+a);
          const q=await r.json();
          if(q.error){document.getElementById('buyTokensOut').textContent=q.error;return;}
          document.getElementById('buyTokensOut').textContent=Number(q.tokensOut).toLocaleString()+' $'+SYM;
          document.getElementById('buyImpact').textContent=q.priceImpact+'%';
          document.getElementById('buyImpact').className='preview-value '+(parseFloat(q.priceImpact)>5?'red':'green');
          document.getElementById('buyFee').textContent=q.fee.toFixed(4)+' SOL';
        }else{
          const a=document.getElementById('sellAmtInput').value;
          if(!a||a<=0)return;
          const r=await fetch(HOST+'/api/trade/'+MINT+'/sell-quote?amount='+a);
          const q=await r.json();
          if(q.error){document.getElementById('sellSolOut').textContent=q.error;return;}
          document.getElementById('sellSolOut').textContent=q.solOut.toFixed(6)+' SOL';
          document.getElementById('sellImpact').textContent=q.priceImpact+'%';
          document.getElementById('sellImpact').className='preview-value red';
          document.getElementById('sellFee').textContent=q.fee.toFixed(6)+' SOL';
        }
      }catch(e){}
    }

    async function executeTrade(type){
      const addr=walletPubkey||'anon_'+Math.random().toString(36).slice(2,8);
      try{
        if(type==='buy'){
          const amt=parseFloat(document.getElementById('buyAmtInput').value);
          if(!amt||amt<=0){showToast('\\u26A0 Enter SOL amount','error');return;}
          const btn=document.getElementById('buyBtn');btn.disabled=true;btn.textContent='Processing...';
          const r=await fetch(HOST+'/api/trade/'+MINT+'/buy',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({solAmount:amt,buyer:addr,signature:'web-'+Date.now(),slippage:slippage})});
          const d=await r.json();
          if(d.error) showToast('\\u274C '+d.error,'error');
          else{showToast('\\u{1F680} Bought '+Number(d.tokensReceived).toLocaleString()+' tokens!','success');document.getElementById('buyAmtInput').value='';}
          btn.disabled=false;btn.textContent='\\u{1F680} BUY $'+SYM;
        }else{
          const amt=parseInt(document.getElementById('sellAmtInput').value);
          if(!amt||amt<=0){showToast('\\u26A0 Enter token amount','error');return;}
          const btn=document.getElementById('sellBtn');btn.disabled=true;btn.textContent='Processing...';
          const r=await fetch(HOST+'/api/trade/'+MINT+'/sell',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tokenAmount:amt,seller:addr,signature:'web-'+Date.now(),slippage:slippage})});
          const d=await r.json();
          if(d.error) showToast('\\u274C '+d.error,'error');
          else{showToast('\\u{1F4B0} Sold for '+d.solReceived.toFixed(6)+' SOL!','success');document.getElementById('sellAmtInput').value='';}
          btn.disabled=false;btn.textContent='\\u{1F4B0} SELL $'+SYM;
        }
      }catch(err){showToast('\\u274C '+err.message,'error');}
    }

    // ========== Toast ==========
    function showToast(msg,type){
      const c=document.getElementById('toasts'),t=document.createElement('div');
      t.className='toast '+type;t.textContent=msg;c.appendChild(t);
      setTimeout(()=>{t.style.opacity='0';t.style.transform='translateX(100px)';t.style.transition='all .3s';setTimeout(()=>t.remove(),300);},4000);
    }

    // ========== Chat / Comments ==========
    let replyingTo = null;
    const REACTIONS = ['\u{1F680}','\u{1F525}','\u{1F48E}','\u{1F5D1}','\u{1F602}','\u{1F480}','\u{1F4C8}','\u{1F4C9}'];

    async function loadComments(page = 1) {
      try {
        const r = await fetch(HOST+'/api/trade/'+MINT+'/comments?page='+page+'&limit=50');
        const d = await r.json();
        const container = document.getElementById('chatMessages');
        if (!d.comments || d.comments.length === 0) {
          container.innerHTML = '<div class="chat-empty">No comments yet. Be the first! \u{1F4AC}</div>';
          return;
        }
        container.innerHTML = '';
        d.comments.forEach(c => renderComment(c, false));
        const counter = document.getElementById('chatCount');
        if (counter) counter.textContent = d.total;
      } catch(e) {}
    }

    function renderComment(comment, prepend) {
      const container = document.getElementById('chatMessages');
      if (!container) return;
      // Remove empty message
      const empty = container.querySelector('.chat-empty');
      if (empty) empty.remove();

      const el = document.createElement('div');
      el.className = 'chat-msg';
      el.id = 'comment-' + comment.id;
      const avatar = comment.wallet.slice(0, 2).toUpperCase();
      const reactions = Object.entries(comment.reactions || {}).map(([emoji, count]) =>
        '<button class="chat-react-btn" onclick="reactToComment(\''+comment.id+'\',\''+emoji+'\')">'+emoji+' <span class="react-count">'+count+'</span></button>'
      ).join('');

      el.innerHTML = '<div class="chat-avatar">'+avatar+'</div>'
        +'<div class="chat-body">'
        +'<div class="chat-meta"><span class="chat-wallet">'+comment.wallet.slice(0,6)+'...'+comment.wallet.slice(-4)+'</span><span class="chat-time">'+new Date(comment.timestamp).toLocaleTimeString()+'</span></div>'
        +(comment.replyTo ? '<div class="chat-reply-tag">\u21B3 reply</div>' : '')
        +'<div class="chat-text">'+comment.text+'</div>'
        +'<div class="chat-reactions">'+reactions
        +' <button class="chat-reply-btn" onclick="setReply(\''+comment.id+'\',\''+comment.wallet.slice(0,6)+'\')">↳ Reply</button>'
        +'</div></div>';

      if (prepend) container.insertBefore(el, container.firstChild);
      else container.appendChild(el);
    }

    function updateReaction(commentId, reactions) {
      const el = document.getElementById('comment-' + commentId);
      if (!el) return;
      const reactDiv = el.querySelector('.chat-reactions');
      if (!reactDiv) return;
      const replyBtn = reactDiv.querySelector('.chat-reply-btn');
      const html = Object.entries(reactions || {}).map(([emoji, count]) =>
        '<button class="chat-react-btn" onclick="reactToComment(\''+commentId+'\',\''+emoji+'\')">'+emoji+' <span class="react-count">'+count+'</span></button>'
      ).join('');
      reactDiv.innerHTML = html + (replyBtn ? replyBtn.outerHTML : '');
    }

    async function postComment() {
      const input = document.getElementById('chatInput');
      const text = input.value.trim();
      if (!text) return;
      const wallet = walletPubkey || 'anon_' + Math.random().toString(36).slice(2, 8);
      const sendBtn = document.getElementById('chatSendBtn');
      sendBtn.disabled = true;
      try {
        const r = await fetch(HOST+'/api/trade/'+MINT+'/comment', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ wallet, text, replyTo: replyingTo })
        });
        const d = await r.json();
        if (d.error) showToast('\u274C ' + d.error, 'error');
        else { input.value = ''; replyingTo = null; updateReplyUI(); }
      } catch(e) { showToast('\u274C Failed to post', 'error'); }
      sendBtn.disabled = false;
    }

    async function reactToComment(commentId, emoji) {
      const wallet = walletPubkey || 'anon';
      try {
        await fetch(HOST+'/api/trade/'+MINT+'/comment/'+commentId+'/react', {
          method: 'POST', headers: {'Content-Type':'application/json'},
          body: JSON.stringify({ wallet, emoji })
        });
      } catch(e) {}
    }

    function setReply(id, name) {
      replyingTo = id;
      updateReplyUI();
      document.getElementById('chatInput').focus();
    }

    function updateReplyUI() {
      const input = document.getElementById('chatInput');
      if (replyingTo) input.placeholder = '\u21B3 Replying... (ESC to cancel)';
      else input.placeholder = 'Type a message...';
    }

    function switchChatTab(tab) {
      document.querySelectorAll('.chat-tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.chat-content').forEach(c => c.classList.remove('active'));
      document.querySelector('.chat-tab-btn[data-tab="'+tab+'"]').classList.add('active');
      document.getElementById('chatTab-'+tab).classList.add('active');
    }

    function handleChatKey(e) {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); postComment(); }
      if (e.key === 'Escape') { replyingTo = null; updateReplyUI(); }
    }

    // ========== Init ==========
    initChart();
    connectWS();
    setTimeout(drawDepthChart, 500);
    setTimeout(() => loadComments(), 800);
    window.addEventListener('resize', () => setTimeout(drawDepthChart, 100));

    // Expose to global
    window.setChartInterval = setChartInterval;
    window.setChartType = setChartType;
    window.toggleFullscreen = toggleFullscreen;
    window.toggleIndicator = toggleIndicator;
    window.setSlippage = setSlippage;
    window.setCustomSlippage = setCustomSlippage;
    window.connectWallet = connectWallet;
    window.switchTab = switchTab;
    window.setAmt = setAmt;
    window.updatePreview = updatePreview;
    window.executeTrade = executeTrade;
    window.postComment = postComment;
    window.reactToComment = reactToComment;
    window.setReply = setReply;
    window.switchChatTab = switchChatTab;
    window.handleChatKey = handleChatKey;
    window.loadComments = loadComments;

    // ========================================
    // KOTH Crown Banner
    // ========================================
    async function loadKOTH() {
      try {
        const r = await fetch('/api/trade/' + MINT + '/king');
        if (!r.ok) return;
        const data = await r.json();
        if (!data.king) return;
        const banner = document.getElementById('kothBanner');
        banner.style.display = 'flex';
        document.getElementById('kothWallet').textContent = data.king.wallet.slice(0,4) + '...' + data.king.wallet.slice(-4);
        document.getElementById('kothAmount').textContent = data.king.amount.toFixed(2);
        // Countdown timer
        const expiry = data.king.timestamp + 3600000;
        function updateTimer() {
          const left = Math.max(0, expiry - Date.now());
          if (left <= 0) { banner.style.display = 'none'; return; }
          const m = Math.floor(left/60000);
          const s = Math.floor((left%60000)/1000);
          document.getElementById('kothTimer').textContent = m + ':' + String(s).padStart(2,'0');
          setTimeout(updateTimer, 1000);
        }
        updateTimer();
      } catch(e) { /* ignore */ }
    }
    setTimeout(loadKOTH, 500);

    // ========================================
    // Share on X (Twitter)
    // ========================================
    function shareOnX() {
      const price = document.getElementById('livePrice')?.textContent || '?';
      const mcap = document.getElementById('liveMcap')?.textContent || '?';
      const url = window.location.href;
      const text = '\ud83d\ude80 Trading $' + SYM + ' on @LaunchPadExpress!' + String.fromCharCode(10) + String.fromCharCode(10) +
        '\ud83d\udcb0 Price: ' + price + ' SOL' + String.fromCharCode(10) +
        '\ud83d\udcca MCap: ' + mcap + String.fromCharCode(10) + String.fromCharCode(10) +
        'Trade now \ud83d\udc49 ' + url + String.fromCharCode(10) + String.fromCharCode(10) +
        '#Solana #DeFi #Memecoin #LaunchPad';
      window.open('https://twitter.com/intent/tweet?text=' + encodeURIComponent(text), '_blank', 'width=550,height=450');
    }
    window.shareOnX = shareOnX;
    window.loadKOTH = loadKOTH;
    `;
}
