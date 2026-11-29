import {signature} from './payment.ts';
import {createClient} from 'npm:@supabase/supabase-js@2';
const env=(key:string)=>Deno.env.get(key)||'';
const db=createClient(env('SUPABASE_URL'),env('SUPABASE_SERVICE_ROLE_KEY'),{auth:{persistSession:false}});
const cors={'Access-Control-Allow-Origin':env('SITE_ORIGIN')||'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const must=(v:unknown,msg:string)=>{if(!v) throw new Error(msg)};
const hex=(b:ArrayBuffer)=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const bytes=(v:string)=>new TextEncoder().encode(v);
async function rpay(path:string,body?:unknown){
 const r=await fetch('https://api.razorpay.com/v1/'+path,{method:body?'POST':'GET',headers:{Authorization:'Basic '+btoa(env('RAZORPAY_KEY_ID')+':'+env('RAZORPAY_KEY_SECRET')),'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});
 must(r.ok,'Payment service unavailable');return r.json();
}
const labels:Record<string,string>={confirmed:'Booking confirmed',cancelled:'Booking cancelled',rescheduled:'Booking rescheduled',reminder:'Upcoming coaching session',meeting:'Meeting details updated',payment:'Payment received',refund:'Refund status updated'};
async function deliver(bookingId:string|null){
 if(!env('RESEND_API_KEY')||!env('COACH_FROM_EMAIL'))return 0;
 const {data:jobs,error}=await db.rpc('coach_mail_batch',{p_booking:bookingId});
 if(error)return 0;
 let delivered=0;
 for(const job of jobs||[]){
 const {data:b}=await db.from('coach_bookings').select('*').eq('id',job.booking_id).maybeSingle();
 if(!b)continue;
 const sessionEvent=['confirmed','rescheduled','meeting','reminder'].includes(job.event);
 const stale=sessionEvent&&(b.status!=='confirmed'||Date.parse(b.starts_at)!==Date.parse(job.starts_at)||Date.parse(b.starts_at)<=Date.now());
 if(stale){await db.from('coach_messages').update({sent_at:new Date().toISOString()}).eq('id',job.id);continue}
 const when=new Date(b.starts_at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'full',timeStyle:'short'});
 const lines=[labels[job.event], 'Booking reference: '+b.id, when+' IST', (b.amount?'60':'30')+' minutes', 'Session status: '+b.status,'Fee: INR '+b.amount/100];
 if(b.payment_id)lines.push('Payment reference: '+b.payment_id, 'Refund status: '+b.refund_status);
 if(sessionEvent)lines.push('Meeting: '+(b.meeting_url||env('COACH_MEETING_URL')||'The coach will provide joining details.'));
 lines.push('Sign in with your verified booking email and open My coaching sessions to claim, reschedule or cancel a guest booking.');
 try{
 const r=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+env('RESEND_API_KEY'),'Content-Type':'application/json','Idempotency-Key':job.id},body:JSON.stringify({from:env('COACH_FROM_EMAIL'),to:[b.email],subject:'TradeDesign · '+labels[job.event],text:lines.join('\n')})});
 if(r.ok){await db.from('coach_messages').update({sent_at:new Date().toISOString()}).eq('id',job.id);delivered++}
 }catch{/* The next scheduled dispatch retries the leased message. */}
 }
 return delivered;
}
async function notify(b:any){return (await deliver(b.id))>0}
async function settle(order:string,payment:string){
 must(/^order_\w+$/.test(order)&&/^pay_\w+$/.test(payment),'Invalid payment reference');
 const {data:b}=await db.from('coach_bookings').select('*').eq('order_id',order).maybeSingle();must(b,'Order unavailable');
 const p=await rpay('payments/'+payment);must(p.order_id===order&&p.amount===b.amount&&p.currency==='INR'&&p.status==='captured','Awaiting captured payment');
 if(b.payment_id===payment)return b;
 const {data:confirmed}=await db.from('coach_bookings').update({status:'confirmed',payment_id:payment}).eq('id',b.id).eq('status','reserved').gt('reserved_until',new Date().toISOString()).select().maybeSingle();
 if(confirmed){await notify(confirmed);return confirmed}
 const {data:check}=await db.from('coach_bookings').select('*').eq('id',b.id).single();
 if(check?.status==='confirmed'&&check.payment_id===payment)return check;
 await db.from('coach_bookings').update({payment_id:payment,refund_status:'review'}).eq('id',b.id).neq('status','confirmed');throw new Error('Payment received after reservation expiry. Refund review required.');
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});if(req.method!=='POST')return json({error:'POST required'},405);
 try{
 const raw=await req.text();must(raw.length<24000,'Request too large');
 if(new URL(req.url).searchParams.has('webhook')){
 must(await signature(raw,req.headers.get('x-razorpay-signature')||'',env('RAZORPAY_WEBHOOK_SECRET')),'Invalid webhook');
 const w=JSON.parse(raw);if(w.event==='payment.captured')await settle(w.payload.payment.entity.order_id,w.payload.payment.entity.id);
 if(w.event==='refund.processed'){const f=w.payload.refund.entity;const {error}=await db.from('coach_bookings').update({refund_status:'refunded'}).eq('payment_id',f.payment_id).eq('amount',f.amount);must(!error,'Refund reconciliation failed')}
 return json({ok:true});
 }
 if(new URL(req.url).searchParams.has('dispatch')){
 const expected=env('COACH_DISPATCH_SECRET');must(expected.length>=32 && req.headers.get('authorization')==='Bearer '+expected,'Invalid scheduler credential');
 const {error}=await db.rpc('coach_generate_reminders');must(!error,'Could not schedule reminders');return json({delivered:await deliver(null)});
 }
 const p=JSON.parse(raw), a=p.action;
 const token=(req.headers.get('Authorization')||'').replace(/^Bearer /i,'');
 const user=token&&token!==env('SUPABASE_ANON_KEY')?(await db.auth.getUser(token)).data.user:null;
 if(user){const {data:profile,error}=await db.from('profiles').select('suspended').eq('id',user.id).maybeSingle();must(!error&&profile&&!profile.suspended,'Account unavailable')}
 if(a==='slots'){const {data,error}=await db.rpc('coach_available');must(!error,'Unable to load availability');return json({slots:data,paidEnabled:!!(env('RAZORPAY_KEY_ID')&&env('RAZORPAY_KEY_SECRET')&&env('RAZORPAY_WEBHOOK_SECRET'))})}
 if(a==='book'){
 const info=p.info||{};for(const [k,max] of Object.entries({name:120,email:254,mobile:25,topic:120,experience:50,requirements:2000}))must(typeof info[k]==='string'&&info[k].trim().length>0&&info[k].length<=max,'Check booking details');
 must(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(info.email)&&/^[+\d ()-]{7,25}$/.test(info.mobile)&&p.consent===true,'Check email, mobile and consent');
 const key=hex(await crypto.subtle.digest('SHA-256',bytes((req.headers.get('x-forwarded-for')||'unknown').split(',')[0])));
 const {data:allowed}=await db.rpc('coach_rate',{p_key:key});must(allowed,'Booking limit reached. Try again later.');
 const {data:s}=await db.from('coach_slots').select('price_paise').eq('id',p.slot).single();
 must(s,'Slot unavailable');if(s.price_paise)must(env('RAZORPAY_KEY_ID')&&env('RAZORPAY_KEY_SECRET')&&env('RAZORPAY_WEBHOOK_SECRET'),'Paid checkout unavailable');
 const {data:b,error}=await db.rpc('coach_reserve',{p_slot:p.slot,p_user:user?.id||null,p_info:info});must(b&&!error,'Slot unavailable. Choose another time.');
 if(!b.amount)return json({booking:b,emailSent:await notify(b),meeting:b.meeting_url||env('COACH_MEETING_URL')});
 const o=await rpay('orders',{amount:b.amount,currency:'INR',receipt:b.id});
 const {error:e}=await db.from('coach_bookings').update({order_id:o.id}).eq('id',b.id);must(!e,'Could not prepare checkout');return json({order:o.id,amount:b.amount,key:env('RAZORPAY_KEY_ID')});
 }
 if(a==='verify'){must(await signature(p.order+'|'+p.payment,p.signature,env('RAZORPAY_KEY_SECRET')),'Invalid payment signature');const b=await settle(p.order,p.payment);must(b.status==='confirmed','Booking is no longer confirmed');return json({booking:{id:b.id,status:b.status,starts_at:b.starts_at},meeting:b.meeting_url||env('COACH_MEETING_URL')})}
 must(user,'Sign in required');
 let admin=false;
 if(a.startsWith('admin')){const client=createClient(env('SUPABASE_URL'),env('SUPABASE_ANON_KEY'),{global:{headers:{Authorization:'Bearer '+token}}});const q=await client.rpc('is_admin');admin=q.data===true;must(admin,'Administrator access required');if(a!=='admin-list'){const {error}=await db.from('coach_admin_audit').insert({actor:user.id,operation:a,record_ref:p.id||p.slot||null});must(!error,'Could not record administrative action')}}
 if(a==='admin-list'){const [slots,bookings]=await Promise.all([db.from('coach_slots').select('*').gt('starts_at',new Date().toISOString()).order('starts_at').limit(500),db.from('coach_bookings').select('*').order('starts_at',{ascending:false}).limit(500)]);must(!slots.error&&!bookings.error,'Unable to load schedule');return json({slots:slots.data,bookings:bookings.data})}
 if(a==='admin-slot'){must(Date.parse(p.starts)>Date.now()&&[30,60].includes(p.minutes)&&Number.isInteger(p.amount)&&Number.isInteger(p.buffer),'Invalid availability');const r=await db.from('coach_slots').insert({starts_at:p.starts,minutes:p.minutes,price_paise:p.amount,buffer_minutes:p.buffer});must(!r.error,'Availability overlaps an existing slot or contains an invalid value');return json({ok:true})}
 if(a==='admin-block'){const r=await db.from('coach_slots').update({active:false}).eq('id',p.slot);must(!r.error,'Could not block slot');return json({ok:true})}
 if(a==='claim'){must(user.email_confirmed_at&&user.email,'Verify your email to claim guest bookings');const r=await db.from('coach_bookings').update({user_id:user.id}).is('user_id',null).eq('email',user.email.toLowerCase()).select('id');must(!r.error,'Claim failed');return json({ok:true,claimed:r.data?.length||0})}
 if(a==='mine'){const r=await db.from('coach_bookings').select('*').eq('user_id',user.id).order('starts_at',{ascending:false});must(!r.error,'Unable to load sessions');const ids=r.data.map(b=>b.id);const events=ids.length?await db.from('coach_messages').select('id,booking_id,event,starts_at,created_at').in('booking_id',ids).order('created_at',{ascending:false}).limit(30):{data:[]};return json({bookings:r.data.map(b=>({...b,meeting_url:b.status==='confirmed'&&Date.parse(b.ends_at)>Date.now()?b.meeting_url||env('COACH_MEETING_URL'):null})),events:events.data||[]})}
 const {data:b}=await db.from('coach_bookings').select('*').eq('id',p.id).maybeSingle();
 must(b&&(admin||b.user_id===user.id),'Booking unavailable');
 if(a==='admin-meeting'){const url=new URL(p.url);must(url.protocol==='https:'&&!url.username&&!url.password&&url.href.length<=1500,'Enter a secure meeting URL');const {data:c}=await db.from('coach_bookings').update({meeting_url:url.href}).eq('id',b.id).eq('status','confirmed').select().maybeSingle();must(c,'Cannot update this session');await notify(c);return json({ok:true})}
 if(a==='admin-refund'){must(b.payment_id&&b.refund_status==='review','Refund unavailable');
 const {data:held}=await db.from('coach_bookings').update({refund_status:'processing'}).eq('id',b.id).eq('refund_status','review').select('id').maybeSingle();must(held,'Refund under review');
 await rpay('payments/'+b.payment_id+'/refund',{amount:b.amount,notes:{booking:b.id}});return json({ok:true})}
 if(['cancel','admin-cancel'].includes(a)){const {data:c}=await db.from('coach_bookings').update({status:'cancelled',refund_status:b.payment_id?'review':'none'}).eq('id',b.id).eq('status','confirmed').gt('starts_at',new Date().toISOString()).select().maybeSingle();must(c,'Cancellation unavailable');await notify(c);return json({ok:true})}
 if(['move','admin-move'].includes(a)){const {data:m,error}=await db.rpc('coach_move',{p_booking:b.id,p_slot:p.slot});must(m&&!error,'Replacement slot unavailable');await notify(m);return json({ok:true})}
 return json({error:'Unknown action'},400)
 }catch(e){return json({error:e instanceof Error?e.message:'Request failed'},400)}
});




