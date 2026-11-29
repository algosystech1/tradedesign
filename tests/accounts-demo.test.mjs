import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
const listeners=new EventTarget();
globalThis.window=listeners;
globalThis.location={hash:'#login'};
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
globalThis.document={getElementById:()=>({textContent:'',hidden:false}),createElement:()=>({})};
const originalTimeout=globalThis.setTimeout;
test('demo records remain transient and never create an authenticated session',async()=>{
 const {mountAccount}=await import('../dist/accounts.js');
 const demoButton={},live={};
 const container={isConnected:true,innerHTML:'',querySelector:q=>q==='[data-demo]'?demoButton:live};
 assert.equal(await window.saveRecord('strategy',{title:'Example'}),false);
 await mountAccount(container,'login');assert.match(container.innerHTML,/Open demo dashboard/);
 globalThis.setTimeout=()=>0;
 try{
 demoButton.onclick();await Promise.resolve();
 assert.equal(window.tdSession(),null);
 assert.equal(window.tdProfile().name,'Demo learner');
 assert.equal(await window.saveRecord('journal',{title:'Review',pnl:0}),true);
 assert.equal(await window.saveRecord('admin',{role:'admin'}),false);
 }finally{globalThis.setTimeout=originalTimeout}
});
