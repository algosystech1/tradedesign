const indices = [
  ['NIFTY', 'NIFTY 50'], ['BANKNIFTY', 'BANK NIFTY'], ['SENSEX', 'SENSEX'], ['INDIAVIX', 'INDIA VIX'],
  ['DJI', 'Dow Jones'], ['SPX', 'S&P 500'], ['IXIC', 'Nasdaq Composite'], ['FTSE', 'FTSE 100'], ['N225', 'Nikkei 225']
];
const escapeText = value => String(value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const number = value => Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const money = value => '₹' + number(value);

export async function mountMarkets(container) {
  function render(quotes = []) {
    container.innerHTML = '<div class="td-index-strip" style="display:flex;align-items:center;overflow-x:auto;gap:0;scrollbar-width:thin" role="region" aria-label="Indian and international index quotes" tabindex="0">' +
      indices.map(([id, name]) => {
        const quote = quotes.find(row => row && row.id === id);
        const updated = Date.parse(quote?.timestamp);
        const valid = quote && Number.isFinite(quote.value) && quote.value > 0 && Number.isFinite(quote.change) && Number.isFinite(quote.percent) && Number.isFinite(updated) && updated <= Date.now() + 60000;
        let details = '<span style="opacity:.65">Unavailable</span>';
        if (valid) {
          const fresh = quote.delayed === false && Date.now() - updated < 120000;
          const stamp = new Date(updated).toLocaleString('en-IN', {timeZone:'Asia/Kolkata',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
          details = '<b>' + number(quote.value) + '</b><span>' + (quote.change > 0 ? '+' : '') + number(quote.change) + ' (' + number(quote.percent) + '%)</span><span>' + (fresh ? 'Current' : 'Delayed') + ' · ' + escapeText(quote.marketStatus || 'Status unavailable') + ' · ' + stamp + ' IST</span>';
        }
        return '<div style="display:inline-flex;align-items:center;gap:.65rem;flex:0 0 auto;padding:.8rem 1.1rem;border-right:1px solid #7f909332;font:500 .8rem Inter,Arial,sans-serif;white-space:nowrap"><strong>' + name + '</strong>' + details + '</div>';
      }).join('') + '</div>';
  }
  render();
  const endpoint = window.TRADEDESIGN_CONFIG?.quoteEndpoint;
  if (!endpoint) return;
  try {
    const url = new URL(endpoint, location.origin);
    if (url.protocol !== 'https:' && url.origin !== location.origin) return;
    const response = await fetch(url, {cache:'no-store', signal:AbortSignal.timeout(7000)});
    if (!response.ok) return;
    const data = await response.json();
    if (Array.isArray(data.quotes) && container.isConnected) render(data.quotes);
  } catch { /* The unavailable state stays visible when a provider cannot respond. */ }
}

export const columns = ['date','symbol','expiry','type','strike','spot','bid','ask','lot_size'];
const isoDate = value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(value + 'T00:00:00Z');
  return Number.isFinite(parsed.valueOf()) && parsed.toISOString().slice(0,10) === value;
};
export function parseQuotes(input) {
  const lines = input.replace(/^\uFEFF/, '').trim().split(/\r?\n/);
  const headers = lines.shift().split(',').map(x => x.trim().toLowerCase());
  if (new Set(headers).size !== headers.length || columns.some(col => !headers.includes(col))) throw Error('Include these distinct CSV columns: ' + columns.join(', '));
  if (!lines.length) throw Error('The file contains a header only. Add observed historical option quotes.');
  if (lines.length > 150000) throw Error('Import up to 150,000 quote rows at a time.');
  const seen = new Set();
  const spots = new Map();
  return lines.map((line,index) => {
    const fields = line.split(',').map(x => x.trim());
    const at = ' on CSV line ' + (index + 2) + '.';
    if (fields.length !== headers.length) throw Error('Unexpected number of fields' + at);
    const row = Object.fromEntries(headers.map((h,i) => [h,fields[i]]));
    row.symbol = row.symbol.toUpperCase(); row.type = row.type.toUpperCase();
    if (!isoDate(row.date) || !isoDate(row.expiry) || row.date > row.expiry || row.date > new Date().toISOString().slice(0,10)) throw Error('Invalid observation or expiry date' + at);
    if (!/^[A-Z0-9&.-]{1,32}$/.test(row.symbol) || !['CE','PE'].includes(row.type)) throw Error('Invalid symbol or option type (CE/PE)' + at);
    for (const k of ['strike','spot','bid','ask','lot_size']) {
      if (!row[k] || !Number.isFinite(Number(row[k]))) throw Error('Invalid ' + k + at);
      row[k] = Number(row[k]);
    }
    if (row.bid < 0 || row.ask < row.bid || row.ask <= 0 || row.spot <= 0 || row.strike <= 0 || !Number.isSafeInteger(row.lot_size) || row.lot_size < 1) throw Error('Invalid price, spread or historical lot size' + at);
    const stamp = row.symbol + '|' + row.date;
    if (spots.has(stamp) && spots.get(stamp) !== row.spot) throw Error('Use synchronized spot observations for each symbol and date' + at);
    spots.set(stamp,row.spot);
    const key = [stamp,row.expiry,row.type,row.strike].join('|');
    if (seen.has(key)) throw Error('Duplicate daily contract observation' + at);
    seen.add(key);
    return row;
  });
}
const day = 86400000;
const dte = (a,b) => Math.round((Date.parse(b) - Date.parse(a)) / day);
const templates = {
  call:[['CE',1,0]], put:[['PE',1,0]], bull:[['CE',1,0],['CE',-1,1]],
  bear:[['PE',1,0],['PE',-1,-1]], straddle:[['CE',1,0],['PE',1,0]]
};
export function runReplay(rows, config) {
  const {symbol,strategy,entryDays,exitDays,width,fees,slippage,stop,target,from,to} = config;
  if (!templates[strategy] || ![entryDays,exitDays,width,fees,slippage,stop,target].every(n=>Number.isFinite(n)&&n>=0) || entryDays <= exitDays || !Number.isInteger(entryDays) || !Number.isInteger(exitDays) || (['bull','bear'].includes(strategy)&&width<=0) || !isoDate(from) || !isoDate(to) || from > to) throw Error('Check the date range, strike width and entry/exit rules.');
  const groups = new Map();
  for (const row of rows) {
    if (row.symbol !== symbol || row.date < from || row.date > to) continue;
    if (!groups.has(row.expiry)) groups.set(row.expiry,new Map());
    const dates = groups.get(row.expiry);
    if (!dates.has(row.date)) dates.set(row.date,[]);
    dates.get(row.date).push(row);
  }
  const trades = []; const issues = [];
  for (const [expiry, dates] of groups) {
    const timeline = [...dates.keys()].sort();
    const entry = timeline.find(date => dte(date,expiry) <= entryDays && dte(date,expiry) > exitDays);
    if (!entry) { issues.push(expiry + ' · no eligible entry'); continue; }
    const entryRows = dates.get(entry);
    const definition = templates[strategy];
    const candidates = entryRows.filter(r=>r.type===definition[0][0]).sort((a,b)=>Math.abs(a.strike-a.spot)-Math.abs(b.strike-b.spot)||a.strike-b.strike);
    if (!candidates.length) { issues.push(expiry + ' · missing entry quotes'); continue; }
    const legs = definition.map(([type,sign,offset])=>({sign,quote:entryRows.find(r=>r.type===type && Math.abs(r.strike-(candidates[0].strike+offset*width))<1e-8)}));
    if (legs.some(l=>!l.quote || l.quote.lot_size !== legs[0].quote.lot_size || (l.sign<0 && l.quote.bid<=slippage))) { issues.push(expiry + ' · incomplete entry or unusable bid'); continue; }
    const contract = legs.map(l=>l.quote.strike+l.quote.type).join(' / ');
    let closed = false;
    for (const date of timeline.filter(d=>d>entry)) {
      const quotes = legs.map(l=>dates.get(date).find(q=>q.strike===l.quote.strike && q.type===l.quote.type));
      if (quotes.some((q,i)=>!q || q.lot_size!==legs[i].quote.lot_size || (legs[i].sign>0 && q.bid<=slippage))) {
        issues.push(expiry + ' · missing/unusable observation or changed lot on ' + date); break;
      }
      const pnl = quotes.reduce((sum,q,i)=>{
        const {sign,quote} = legs[i];
        return sum + ((sign>0 ? q.bid-quote.ask : quote.bid-q.ask) - 2*slippage)*quote.lot_size - 2*fees;
      },0);
      const reason = stop && pnl <= -stop ? 'Stop' : target && pnl >= target ? 'Target' : dte(date,expiry)<=exitDays ? 'Scheduled' : '';
      if (reason) { trades.push({expiry,entry,exit:date,contract,pnl,reason}); closed=true; break; }
    }
    if (!closed && !issues.some(s=>s.startsWith(expiry))) issues.push(expiry + ' · no observed exit');
  }
  trades.sort((a,b)=>a.exit.localeCompare(b.exit)||a.expiry.localeCompare(b.expiry));
  let sum=0,peak=0,drawdown=0,profit=0,loss=0,wins=0,losses=0;
  const equity=[0];
  trades.forEach(t=>{
    sum+=t.pnl; peak=Math.max(peak,sum); drawdown=Math.max(drawdown,peak-sum); equity.push(sum);
    if(t.pnl>0){wins++;profit+=t.pnl;} else if(t.pnl<0){losses++;loss-=t.pnl;}
  });
  return {trades,issues,equity,net:sum,wins,losses,winRate:trades.length?wins/trades.length:null,drawdown,profitFactor:loss?profit/loss:null,average:trades.length?sum/trades.length:null,avgWin:wins?profit/wins:null,avgLoss:losses?-loss/losses:null};
}
