import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const code=await readFile(new URL('../dist/engine.js',import.meta.url),'utf8');
const {price,payoff,analyze,example,normal}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
test('Black–Scholes benchmark, one year at 20% volatility',()=>{
  assert.ok(Math.abs(price('Call',100,100,1,.2,.05)-10.45058)<.0001);
  assert.ok(Math.abs(price('Put',100,100,1,.2,.05)-5.57352)<.0001);
});
test('Iron condor net credit, wings, breakevens and exact probability',()=>{
 const c=example(), a=analyze(c);assert.equal(a.maxProfit,260);assert.equal(a.maxLoss,240);assert.deepEqual(a.breaks,[23740,25260]);
 const sd=c.vol*Math.sqrt(c.days/365),drift=(c.rate-c.vol*c.vol/2)*c.days/365;
 const cdf=x=>normal((Math.log(x/c.spot)-drift)/sd);
 assert.ok(Math.abs(a.pop-(cdf(25260)-cdf(23740)))<1e-8);
});
test('short call tail risk and costs',()=>{
 const c=example('Custom Strategy');c.legs[0].side='Sell';c.cost=80;c.size=2;
 const a=analyze(c);assert.equal(a.maxLoss,Infinity);assert.equal(a.maxProfit,680);assert.deepEqual(a.breaks,[24840]);assert.equal(payoff(c,24840),0);
});
test('Covered call profit caps at strike plus premium',()=>{
 const c=example('Covered Call');assert.equal(analyze(c).maxProfit,680);assert.equal(analyze(c).maxLoss,24320);
});
test('Identical opposite legs produce neither profit nor loss',()=>{
 const c=example('Custom Strategy');c.legs.push({...c.legs[0],side:'Sell'});const a=analyze(c);assert.equal(a.pop,0);assert.equal(a.pol,0);
});
test('Stock only and break-even beyond tail sample',()=>{
 const c=example('Custom Strategy');c.legs[0].premium=100000;const a=analyze(c);assert.equal(a.maxProfit,Infinity);assert.equal(a.maxLoss,100000);assert.equal(a.breaks[0],124500);
});
test('Calendar remaining leg retains time value at first expiry',()=>{
 const c=example('Calendar Spread'),l=c.legs[1];assert.equal(payoff(c,c.spot),c.legs[0].premium-l.premium+price('Call',c.spot,l.strike,30/365,c.vol,c.rate));assert.equal(analyze(c).calendar,true);
});
