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

const strategyLabels = { call: 'Long call', put: 'Long put', bull: 'Bull call spread', bear: 'Bear put spread', straddle: 'Long straddle' };

function downloadCsv(name, text) {
  const url = URL.createObjectURL(new Blob([text], {type: 'text/csv;charset=utf-8'}));
  const link = Object.assign(document.createElement('a'), {href: url, download: name});
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountResearch(container, initial = {}) {
  let quotes;
  let result;
  let saved;
  container.innerHTML = `<section class="acct"><form class="acc-form acc-grid">
    <label>Historical options quotes (CSV)<input name="quotes" type="file" accept=".csv,text/csv" required></label>
    <label>Data source<input name="source" required maxlength="180" placeholder="Exchange or licensed data provider"></label>
    <label>Underlying symbol<input name="symbol" required maxlength="32" value="NIFTY"></label>
    <label>Strategy<select name="strategy">${Object.entries(strategyLabels).map(([key, label]) => `<option value="${key}">${label}</option>`).join('')}</select></label>
    <label>From<input name="from" type="date" required></label><label>To<input name="to" type="date" required></label>
    <label>Entry window (days to expiry)<input name="entryDays" type="number" value="30" min="1" required></label>
    <label>Exit at days to expiry<input name="exitDays" type="number" value="1" min="0" required></label>
    <label>Spread width (points)<input name="width" type="number" value="100" min="0" step="any" required></label>
    <label>Fees per leg and side (₹)<input name="fees" type="number" value="0" min="0" step="any" required></label>
    <label>Slippage per leg and side (points)<input name="slippage" type="number" value="0" min="0" step="any" required></label>
    <label>Stop loss (₹, zero disables)<input name="stop" type="number" value="0" min="0" step="any" required></label>
    <label>Profit target (₹, zero disables)<input name="target" type="number" value="0" min="0" step="any" required></label>
    <button type="submit">Run historical backtest</button>
  </form><p>Choose the entry and exit windows for a weekly, monthly or yearly strategy. Each trade uses one historical lot per leg. The engine buys at the ask, sells at the bid and skips incomplete observations. Upload actual quotes with dates and expiry in YYYY-MM-DD format.</p>
  <div class="acc-links"><button data-template>Download CSV template</button></div>
  <p role="status"></p><div data-results></div></section>`;
  const form = container.querySelector('form');
  for (const [key, value] of Object.entries(initial)) {
    if (key !== 'quotes' && form.elements.namedItem(key)) form.elements.namedItem(key).value = value;
  }
  const status = container.querySelector('[role=status]');
  const results = container.querySelector('[data-results]');
  container.querySelector('[data-template]').onclick = () => downloadCsv('option-quotes-template.csv', columns.join(',') + '\n');
  form.elements.quotes.onchange = async () => {
    const file = form.elements.quotes.files[0];
    quotes = undefined;
    form.elements.quotes.setCustomValidity('');
    if (!file) return;
    try {
      if (file.size > 30_000_000) throw Error('Use a CSV file under 30 MB.');
      const parsed = parseQuotes(await file.text());
      if (form.elements.quotes.files[0] !== file) return;
      quotes = parsed;
      const dates = quotes.map(row => row.date).sort();
      if (!form.elements.from.value) form.elements.from.value = dates[0];
      if (!form.elements.to.value) form.elements.to.value = dates.at(-1);
      status.textContent = number(quotes.length) + ' quote observations loaded.';
    } catch (error) {
      if (form.elements.quotes.files[0] !== file) return;
      form.elements.quotes.setCustomValidity(error.message);
      status.textContent = error.message;
    }
  };
  form.onsubmit = event => {
    event.preventDefault();
    results.replaceChildren();
    try {
      if (!quotes) throw Error('Load a historical quotes CSV first.');
      const input = Object.fromEntries(new FormData(form));
      const {symbol, strategy, source, from, to} = input;
      const config = {symbol: symbol.trim().toUpperCase(), strategy, from, to};
      if (!source.trim()) throw Error('Enter a data source.');
      for (const key of ['entryDays', 'exitDays', 'width', 'fees', 'slippage', 'stop', 'target']) config[key] = Number(input[key]);
      result = runReplay(quotes, config);
      saved = {title: config.symbol + ' · ' + strategyLabels[strategy], config, source: source.trim(), executedAt: new Date().toISOString(),
        summary: {trades: result.trades.length, wins: result.wins, losses: result.losses, winRate: result.winRate, net: result.net, drawdown: result.drawdown, profitFactor: result.profitFactor}};
      status.textContent = '';
      renderResults(result, saved);
    } catch (error) {
      status.textContent = error.message;
    }
  };

  function renderResults(data, record) {
    const metric = value => value == null ? '—' : number(value);
    const net = value => value == null ? '—' : money(value);
    const stats = [['Trades', data.trades.length], ['Wins / losses', data.wins + ' / ' + data.losses],
      ['Historical win rate', data.winRate == null ? '—' : number(data.winRate * 100) + '%'], ['Net P&L', net(data.net)],
      ['Average trade', net(data.average)], ['Maximum drawdown', net(data.drawdown)], ['Profit factor', metric(data.profitFactor)],
      ['Avg. win / loss', net(data.avgWin) + ' / ' + net(data.avgLoss)]];
    const min = Math.min(...data.equity);
    const max = Math.max(...data.equity);
    const path = data.equity.map((value, index) => (index ? 'L' : 'M') + (12 + 696 * index / Math.max(1, data.equity.length - 1)).toFixed(2) + ' ' + (140 - 124 * (value - min) / (max - min || 1)).toFixed(2)).join(' ');
    results.innerHTML = `<h2>${escapeText(record.title)}</h2><p>Source: ${escapeText(record.source)} · ${record.config.from} to ${record.config.to}</p>
      <div class="acc-stats">${stats.map(([name, value]) => `<div><strong>${value}</strong><span>${name}</span></div>`).join('')}</div>
      <h3>Equity curve</h3>${data.trades.length ? `<svg viewBox="0 0 720 156" class="equity-chart" role="img" aria-label="Cumulative realised backtest profit or loss per closed trade"><path d="${path}" fill="none" stroke="#059669" stroke-width="3"/></svg>` : '<p>No trades met the entry and exit rules with the supplied quotes.</p>'}
      <div class="acc-links"><button data-save>Save backtest summary</button><button data-csv>Export all trades</button></div>
      <h3>Trade history</h3><div class="data-scroll"><table><thead><tr><th>Entry</th><th>Exit</th><th>Expiry</th><th>Contracts</th><th>Net P&amp;L</th><th>Exit rule</th></tr></thead><tbody>${data.trades.slice(0, 250).map(t => `<tr><td>${t.entry}</td><td>${t.exit}</td><td>${t.expiry}</td><td>${escapeText(t.contract)}</td><td>${money(t.pnl)}</td><td>${t.reason}</td></tr>`).join('')}</tbody></table></div>
      ${data.trades.length > 250 ? '<p>Showing the first 250 trades. The CSV contains every trade.</p>' : ''}
      ${data.issues.length ? `<details><summary>Skipped observations (${data.issues.length})</summary><ul>${data.issues.slice(0, 100).map(issue => '<li>' + escapeText(issue) + '</li>').join('')}</ul></details>` : ''}`;
    results.querySelector('[data-save]').onclick = async () => {
      const save = window.saveRecord;
      if (!save) { status.textContent = 'Your workspace is still loading. Try again in a moment.'; return; }
      await save('backtest', record);
    };
    results.querySelector('[data-csv]').onclick = () => {
      const fields = ['entry', 'exit', 'expiry', 'contract', 'pnl', 'reason'];
      downloadCsv('tradedesign-backtest.csv', [fields.join(','), ...data.trades.map(trade => fields.map(key => trade[key]).join(','))].join('\n'));
    };
  }
}
