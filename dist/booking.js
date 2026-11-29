const ZONE='Asia/Kolkata', MONTH=new Intl.DateTimeFormat('en-IN',{timeZone:ZONE,month:'long',year:'numeric'}), TIME=new Intl.DateTimeFormat('en-IN',{timeZone:ZONE,hour:'numeric',minute:'2-digit'}), LONG=new Intl.DateTimeFormat('en-IN',{timeZone:ZONE,dateStyle:'full',timeStyle:'short'});
const cfg=()=>window.TD_CONFIG||{},live=()=>Boolean(cfg().supabaseUrl&&cfg().supabaseAnonKey);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dayKey=v=>new Date(new Date(v).getTime()+19800000).toISOString().slice(0,10);
const opt=v=>'<option>'+esc(v)+'</option>';
const topics=['Options fundamentals','Weekly strategies','Monthly strategies','Yearly strategies','Custom strategy design','Probability of Profit','Historical backtesting','Trading psychology','Risk management'];
let cssLoaded=false;
function style(){if(cssLoaded)return;let l=document.createElement('link');l.rel='stylesheet';l.href=new URL('./booking.css',import.meta.url);document.head.append(l);cssLoaded=true}
function notice(el,msg){el.innerHTML='<div class="bk-alert" role="status">'+esc(msg)+'</div>'}
async function api(action,data={}){
 const session=await window.tdSession?.();
 const r=await fetch(cfg().supabaseUrl.replace(/\/$/,'')+'/functions/v1/coach-booking',{method:'POST',headers:{apikey:cfg().supabaseAnonKey,Authorization:'Bearer '+(session?.access_token||cfg().supabaseAnonKey),'Content-Type':'application/json'},body:JSON.stringify({action,...data})});
 let j;try{j=await r.json()}catch{throw Error('Booking service unavailable. Try again later.')}if(!r.ok||j.error)throw Error(j.error||'Booking service unavailable');return j;
}
export function sampleSlots(now=new Date()){
 const out=[],start=dayKey(now);
 for(let d=1;d<=45;d++){const day=new Date(Date.parse(start+'T00:00:00Z')+d*86400000),key=day.toISOString().slice(0,10),weekend=[0,6].includes(day.getUTCDay());
 for(const [h,minutes] of weekend?[['10:00',30],['16:00',60],['18:00',30]]:[['18:00',30],['19:00',60]])out.push({id:key+h,starts_at:key+'T'+h+':00+05:30',minutes,sample:true})}
 return out
}
export function monthCells(month){const date=new Date(month+'-01T00:00:00Z');const last=new Date(Date.UTC(date.getUTCFullYear(),date.getUTCMonth()+1,0)).getUTCDate();return [...Array((date.getUTCDay()+6)%7).fill(null),...Array.from({length:last},(_,i)=>month+'-'+String(i+1).padStart(2,'0'))]}
const money=b=>b.sample?(b.minutes===30?'Free':'Fee set by coach'):(b.price_paise===0?'Free':'₹'+(b.price_paise/100).toLocaleString('en-IN'));
async function checkout(opts,info){if(!window.Razorpay)await new Promise((yes,no)=>{let s=document.createElement('script');s.src='https://checkout.razorpay.com/v1/checkout.js';s.onload=yes;s.onerror=()=>no(Error('Unable to load checkout'));document.head.append(s)});
return new Promise((yes,no)=>{const r=new window.Razorpay({key:opts.key,order_id:opts.order,amount:opts.amount,currency:'INR',name:'TradeDesign',description:'Personalised coaching',prefill:{name:info.name,email:info.email,contact:info.mobile},handler:async p=>{try{yes(await api('verify',{order:opts.order,payment:p.razorpay_payment_id,signature:p.razorpay_signature}))}catch(e){no(e)}},modal:{ondismiss:()=>no(Error('Checkout closed. The reservation expires after ten minutes.'))}});r.open()})}
export async function mountBooking(el,route='booking'){
 style();if(route==='admin')return admin(el);
 const demo=!live();el.innerHTML='<section class="bk"><div class="bk-title"><p>PERSONAL COACHING</p><h1>Book a session</h1><span>Work through your options strategy with Umashankar, one to one.</span></div><div id="bk-work" aria-live="polite">Loading availability…</div></section>';
 const work=el.querySelector('#bk-work');let data;try{data=demo?{slots:sampleSlots(),paidEnabled:true}:await api('slots')}catch(e){notice(work,e.message);return}
 let minutes=route.includes('paid')?60:30,available,day,month,selected;
 function reset(){available=data.slots.filter(s=>s.minutes===minutes);day=available.length?dayKey(available[0].starts_at):dayKey(new Date());month=day.slice(0,7);selected=null}
 function render(){
 const days=new Set(available.map(s=>dayKey(s.starts_at))),slots=available.filter(s=>dayKey(s.starts_at)===day),months=[...days].map(x=>x.slice(0,7)).sort();
 work.innerHTML=(demo?'<div class="bk-alert">Demo calendar · Explore the booking steps with sample availability. Live reservations and payments are offline.</div>':'')+
 '<div class="bk-types">'+[[30,'Free introduction','Discuss your goals and learning path.'],[60,'Personalised coaching','Explore a strategy or review your research.']].map(([n,title,desc])=>'<button aria-pressed="'+(minutes===n)+'" data-min="'+n+'"><small>'+n+' MINUTES</small><strong>'+title+'</strong><span>'+desc+'</span></button>').join('')+'</div>'+
 '<div class="bk-grid"><article class="bk-panel"><h2>Choose a date</h2><div class="bk-cal-head"><button data-dir="-1" aria-label="Previous month" '+(month<=(months[0]||month)?'disabled':'')+'>‹</button><b>'+MONTH.format(new Date(month+'-01T12:00:00Z'))+'</b><button data-dir="1" aria-label="Next month" '+(month>=(months.at(-1)||month)?'disabled':'')+'>›</button></div><div class="bk-days">'+['Mo','Tu','We','Th','Fr','Sa','Su'].map(x=>'<small>'+x+'</small>').join('')+monthCells(month).map(d=>d?'<button type="button" aria-label="'+d+'" '+(days.has(d)?'':'disabled')+' aria-pressed="'+(d===day)+'" data-day="'+d+'">'+Number(d.slice(-2))+'</button>':'<span></span>').join('')+'</div><p class="bk-muted">All times in India Standard Time (UTC+5:30).</p></article>'+
 '<article class="bk-panel"><h2>Available times</h2><p>'+new Date(day+'T12:00Z').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',timeZone:ZONE})+'</p><div class="bk-times">'+(slots.map(s=>'<button data-slot="'+esc(s.id)+'" aria-pressed="'+(selected?.id===s.id)+'">'+TIME.format(new Date(s.starts_at))+'</button>').join('')||'No available times for this session.')+'</div><div class="bk-summary"><b>'+minutes+'-minute '+(minutes===30?'introduction':'coaching session')+'</b><span>'+esc(slots[0]?money(slots[0]):minutes===30?'Free':'Fee set by coach')+'</span></div><button class="bk-action" id="bk-next" '+(!selected||minutes===60&&!data.paidEnabled?'disabled':'')+'>'+(minutes===60&&!data.paidEnabled?'Paid checkout unavailable':'Continue to details')+'</button></article></div>';
 work.querySelectorAll('[data-min]').forEach(b=>b.onclick=()=>{minutes=+b.dataset.min;reset();render()});
 work.querySelectorAll('[data-day]').forEach(b=>b.onclick=()=>{day=b.dataset.day;selected=null;render()});
 work.querySelectorAll('[data-slot]').forEach(b=>b.onclick=()=>{selected=slots.find(s=>s.id===b.dataset.slot);render()});
 work.querySelectorAll('[data-dir]').forEach(b=>b.onclick=()=>{const n=new Date(month+'-01T12:00Z');n.setUTCMonth(n.getUTCMonth()+Number(b.dataset.dir));month=n.toISOString().slice(0,7);render()});work.querySelector('#bk-next').onclick=details;
 }
 async function details(){
 const profile=await window.tdProfile?.()||{},session=await window.tdSession?.();
 work.innerHTML='<article class="bk-panel bk-formbox"><button class="bk-text" id="bk-back">Change date or time</button><h2>Session details</h2><p>'+esc(LONG.format(new Date(selected.starts_at)))+' IST · '+minutes+' minutes · '+money(selected)+'</p>'+(demo?'<div class="bk-alert">Demo form · Use sample details. This preview sends no enquiry or payment.</div>':'')+'<form class="bk-form">'+[['Full name','name','text',profile.name||''],['Email','email','email',session?.user?.email||''],['Mobile number','mobile','tel',profile.mobile||'']].map(([label,key,type,v])=>'<label>'+label+'<input required name="'+key+'" type="'+type+'" maxlength="'+(key==='email'?254:key==='mobile'?25:120)+'" '+(key==='mobile'?'minlength="7"':'')+' value="'+esc(v)+'"></label>').join('')+'<label>Trading experience<select name="experience">'+['Beginner','Intermediate','Experienced'].map(opt).join('')+'</select></label><label>Coaching topic<select name="topic">'+topics.map(opt).join('')+'</select></label><label class="bk-wide">Learning requirements<textarea name="requirements" required maxlength="2000" rows="3"></textarea></label><label class="bk-consent"><input type="checkbox" required> I accept the booking terms and privacy policy.</label><details class="bk-wide"><summary>Booking terms and privacy</summary><p>We use these details to arrange and manage coaching. A free session is confirmed when the booking reference appears. Paid sessions require a captured payment. Refund requests are reviewed by the coach. Contact the coach about privacy requests or booking changes.</p></details><p class="bk-error" role="alert"></p><button class="bk-action">'+(demo?'Preview session details':minutes===30?'Confirm free booking':'Continue to payment')+'</button></form></article>';
 work.querySelector('#bk-back').onclick=render;const form=work.querySelector('form');form.onsubmit=async ev=>{ev.preventDefault();const btn=form.querySelector('button'),info=Object.fromEntries(new FormData(form));btn.disabled=true;
 try{let res;if(!demo){res=await api('book',{info,slot:selected.id,consent:true});if(res.order)res=await checkout(res,info)}
 work.innerHTML='<div class="bk-panel bk-formbox"><h2>'+(demo?'Session preview':'Booking confirmed')+'</h2><p>'+minutes+' minutes · '+esc(LONG.format(new Date(selected.starts_at)))+' IST</p><p>'+esc(info.topic)+'</p>'+(demo?'<p>Sample session only. No appointment has been reserved.</p>':'<p>Booking reference <strong>'+esc(res.booking.id)+'</strong></p><p>'+esc(res.meeting||'Meeting details will be provided by the coach.')+'</p>')+'<button class="bk-action">Return to calendar</button></div>';work.querySelector('button').onclick=()=>mountBooking(el,route)
 }catch(e){form.querySelector('.bk-error').textContent=e.message;btn.disabled=false}}
 }
 reset();render()
}
function rows(bookings,slots,adminMode){
 if(!bookings.length)return '<p>No coaching sessions yet.</p>';
 return bookings.map(b=>{const can=b.status==='confirmed'&&Date.parse(b.starts_at)>Date.now(),alternatives=slots.filter(s=>s.price_paise===b.amount&&s.minutes===(b.amount?60:30));
 return '<article class="bk-row"><small>'+esc(b.status.toUpperCase())+'</small><h3>'+esc(LONG.format(new Date(b.starts_at)))+' IST</h3><p>'+esc(b.topic)+' · '+(b.amount?'₹'+(b.amount/100).toLocaleString('en-IN'):'Free')+'</p>'+(adminMode?'<p>'+esc(b.full_name)+' · '+esc(b.email)+' · '+esc(b.mobile)+'</p>':'')+(b.payment_id?'<p>Payment '+esc(b.payment_id)+' · Refund '+esc(b.refund_status)+'</p>':'')+'<p class="bk-muted">Reference '+esc(b.id)+'</p>'+(can?'<div class="bk-tools">'+(alternatives.length?'<form data-move="'+esc(b.id)+'"><label>New time <select name="slot">'+alternatives.map(s=>'<option value="'+esc(s.id)+'">'+esc(LONG.format(new Date(s.starts_at)))+' IST</option>').join('')+'</select></label><button>Reschedule</button></form>':'')+'<button data-cancel="'+esc(b.id)+'">Cancel session</button></div>':'')+(adminMode&&b.refund_status==='review'?'<button data-refund="'+esc(b.id)+'">Issue full refund</button>':'')+'</article>'}).join('')
}
function actions(el,adminMode,refresh){
 const prefix=adminMode?'admin-':'';
 async function send(action,body){try{await api(action,body);await refresh()}catch(e){el.querySelector('[role=alert]').textContent=e.message}}
 el.querySelectorAll('[data-move]').forEach(f=>f.onsubmit=e=>{e.preventDefault();send(prefix+'move',{id:f.dataset.move,slot:new FormData(f).get('slot')})});
 el.querySelectorAll('[data-cancel]').forEach(b=>b.onclick=()=>{if(confirm('Cancel this coaching session?'))send(prefix+'cancel',{id:b.dataset.cancel})});
 el.querySelectorAll('[data-refund]').forEach(b=>b.onclick=()=>{if(confirm('Issue a full refund for this booking?'))send('admin-refund',{id:b.dataset.refund})});return send
}
export async function mountMyBookings(el){
 style();if(!live()){el.innerHTML='<div class="bk-panel"><h2>My coaching sessions</h2><p>Your confirmed sessions and payment records will appear here when live booking is enabled.</p><a href="#booking">Explore the demo calendar</a></div>';return}
 try{const [{bookings,meeting},{slots}]=await Promise.all([api('mine'),api('slots')]);el.innerHTML='<section class="bk"><h2>My sessions and payments</h2><p role="alert"></p>'+rows(bookings,slots,false)+(meeting&&bookings.some(b=>b.status==='confirmed'&&Date.parse(b.starts_at)>Date.now())?'<p>Meeting details: '+esc(meeting)+'</p>':'')+'<button data-claim>Claim guest bookings using my verified email</button></section>';const send=actions(el,false,()=>mountMyBookings(el));el.querySelector('[data-claim]').onclick=()=>send('claim',{})}catch(e){notice(el,e.message)}
}
async function admin(el){
 style();if(!live()){notice(el,'Administrator tools require a connected coaching account.');return}
 try{const [{slots,bookings},{slots:available}]=await Promise.all([api('admin-list'),api('slots')]);
 el.innerHTML='<section class="bk"><div class="bk-title"><p>ADMINISTRATION</p><h1>Coaching schedule</h1></div><p role="alert"></p><div class="bk-panel"><h2>Publish availability</h2><form data-add class="bk-form"><label>Date and time (IST)<input type="datetime-local" required name="starts"></label><label>Duration<select name="minutes"><option value="30">30 minutes · free</option><option value="60">60 minutes · paid</option></select></label><label>Fee in INR<input type="number" name="price" min="0" step=".01" value="0" required></label><label>Buffer in minutes<input type="number" name="buffer" min="0" max="120" step="1" value="0" required></label><button class="bk-action">Add slot</button></form><h3>Published slots</h3>'+slots.filter(s=>s.active).map(s=>'<p>'+esc(LONG.format(new Date(s.starts_at)))+' IST · '+s.minutes+' min <button data-block="'+esc(s.id)+'">Block slot</button></p>').join('')+'</div><div class="bk-panel"><h2>Bookings and payments</h2><button data-export>Export bookings CSV</button>'+rows(bookings,available,true)+'</div></section>';
 const send=actions(el,true,()=>admin(el));el.querySelector('[data-add]').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);send('admin-slot',{starts:new Date(f.get('starts')+':00+05:30').toISOString(),minutes:+f.get('minutes'),amount:Math.round(+f.get('price')*100),buffer:+f.get('buffer')})};
 el.querySelectorAll('[data-block]').forEach(b=>b.onclick=()=>send('admin-block',{slot:b.dataset.block}));
 el.querySelector('[data-export]').onclick=()=>{let keys=['id','starts_at','full_name','email','mobile','status','amount','payment_id','refund_status'];const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';const blob=new Blob([[keys.join(','),...bookings.map(b=>keys.map(k=>cell(b[k])).join(','))].join('\r\n')],{type:'text/csv'});const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='coaching-bookings.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
 }catch(e){notice(el,e.message)}
}
