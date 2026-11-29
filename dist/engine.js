/** European, cash-settled model. Rates, dividends and IV are annual decimal fractions. */
export function normal(x) {
  const a = Math.abs(x), t = 1 / (1 + 0.2316419 * a);
  const tail = Math.exp(-a*a/2) / Math.sqrt(2*Math.PI) * t * (0.31938153 + t*(-0.356563782 + t*(1.781477937 + t*(-1.821255978 + t*1.330274429))));
  return x < 0 ? tail : 1-tail;
}
export function price(type, spot, strike, years, vol, rate, dividend=0) {
  if (type==='Stock') return spot;
  const sign=type==='Call'?1:-1;
  if(years<=0) return Math.max(sign*(spot-strike),0);
  const stockPV=spot*Math.exp(-dividend*years), strikePV=strike*Math.exp(-rate*years);
  if(!vol || !spot) return Math.max(sign*(stockPV-strikePV),0);
  const sd=vol*Math.sqrt(years), d1=(Math.log(stockPV/strikePV)+sd*sd/2)/sd;
  return sign*(stockPV*normal(sign*d1)-strikePV*normal(sign*(d1-sd)));
}
export function payoff(cfg, spot, elapsed=cfg.days, volatility=cfg.vol) {
  return cfg.legs.reduce((sum,leg)=>sum+(leg.side==='Buy'?1:-1)*leg.lots*cfg.size*(price(leg.type,spot,leg.strike,Math.max(0,(leg.days??cfg.days)-elapsed)/365,volatility,cfg.rate,cfg.dividend)-leg.premium),-cfg.cost);
}
export function analyze(cfg) {
  const {spot,days,vol,rate,dividend,legs}=cfg;
  const sd=vol*Math.sqrt(days/365), mu=Math.log(spot)+(rate-dividend-vol*vol/2)*days/365;
  const cdf=x=>x<=0?0:x===Infinity?1:sd===0?Number(x>=Math.exp(mu)):normal((Math.log(x)-mu)/sd);
  const strikes=[...new Set([0,...legs.filter(l=>l.type!=='Stock').map(l=>l.strike)])].sort((a,b)=>a-b);
  const calendar=legs.some(l=>l.type!=='Stock' && (l.days??days)>days);
  const tailSlope=legs.reduce((s,l)=>s+(l.type==='Put'?0:(l.side==='Buy'?1:-1)*l.lots*cfg.size),0);
  const right=Math.max(spot,...strikes)*2;
  let points=[...strikes,right];
  if(calendar) points=[...new Set([...points,...Array.from({length:801},(_,i)=>right*i/800)])].sort((a,b)=>a-b);
  const values=points.map(p=>payoff(cfg,p));
  const roots=[];
  for(let i=0;i<points.length-1;i++){
    let lo=points[i], hi=points[i+1], a=values[i], b=values[i+1];
    if(Math.abs(a)<1e-9 && Math.abs(b)>1e-9) roots.push(lo);
    if(Math.abs(b)<1e-9 && Math.abs(a)>1e-9) roots.push(hi);
    if(a*b<0) {
      if(calendar) {for(let n=0;n<40;n++){const mid=(lo+hi)/2;if(payoff(cfg,mid)*a>0)lo=mid;else hi=mid;} roots.push((lo+hi)/2);}
      else roots.push(lo-a*(hi-lo)/(b-a));
    }
  }
  const far=values.at(-1);
  if(!calendar && tailSlope && far*tailSlope<0)roots.push(right-far/tailSlope);
  const breaks=[...new Set(roots.filter(x=>x>0))].sort((a,b)=>a-b);
  const boundaries=[0,...new Set([...breaks,...strikes.filter(x=>x>0)].sort((a,b)=>a-b)),Infinity];
  let pop=0,pol=0;
  for(let i=1;i<boundaries.length;i++){
    const l=boundaries[i-1],h=boundaries[i], p=payoff(cfg,h===Infinity?Math.max(right,l*2+1):(l+h)/2), mass=cdf(h)-cdf(l);
    if(p>1e-8)pop+=mass;
    if(p< -1e-8)pol+=mass;
  }
  if(!sd){const p=payoff(cfg,Math.exp(mu));pop=Number(p>1e-8);pol=Number(p< -1e-8);}
  return {pop,pol,breaks,calendar,maxProfit:tailSlope>0?Infinity:Math.max(0,...values),maxLoss:tailSlope<0?Infinity:Math.max(0,...values.map(x=>-x)),premium:legs.filter(l=>l.type!=='Stock').reduce((s,l)=>s+(l.side==='Sell'?1:-1)*l.premium*l.lots*cfg.size,0)};
}
export const templateNames=['Iron Condor','Bull Call Spread','Bear Put Spread','Bull Put Spread','Bear Call Spread','Covered Call','Protective Put','Straddle','Strangle','Iron Butterfly','Butterfly Spread','Calendar Spread','Custom Strategy'];
export function example(name='Iron Condor',spot=24500,days=30){
  const step=Math.max(1,Math.round(spot*.02/Math.pow(10,Math.floor(Math.log10(spot*.02))))*Math.pow(10,Math.floor(Math.log10(spot*.02))));
  const presets={
    'Iron Condor':[['Put',-2,1,.12],['Put',-1,-1,.38],['Call',1,-1,.36],['Call',2,1,.1]],
    'Bull Call Spread':[['Call',0,1,.76],['Call',1,-1,.36]],
    'Bear Put Spread':[['Put',0,1,.79],['Put',-1,-1,.38]],
    'Bull Put Spread':[['Put',-1,-1,.38],['Put',-2,1,.12]],
    'Bear Call Spread':[['Call',1,-1,.36],['Call',2,1,.1]],
    'Covered Call':[['Stock',0,1,0],['Call',1,-1,.36]],
    'Protective Put':[['Stock',0,1,0],['Put',-1,1,.38]],
    'Straddle':[['Call',0,1,.76],['Put',0,1,.79]],
    'Strangle':[['Call',1,1,.36],['Put',-1,1,.38]],
    'Iron Butterfly':[['Put',-2,1,.12],['Put',0,-1,.79],['Call',0,-1,.76],['Call',2,1,.1]],
    'Butterfly Spread':[['Call',-1,1,1.33],['Call',0,-2,.76],['Call',1,1,.36]],
    'Calendar Spread':[['Call',0,-1,.76],['Call',0,1,1.1]],'Custom Strategy':[['Call',0,1,.76]]};
  return {name,spot,days,vol:.14,rate:.06,dividend:0,cost:0,size:1,symbol:'NIFTY 50',legs:presets[name].map(([type,k,q,p],i)=>({type,side:q>0?'Buy':'Sell',lots:Math.abs(q),strike:spot+k*step,premium:type==='Stock'?spot:Math.round(step*p*100)/100,...(name==='Calendar Spread' && i===1?{days:days+30}:{})}))};
}
