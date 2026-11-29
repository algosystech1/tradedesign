const sourcePayoff = ['Options Industry Council · Bull call spread', 'https://www.optionseducation.org/strategies/all-strategies/bull-call-spread-debit-call-spread'];
const sourceBehaviour = ['Investor.gov · Investor behaviour', 'https://www.investor.gov/introduction-investing/general-resources/news-alerts/alerts-bulletins/investor-bulletins-72'];
const sourceVolatility = ['Options Industry Council · Option price behaviour', 'https://www.optionseducation.org/referencelibrary/faq/option-price-behavior'];
const publication = '29 Nov 2026';

export const articles = [
  {slug:'reading-a-payoff-chart',title:'How to read an options payoff chart',category:'Strategy design',art:'payoff',blurb:'Trace the two strikes, find the breakeven and see where an expiry payoff stops growing.',topics:[
    ['Start with a single spread','Imagine buying a call with a strike of ₹100 for ₹7 and selling another call with a strike of ₹110 for ₹3. Both expire on the same day. The example costs ₹4 per unit to open, before fees. These are hypothetical teaching inputs.'],
    ['Walk along the price axis','At an expiry price of ₹95, both calls expire without intrinsic value. The loss is the initial ₹4. At ₹106, the long call has ₹6 of intrinsic value, leaving a ₹2 gain. At ₹115, the ₹15 value of the long call is offset by ₹5 on the short call. The gain stays at ₹6 after the opening debit.'],
    ['Find the crossing','The payoff crosses zero at ₹104. Above the higher strike, each further rupee of long-call value is offset by the short call. Repeat the calculation with a ₹5 debit and see how the crossing moves.'],
  ],source:sourcePayoff},
  {slug:'your-pre-trade-checklist',title:'A pre-trade checklist you can keep using',category:'Trading psychology',art:'discipline',blurb:'Turn a vague intention to be disciplined into a few questions you can answer before a decision.',topics:[
    ['Write the decision in advance','On a blank page, describe the setup, the condition that would invalidate it and your intended response. Make each condition specific enough for another person to recognise.'],
    ['Name the emotional cue','Notice words like “must”, “obvious” or “make it back”. Record the thought as it appears. Add one alternative explanation for the price move and identify the evidence you would need to distinguish the two.'],
    ['Review a decision twice','First cover the outcome and ask whether you followed the written process. Then uncover the result. Compare your answers across several examples, including decisions to sit out.'],
  ],source:sourceBehaviour},
  {slug:'probability-and-payoff',title:'When a high win rate tells half the story',category:'Probability',art:'probability',blurb:'Use a two-outcome example to separate the frequency of wins from their size.',topics:[
    ['Give each outcome a size','Consider a hypothetical exercise in which seven out of ten outcomes earn ₹1 and three outcomes lose ₹4. On those ten observations the total is ₹7 minus ₹12, or a loss of ₹5 before costs.'],
    ['Calculate the average','The sample win rate is 70%. The average outcome is a loss of ₹0.50. The two numbers answer different questions. They describe this example only.'],
    ['Test the assumptions','Keep the assumed frequency fixed and change the average loss. Then change the frequency while holding the amounts steady. Write down the smallest change that reverses the sign of the average.'],
  ]},
  {slug:'weekly-monthly-yearly',title:'One strategy, three time horizons',category:'Strategy design',art:'horizons',blurb:'Compare weekly, monthly and yearly study plans with a consistent set of assumptions.',topics:[
    ['Hold the starting point steady','Begin with the same underlying price and the same option type in three worksheets. Choose one weekly, one monthly and one yearly expiry. Record each expiry date, the strike and the premium separately.'],
    ['Make the comparison reproducible','Write down the observation time, the source of the premiums and your assumed volatility. If a quote is missing, mark the observation as missing. Changing the time to expiry also changes a pricing model input.'],
    ['Ask a focused question','For each worksheet, compare the expiry payoff at three identical underlying prices. Then ask which outcomes depend on the initial debit and which depend on the strike choice.'],
  ],source:sourceVolatility},
  {slug:'backtest-review',title:'What belongs in a backtest record?',category:'Backtesting',art:'records',blurb:'Keep enough detail to tell how a historical exercise was constructed and reproduce it later.',topics:[
    ['Save the rules before the result','Record the universe, dates, strike selection rule, entry time and exit rule. Specify what happens on expiry, on holidays and when the required contract has no usable observation.'],
    ['Keep a trace of each simulated trade','Store the contract identifier, quote timestamp, assumed fill, quantity and costs. Check that every decision uses only information available at its decision time.'],
    ['Distinguish the sample from the model','A historical win rate counts profitable completed observations in the sample. A model probability follows from assumptions about possible future prices. Label the two measures separately and report the number of observations.'],
  ]},
  {slug:'changing-volatility',title:'What changes when volatility changes?',category:'Probability',art:'volatility',blurb:'Isolate one pricing assumption and observe how theoretical option values respond.',topics:[
    ['Set up the experiment','Choose one call, one underlying price, one strike and a fixed valuation date. Write down the rate, dividend assumption, days to expiry and starting volatility.'],
    ['Change one input','Increase the volatility assumption while keeping the other inputs constant. Record the two model prices. Then repeat the exercise with a put at the same strike and expiry.'],
    ['Separate two different curves','A pre-expiry pricing curve incorporates remaining time and an assumed volatility. An expiry payoff follows from the contract terms and entry premium. Keep the valuation date visible on every comparison.'],
  ],source:sourceVolatility},
  {slug:'market-observation-notes',title:'Build a repeatable market observation note',category:'Market insights',art:'records',blurb:'Record what you observed, where the number came from and what would change your interpretation.',topics:[
    ['Start with a dated observation','Record the index name, observation time, market status and data source. Keep the quote currency, absolute move and percentage move together. When an observation is unavailable, leave the numeric fields empty.'],
    ['Separate evidence from interpretation','In a second column, write a short explanation that could fit the evidence. Add a different explanation. List one observable fact that would help distinguish them.'],
    ['Revisit the note','Before the next review, choose a time to return to the observation. Record what changed and whether the original interpretation still fits. Keep the first entry intact for comparison.'],
  ]}
];
const catalogue = {
  'Options trading basics':['reading-a-payoff-chart','changing-volatility'],
  'Weekly strategies':['weekly-monthly-yearly','backtest-review'],
  'Monthly strategies':['weekly-monthly-yearly','reading-a-payoff-chart'],
  'Yearly strategies':['weekly-monthly-yearly','changing-volatility'],
  'Probability and statistics':['probability-and-payoff','changing-volatility'],
  'Historical backtesting':['backtest-review'],
  'Trading psychology':['your-pre-trade-checklist'],
  'Risk management':['reading-a-payoff-chart','probability-and-payoff','your-pre-trade-checklist'],
  'Market insights':['market-observation-notes']
};
const ns = 'http://www.w3.org/2000/svg';
const el=(tag,cls='',txt='')=>Object.assign(document.createElement(tag),{className:cls,textContent:txt});
function node(parent,tag,cls,txt){const n=el(tag,cls,txt);parent.append(n);return n}
function anchor(parent,txt,href,cls=''){const a=node(parent,'a',cls,txt);a.href=href;return a}
function art(type) {
  const div=el('div','lc-art lc-'+type);
  const svg=document.createElementNS(ns,'svg');svg.setAttribute('viewBox','0 0 320 138');svg.setAttribute('aria-hidden','true');div.append(svg);
  const paths={
    payoff:['M18 103 H85 L173 34 H303','M18 76 H303'],
    discipline:Array.from({length:12},(_,i)=>`M${75+i*5} 138 C${-4+i*4} 48 ${114+i*2} -6 ${167+i*3} 28 S${268+i*2} 94 ${210+i*5} 142`),
    probability:Array.from({length:8},(_,i)=>`M10 112 C${112-i*4} 112 ${127-i*3} ${20+i*7} 160 ${20+i*7} S${213+i*4} 112 310 112`),
    horizons:['M23 97 C80 85 88 34 134 59 S227 120 303 26','M23 97 C86 89 109 58 144 69 S222 99 303 41','M23 97 C113 82 205 94 303 56'],
    records:Array.from({length:13},(_,i)=>`M${36+i*20} 114v-${15+(i*17)%65}`),
    volatility:Array.from({length:8},(_,i)=>`M12 ${108-i*3} Q64 ${112-i*3} 102 ${67+i*2} T197 ${57+i*5} T308 ${18+i*5}`)
  };
  (paths[type]||paths.probability).forEach((d,i)=>{const p=document.createElementNS(ns,'path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width',type==='records'?'7':type==='payoff'&&i===0?'4':'1.6');if(type==='payoff'&&i===1)p.setAttribute('stroke-dasharray','4 7');svg.append(p)});
  return div;
}
export function articleCard(article){
  const card=el('a','lc-card');card.href='#article/'+article.slug;card.append(art(article.art));const body=node(card,'div','lc-card-body');node(body,'span','lc-tag',article.category);node(body,'h3','',article.title);node(body,'p','',article.blurb);node(body,'small','',publication+' · 2 min read');return card;
}
function head(parent,label,title,description){const h=node(parent,'header','lc-head');node(h,'div','lc-eyebrow',label);node(h,'h1','',title);node(h,'p','',description)}
function blog(root){
  head(root,'TradeDesign journal','Knowledge centre','Practical lessons in options strategy, probability and the decisions behind a trade.');
  const filters=node(root,'div','lc-filters'), search=node(filters,'input','lc-field');search.type='search';search.placeholder='Search articles';search.setAttribute('aria-label','Search articles');
  const select=node(filters,'select','lc-field');select.setAttribute('aria-label','Article category');
  ['All categories',...Object.keys(catalogue)].forEach(c=>node(select,'option','',c));
  const cards=node(root,'div','lc-grid');
  function draw(){cards.replaceChildren();const q=search.value.toLowerCase().trim();articles.filter(a=>(select.selectedIndex===0||catalogue[select.value]?.includes(a.slug))&&[a.title,a.blurb,a.category].join(' ').toLowerCase().includes(q)).forEach(a=>cards.append(articleCard(a)));if(!cards.children.length)node(cards,'p','','No articles match these filters.')}
  search.oninput=select.onchange=draw;draw();
}
async function save(type,record,status){try{if(typeof window.saveRecord!=='function')throw Error('Sign in to save this to your dashboard.');const result=await window.saveRecord(type,record);if(result!==false)status.textContent='Saved.'}catch(error){status.textContent=error.message||'Unable to save. Please try again.'}}
function article(root,slug){
  const a=articles.find(item=>item.slug===slug);anchor(root,'All articles','#blog','lc-back');
  if(!a){node(root,'h1','','Article unavailable');return}
  const body=node(root,'article','lc-article');head(body,a.category,a.title,a.blurb);node(body,'small','lc-meta',publication+' · 2 min read');body.append(art(a.art));
  a.topics.forEach(([title,txt])=>{node(body,'h2','',title);node(body,'p','',txt)});
  if(a.source){const ref=node(body,'p','lc-source');anchor(ref,a.source[0],a.source[1])}
  const bar=node(body,'div','lc-actions'),saved=node(bar,'button','lc-button','Save article'),share=node(bar,'button','lc-button lc-outline','Copy article link'),status=node(body,'p','lc-status');status.setAttribute('role','status');
  saved.onclick=()=>save('article',{title:a.title,slug:a.slug},status);share.onclick=async()=>{try{await navigator.clipboard.writeText(location.href);status.textContent='Article link copied.'}catch{status.textContent=location.href}};
}
const questions=[
 ['Emotional control','After a loss, I pause and name my emotional state before considering another trade.'],
 ['Discipline','I write an exit condition before entering a position.'],
 ['Patience','I wait for my documented setup even when the market moves quickly.'],
 ['Consistency','I review my decision process after winning and losing trades.'],
 ['Risk awareness','I record the capital at risk and how the position may behave outside my base case.']
];
const prompts=[
 'Write the feeling, its trigger and one action you can delay until you have reviewed your plan.',
 'Record the setup and the condition that would invalidate it before reviewing the outcome.',
 'Keep a log of one opportunity you chose to skip and the rule behind that decision.',
 'Review three decisions with the outcomes covered, then compare how you rated the process.',
 'Sketch an adverse scenario and explain how it changes the size of the loss.'
];
const resources=[
 ['Trading discipline checklist','txt','Review before and after each practice session.\n[ ] Record my planned setup.\n[ ] Check the invalidation condition.\n[ ] Identify my emotional state.\n[ ] Record any deviation and its trigger.\n[ ] Choose one improvement for the next session.'],
 ['Trading journal template','csv','Date,Underlying,Strategy,Entry details,Exit details,Capital deployed,Expected POP,Realised P&L,Reason,Emotion before,Emotion after,Mistake,Lesson,Notes\r\n'],
 ['Pre-trade checklist','txt','Instrument and expiry:\nReason for the setup:\nEntry condition:\nExit condition:\nAdverse scenario:\nCapital at risk:\nFees and assumptions:\nEmotional state:\nEvidence that would change my decision:\n'],
 ['Post-trade review','txt','Date and strategy:\nOriginal plan:\nWhat happened:\nWhich rules did I follow?\nWhere did I deviate?\nWhat was within my control?\nWhat would I repeat next time?\nOne improvement:\n']
];
function download(name,ext,data){const url=URL.createObjectURL(new Blob([data],{type:ext==='csv'?'text/csv;charset=utf-8':'text/plain;charset=utf-8'}));const l=document.createElement('a');l.href=url;l.download=name.toLowerCase().replaceAll(' ','-')+'.'+ext;document.body.append(l);l.click();l.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)}
function psychology(root){
  head(root,'Trading psychology','Master Your Mind Before You Master the Market.','Reflect on how you make decisions, then practise one habit at a time.');
  const cols=node(root,'div','lc-cols'),form=node(cols,'form','lc-assessment');node(form,'h2','','Your trading habits');node(form,'p','','Think about your last five practice sessions. How often did each statement describe your behaviour?');
  questions.forEach(([name,question],i)=>{const f=node(form,'fieldset','lc-question');node(f,'legend','',name);node(f,'p','',question);const row=node(f,'div','lc-options');['Never','Rarely','Sometimes','Often','Always'].forEach((choice,k)=>{const label=node(row,'label','');const input=node(label,'input','');input.type='radio';input.name='habit'+i;input.value=String(k+1);input.required=true;node(label,'span','',choice)})});
  const submit=node(form,'button','lc-button','See my assessment');submit.type='submit';const report=node(form,'div','lc-report');report.setAttribute('aria-live','polite');
  form.onsubmit=e=>{e.preventDefault();const data=new FormData(form),scores=questions.map((q,i)=>Number(data.get('habit'+i)));const lowest=scores.indexOf(Math.min(...scores));report.replaceChildren();node(report,'h3','','Your reflection');node(report,'p','','These self-reported scores describe your practice habits. Use them to choose an exercise.');questions.forEach(([name],i)=>{const line=node(report,'div','lc-score');node(line,'span','',name);const m=node(line,'meter','');m.min=0;m.max=5;m.value=scores[i];m.setAttribute('aria-label',name);node(line,'b','',scores[i]+'/5')});node(report,'p','',prompts[lowest]);const button=node(report,'button','lc-button lc-outline','Save assessment');button.type='button';const status=node(report,'div','lc-status');button.onclick=()=>save('assessment',{title:'Trading habits assessment',score:scores.reduce((a,b)=>a+b,0),scores:Object.fromEntries(questions.map((q,i)=>[q[0],scores[i]])),exercise:prompts[lowest]},status);report.scrollIntoView({block:'nearest',behavior:'smooth'})};
  const side=node(cols,'aside','lc-side');side.append(art('discipline'));node(side,'h2','','Practice resources');node(side,'p','','Download a worksheet to use with your next practice trade.');
  resources.forEach(([title,ext,body])=>{const b=node(side,'button','lc-resource');node(b,'span','',title);node(b,'small','',ext.toUpperCase());b.onclick=()=>download(title,ext,body)});
  node(side,'h3','','Guided practice');anchor(side,'Book psychology coaching','#booking','lc-button');anchor(side,'Read the pre-trade checklist','#article/your-pre-trade-checklist','lc-back');
  const topics=node(root,'section','lc-topics');node(topics,'h2','','Patterns to explore');[
    ['Fear, greed and FOMO','Describe a decision you rushed because someone else appeared to be making money. What would have counted as a valid entry under your own plan?'],
    ['Revenge trading and overtrading','Find a time when a losing trade changed the frequency or size of your next decisions. Write a pause rule you can test in practice.'],
    ['Loss aversion and drawdowns','Revisit a losing position with the result hidden. Compare your planned exit with your actual response. What was your position size relative to the amount you intended to risk?'],
    ['Confirmation and recency biases','List two pieces of evidence that challenge your current view. Check whether the most recent observation is getting more weight than you intended.'],
    ['Probability and outcomes','Select one carefully planned loss and one unplanned win. Identify the behaviours you would repeat if you could make each decision again.']
  ].forEach(([t,p])=>{const d=node(topics,'details','');node(d,'summary','',t);node(d,'p','',p)});
}
export function mountLearn(container,route){
  if(!document.querySelector('link[data-learn-css]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./learn.css',import.meta.url);link.dataset.learnCss='1';document.head.append(link)}
  const root=el('section','lc-wrap');container.replaceChildren(root);
  if(route==='psychology')psychology(root);else if(route.startsWith('article/'))article(root,route.slice(8));else blog(root);
}
