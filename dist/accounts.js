let db=null, session=null, profile=null, demo=false, demoRecords=[], tab='Overview', mode='signin', pending=null;
const kinds={Strategies:'strategy',Backtests:'backtest',Journal:'journal',Psychology:'assessment',Learning:'learning','Saved articles':'article'};
const route=key=>{if(location.hash==='#'+key)window.dispatchEvent(new Event('hashchange'));else location.hash=key};
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const label=r=>r.payload.title||r.payload.name||r.payload.strategyName||r.payload.template||r.payload.instrument||r.kind;
function notify(message){
 let n=document.getElementById('td-account-notice');if(!n){n=document.createElement('div');n.id='td-account-notice';n.setAttribute('role','status');document.body.append(n)}
 n.textContent=message;n.hidden=false;clearTimeout(n.timer);n.timer=setTimeout(()=>n.hidden=true,4200);
}
function fields(form){return Object.fromEntries(new FormData(form))}
function exportFile(name,data){
 const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
 const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
}
function cfg(){return window.TD_CONFIG||{}}
async function loadProfile(){
 if(!session||!db){profile=null;return}
 const id=session.user.id;
 const [p,a]=await Promise.all([db.from('profiles').select('*').eq('id',id).maybeSingle(),db.rpc('is_admin')]);
 if(session?.user?.id===id){profile={...(p.data||{}),email:session.user.email,is_admin:!!a.data};window.dispatchEvent(new Event('td-auth-change'))}
}
async function record(type,payload){
 if(!Object.values(kinds).includes(type)&&type!=='goal'){notify('This record type is unavailable.');return false}
 if(!payload||typeof payload!=='object'||Array.isArray(payload)){notify('The record could not be saved.');return false}
 if(!session&&!demo){pending={type,payload};route('login');return false}
 try{
 if(type==='strategy'&&editingStrategy&&(!session||editingStrategy.owner_id===session.user.id)&&payload.name===editingStrategy.payload.name){
 await updateRecord(editingStrategy,{payload});editingStrategy=null;notify('Strategy updated.');return true;
 }
 if(demo) demoRecords.unshift({id:crypto.randomUUID(),kind:type,payload:structuredClone(payload),created_at:new Date().toISOString(),shared:false});
 else {const {error}=await db.from('learning_records').insert({kind:type,payload});if(error)throw error}
 notify(demo?'Added to this temporary demo.':'Saved to your dashboard.');return true;
 }catch(e){notify(e.message||'Save failed.');return false}
}
window.tdSession=()=>session;
window.tdProfile=()=>profile;
window.saveRecord=record;
let ready;
let editingStrategy=null;
export function initAccounts(){
 if(ready)return ready;
 ready=(async()=>{
 const {supabaseUrl,supabaseAnonKey}=cfg();if(!supabaseUrl||!supabaseAnonKey)return;
 try{
 const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.49.8');
 db=createClient(supabaseUrl,supabaseAnonKey,{auth:{flowType:'pkce'}});
 const {data}=await db.auth.getSession();session=data.session;await loadProfile();
 db.auth.onAuthStateChange((event,next)=>{
 const old=session?.user.id;session=next;
 if(next)demo=false;
 if(event==='PASSWORD_RECOVERY'||(next&&sessionStorage.getItem('td-reset')==='yes'&&new URLSearchParams(location.search).has('recover'))){mode='reset';sessionStorage.removeItem('td-reset');route('login')}
 if(old!==next?.user.id) setTimeout(()=>loadProfile(),0);
 });
 if(session&&new URLSearchParams(location.search).has('recover')){mode='reset';route('login')}
 else if(session&&!location.hash&&new URLSearchParams(location.search).has('account')) route('dashboard');
 }catch{db=null}
 })();return ready;
}
export function accountClient(){return db}
async function getRecords(){
 if(demo)return demoRecords;
 const list=[];for(let i=0;;i+=250){
 const {data,error}=await db.from('learning_records').select('*').eq('owner_id',session.user.id).order('created_at',{ascending:false}).order('id').range(i,i+249);
 if(error)throw error;list.push(...data);if(data.length<250)return list;
 }
}
async function updateRecord(r,changes){
 if(demo){Object.assign(r,changes);return}
 const {error}=await db.from('learning_records').update(changes).eq('id',r.id);if(error)throw error;
}
function demoStart(){demo=true;profile={name:'Demo learner',experience:'Beginner',horizon:'Weekly',notifications:false,is_admin:false};window.dispatchEvent(new Event('td-auth-change'));goDashboard()}
async function goDashboard(){if(pending){const {type,payload}=pending;pending=null;await record(type,payload)}tab='Overview';route('dashboard')}
const address=(key)=>location.origin+location.pathname+'?'+key+'=1';
function loginUI(container){
 const titles={signin:'Welcome back',signup:'Create your account',forgot:'Reset your password',reset:'Choose a new password'};
 container.innerHTML='<section class="acct"><div class="acct-login"><div class="acct-mark">TD</div><h1>'+titles[mode]+'</h1><p>Your private workspace for strategy research, coaching and reflection.</p><div data-live></div><div class="acct-demo"><b>Explore a demo dashboard</b><p>Try the tools with temporary records in this tab. Refreshing clears the demo.</p><button data-demo class="acc-secondary">Open demo dashboard</button></div></div></section>';
 container.querySelector('[data-demo]').onclick=demoStart;
 const slot=container.querySelector('[data-live]');
 if(!db){slot.innerHTML='<p class="acc-info">Member sign-in will open once the coaching platform is connected.</p>';return}
 slot.innerHTML='<form class="acc-form">'+(mode==='signup'?'<label>Name<input required name="name" maxlength="120" autocomplete="name"></label>':'')+(mode!=='reset'?'<label>Email<input required type="email" name="email" autocomplete="email"></label>':'')+(mode!=='forgot'?'<label>Password<input required type="password" name="password" minlength="'+(mode==='signin'?1:8)+'" autocomplete="'+(mode==='signin'?'current-password':'new-password')+'"></label>':'')+'<button>'+(mode==='signin'?'Sign in':mode==='signup'?'Create account':mode==='forgot'?'Send recovery email':'Update password')+'</button><output aria-live="polite"></output></form><div class="acc-links"></div>';
 const links=slot.querySelector('.acc-links');
 for(const [key,name] of Object.entries({signin:'Sign in',signup:'Create account',forgot:'Forgot password?',google:'Continue with Google'})){
 if(key===mode||mode==='reset')continue;const b=document.createElement('button');b.textContent=name;b.type='button';links.append(b);
 b.onclick=async()=>{if(key==='google'){const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:address('account')}});if(error)notify(error.message)}else{mode=key;loginUI(container)}};
 }
 const form=slot.querySelector('form');form.onsubmit=async e=>{
 e.preventDefault();const f=fields(form),btn=form.querySelector('button'),out=form.querySelector('output');btn.disabled=true;
 try{
 let result;if(mode==='signup')result=await db.auth.signUp({email:f.email,password:f.password,options:{data:{name:f.name},emailRedirectTo:address('account')}});
 else if(mode==='forgot'){sessionStorage.setItem('td-reset','yes');result=await db.auth.resetPasswordForEmail(f.email,{redirectTo:address('recover')})}
 else if(mode==='reset')result=await db.auth.updateUser({password:f.password});
 else result=await db.auth.signInWithPassword({email:f.email,password:f.password});
 if(result.error)throw result.error;
 if(mode==='forgot'){out.textContent='Check your email for the recovery link.';return}
 if(mode==='signup'&&!result.data.session){out.textContent='Check your email to verify your account.';return}
 if(result.data.session)session=result.data.session;await loadProfile();mode='signin';await goDashboard();
 }catch(err){out.textContent=err.message||'Please try again.'}finally{btn.disabled=false}
 };
}
function input(name,title,type='text',value='',extra=''){return '<label>'+title+'<input name="'+name+'" type="'+type+'" value="'+safe(value)+'" '+extra+'></label>'}
function select(name,title,values,selected){return '<label>'+title+'<select name="'+name+'">'+values.map(v=>'<option '+(v===selected?'selected':'')+'>'+safe(v)+'</option>').join('')+'</select></label>'}
function textarea(name,title,value=''){return '<label>'+title+'<textarea name="'+name+'" rows="3" maxlength="2000">'+safe(value)+'</textarea></label>'}
const modules=['Describe an option payoff','Identify breakeven prices','Interpret a model probability','Review a historical trade','Complete a pre-trade checklist'];
function heading(text,summary){return '<h2>'+safe(text)+'</h2>'+(summary?'<p>'+safe(summary)+'</p>':'')}
async function dashboard(container,page){
 const records=await getRecords();if(!container.isConnected)return;
 const myName=profile?.name||session?.user.email?.split('@')[0]||'Learner';
 const panels=['Overview',...Object.keys(kinds),'Coaching','Payments','Profile'];
 container.innerHTML='<section class="acct"><div class="acc-shell"><aside><b>My workspace</b><select aria-label="Dashboard section" class="acc-mobile-tabs">'+panels.map(p=>'<option '+(p===page?'selected':'')+'>'+p+'</option>').join('')+'</select><nav>'+panels.map(p=>'<button data-page="'+p+'" aria-current="'+(p===page?'page':'false')+'">'+p+'</button>').join('')+'</nav><button class="acc-signout">'+(demo?'Exit demo':'Sign out')+'</button></aside><main class="acc-main">'+(demo?'<div class="acc-info">Demo workspace · Cleared when you refresh this tab</div>':'')+'<div data-body></div></main></div></section>';
 const view=container.querySelector('[data-body]'),show=async key=>{tab=key;await dashboard(container,key)};
 container.querySelectorAll('[data-page]').forEach(b=>b.onclick=()=>show(b.dataset.page));container.querySelector('select').onchange=e=>show(e.target.value);
 container.querySelector('.acc-signout').onclick=async()=>{if(!demo){const {error}=await db.auth.signOut();if(error){notify(error.message);return}}session=null;profile=null;demo=false;demoRecords=[];pending=null;mode='signin';route('home')};
 const count=kind=>records.filter(r=>r.kind===kind).length;
 if(page==='Overview'){
 view.innerHTML='<h1>Welcome, '+safe(myName)+'</h1><p>Pick up your research or start a new session.</p><div class="acc-stats">'+[['Strategies',count('strategy')],['Backtests',count('backtest')],['Journal entries',count('journal')],['Topics completed',new Set(records.filter(r=>r.kind==='learning').map(label)).size]].map(([n,v])=>'<div><strong>'+v+'</strong><span>'+n+'</span></div>').join('')+'</div>'+links([['strategy','Design a strategy'],['backtest','Run a backtest'],['booking','Book coaching'],['journal','Add journal entry']])+'<h2>Recent activity</h2>'+(!records.length?'<p>No activity yet. Your saved work will appear here.</p>':records.slice(0,6).map(r=>'<div class="acc-row"><b>'+safe(label(r))+'</b><small>'+safe(r.kind)+' · '+safe(new Date(r.created_at).toLocaleDateString())+'</small></div>').join(''));
 if(profile?.is_admin)view.insertAdjacentHTML('beforeend',links([['admin','Coaching administration'],['admin/content','Content management'],['admin/members','Member administration']]));
 return;
 }
 if(page==='Profile'){profileForm(view,records);return}
 if(page==='Coaching'||page==='Payments'){
 view.innerHTML=heading(page,page==='Coaching'?'Your coaching appointments.':'Your coaching payment history.');
 if(!demo){
 const {mountMyBookings}=await import('./booking.js');
 const bookings=document.createElement('div');view.append(bookings);
 await mountMyBookings(bookings,page);
 }else view.insertAdjacentHTML('beforeend',links([['booking','Open session booking']]));
 if(page==='Coaching')await memberUpdates(view,'note','Coach feedback');
 return;
 }
 const kind=kinds[page],filtered=records.filter(r=>r.kind===kind);
 view.innerHTML=heading(page,{Strategies:'Saved models and strategy assumptions.',Backtests:'Historical test configurations and results.',Journal:'Record actual trades and reflect on the decisions behind them.',Psychology:'Your educational self-assessments.',Learning:'Track your progress through the core options curriculum.','Saved articles':'Articles you have bookmarked.'}[page]);
 if(kind==='learning'){for(const title of modules){
 const row=document.createElement('label');row.className='acc-check';const ch=document.createElement('input');ch.type='checkbox';const current=filtered.find(r=>label(r)===title);ch.checked=!!current;row.append(ch,document.createTextNode(title));view.append(row);
 ch.onchange=async()=>{ch.disabled=true;try{if(current)await remove(current);else await record('learning',{title});await show(page)}catch(err){notify(err.message);ch.disabled=false}};
 }
 await memberUpdates(view,'assignment','Assigned learning');
 return}
 if(kind==='assessment'){
 const goals=records.filter(r=>r.kind==='goal');
 view.insertAdjacentHTML('beforeend','<h3>Improvement goals</h3><form class="acc-form">'+input('title','New goal','text','','required maxlength="120"')+'<button>Add goal</button></form><div data-goals></div>');
 const form=view.querySelector('form');
 form.onsubmit=async e=>{e.preventDefault();if(await record('goal',fields(form)))await show(page)};
 const list=view.querySelector('[data-goals]');
 for(const goal of goals){
 const row=document.createElement('label');row.className='acc-check';
 const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=!!goal.payload.complete;
 checkbox.onchange=async()=>{try{await updateRecord(goal,{payload:{...goal.payload,complete:checkbox.checked}})}catch(error){checkbox.checked=!checkbox.checked;notify(error.message)}};
 row.append(checkbox,document.createTextNode(label(goal)));list.append(row);
 }
 }
 if(kind==='journal'){const profits=filtered.map(r=>Number(r.payload.pnl)).filter(Number.isFinite);if(profits.length)view.insertAdjacentHTML('beforeend','<p class="acc-info">Realised P&amp;L ₹'+safe(profits.reduce((a,b)=>a+b,0).toLocaleString('en-IN'))+' · Win rate '+Math.round(100*profits.filter(x=>x>0).length/profits.length)+'% · '+profits.length+' recorded trades</p>');
 if(profits.length){
 const groups=new Map();
 for(const entry of filtered){
 const amount=Number(entry.payload.pnl);
 if(!Number.isFinite(amount))continue;
 const month=String(entry.payload.date??'').slice(0,7)||'Date unavailable';
 for(const [type,labelText] of [['Strategy',label(entry)],['Month',month]]){
 const key=JSON.stringify([type,labelText]);
 const row=groups.get(key)||{type,labelText,total:0,count:0};
 row.total+=amount;row.count++;groups.set(key,row);
 }
 }
 const currency=new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'});
 view.insertAdjacentHTML('beforeend','<p>Average realised P&amp;L '+currency.format(profits.reduce((sum,pnl)=>sum+pnl,0)/profits.length)+'</p><div class="data-scroll"><table><thead><tr><th>Group</th><th>Trades</th><th>Realised P&amp;L</th></tr></thead><tbody>'+[...groups.values()].map(row=>'<tr><td>'+safe(row.type+' · '+row.labelText)+'</td><td>'+row.count+'</td><td>'+currency.format(row.total)+'</td></tr>').join('')+'</tbody></table></div>');
 }
 const details=document.createElement('details');details.open=location.hash==='#journal';details.innerHTML='<summary>Add journal entry</summary><form class="acc-form acc-grid">'+input('title','Strategy','text','','required maxlength="120"')+input('date','Trade date','date',new Date().toISOString().slice(0,10),'required')+input('instrument','Instrument','text','','required maxlength="80"')+input('capital','Capital deployed (₹)','number','','min="0" step="any"')+input('pop','Estimated POP (%)','number','','min="0" max="100" step="any"')+input('pnl','Realised profit or loss (₹)','number','','required step="any"')+input('entry','Entry details')+input('exit','Exit details')+input('before','Emotion before entry')+input('after','Emotion after exit')+textarea('reason','Trade rationale')+textarea('lessons','Lessons and notes')+'<button>Save entry</button></form>';view.append(details);
 details.querySelector('form').onsubmit=async e=>{e.preventDefault();if(await record('journal',fields(e.target)))show(page)};
 }else {const action={strategy:['strategy','Design a strategy'],backtest:['backtest','Run a backtest'],assessment:['psychology','Take self-assessment'],article:['blog','Browse articles']}[kind];if(action)view.insertAdjacentHTML('beforeend',links([action]))}
 if(!filtered.length)view.insertAdjacentHTML('beforeend','<p class="acc-empty">No saved '+safe(page.toLowerCase())+' yet.</p>');
 for(const r of filtered){const d=document.createElement('details');d.className='acc-entry';d.innerHTML='<summary>'+safe(label(r))+'</summary><small>'+safe(new Date(r.created_at).toLocaleString())+'</small><dl>'+Object.entries(r.payload).map(([k,v])=>'<dt>'+safe(k)+'</dt><dd>'+safe(typeof v==='object'?JSON.stringify(v):v)+'</dd>').join('')+'</dl><div class="acc-links"><button data-export>Export JSON</button>'+(kind==='strategy'?'<button data-copy>Duplicate</button><button data-name>Rename</button>':'')+((kind==='strategy'||kind==='journal')&&!demo?'<button data-share>'+(r.shared?'Revoke coach access':'Share with coach')+'</button>':'')+'<button data-delete>Delete</button></div>';view.append(d);
 d.querySelector('[data-export]').onclick=()=>exportFile(kind+'.json',r.payload);
 if(kind==='backtest'&&r.payload.config){
 const replay=document.createElement('button');replay.textContent='Re-run with quotes';
 replay.onclick=()=>{window.tdOpenBacktest={...r.payload.config,source:r.payload.source};route('backtest')};
 d.querySelector('.acc-links').prepend(replay);
 }
 if(kind==='strategy'){
 const open=document.createElement('button');open.textContent='Open in strategy lab';
 open.onclick=()=>{window.tdOpenStrategy=structuredClone(r.payload);editingStrategy=r;route('strategy')};
 d.querySelector('.acc-links').prepend(open);
 }
 const act=(sel,fn)=>{const b=d.querySelector(sel);if(b)b.onclick=async()=>{try{await fn();await show(page)}catch(err){notify(err.message)}}};
 act('[data-copy]',()=>record(kind,{...r.payload,title:label(r)+' (copy)'}));act('[data-name]',async()=>{const name=prompt('Strategy name',label(r))?.trim();if(name)await updateRecord(r,{payload:{...r.payload,title:name.slice(0,120)}})});
 act('[data-share]',()=>updateRecord(r,{shared:!r.shared}));act('[data-delete]',async()=>{if(confirm('Delete this saved record?'))await remove(r)});
 }
}
async function memberUpdates(view,kind,title){
 view.insertAdjacentHTML('beforeend','<h3>'+title+'</h3>');
 const panel=document.createElement('div');view.append(panel);
 const {mountMemberFeed}=await import('./members.js');
 await mountMemberFeed(panel,kind);
}
async function remove(r){if(demo){demoRecords=demoRecords.filter(x=>x.id!==r.id);return}const {error}=await db.from('learning_records').delete().eq('id',r.id);if(error)throw error}
function links(items){return '<div class="acc-links">'+items.map(([url,name])=>'<a href="#'+url+'">'+name+'</a>').join('')+'</div>'}
function profileForm(view,records){
 const p=profile||{};view.innerHTML=heading('My profile','Manage your learning preferences and account details.')+'<form class="acc-form acc-grid">'+input('name','Name','text',p.name,'required maxlength="120"')+input('mobile','Mobile number','tel',p.mobile,'maxlength="30"')+select('experience','Experience',['Beginner','Intermediate','Experienced'],p.experience)+select('horizon','Preferred horizon',['Weekly','Monthly','Yearly'],p.horizon)+textarea('objective','Learning objective',p.objective)+'<label class="acc-check"><input name="notifications" type="checkbox" '+(p.notifications?'checked':'')+'>Optional learning notifications</label><button>Save profile</button></form><h2>Account data</h2><div class="acc-links"><button data-export>Export profile and learning records</button>'+(!demo?'<button data-password>Send password reset email</button><button data-delete>Delete account</button>':'')+'</div>';
 const form=view.querySelector('form');form.onsubmit=async e=>{e.preventDefault();const changes={...fields(form),notifications:form.elements.notifications.checked};if(!demo){const {error}=await db.from('profiles').update(changes).eq('id',session.user.id);if(error){notify(error.message);return}}Object.assign(profile,changes);notify('Profile updated.')};
 view.querySelector('[data-export]').onclick=()=>exportFile('tradedesign-account.json',{profile,records});
 if(!demo){view.querySelector('[data-password]').onclick=async()=>{const {error}=await db.auth.resetPasswordForEmail(session.user.email,{redirectTo:address('recover')});notify(error?.message||'Recovery email requested.')};
 view.querySelector('[data-delete]').onclick=async()=>{if(prompt('Type DELETE to permanently remove your account and private learning records.')!=='DELETE')return;
 try{const res=await fetch(cfg().supabaseUrl+'/functions/v1/account',{method:'DELETE',headers:{Authorization:'Bearer '+session.access_token,apikey:cfg().supabaseAnonKey}});if(!res.ok)throw Error('Account deletion could not be completed.');await db.auth.signOut({scope:'local'});session=null;profile=null;route('home')}catch(err){notify(err.message)}};
 }
}
export async function mountAccount(container,requested='dashboard'){
 await initAccounts();if(!container.isConnected)return;
 if(requested==='signup')mode='signup';else if(requested==='reset')mode=session?'reset':'forgot';
 if((!session&&!demo)||(requested==='login'&&mode==='reset')){loginUI(container);return}
 if(requested==='login'){goDashboard();return}
 if(requested==='journal')tab='Journal';
 container.innerHTML='<p class="acct" role="status">Loading your workspace…</p>';
 try{await dashboard(container,requested==='profile'?'Profile':tab)}catch(err){container.innerHTML='<section class="acct"><div class="acct-login"><h2>Workspace unavailable</h2><p>'+safe(err.message)+'</p><button>Try again</button></div></section>';container.querySelector('button').onclick=()=>mountAccount(container,requested)}
}

