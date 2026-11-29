import {initAccounts,accountClient} from './accounts.js';
const el=(tag,content)=>{const n=document.createElement(tag);if(content!==undefined)n.textContent=String(content);return n};
const action=(s,fn)=>{const b=el('button',s);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn()}finally{b.disabled=false}});return b};
const date=v=>new Date(v).toLocaleDateString();
function link(raw){try{const u=new URL(raw);return u.protocol==='https:'?u.href:null}catch{return null}}
export async function mountMemberFeed(panel,kind){
 const db=accountClient();if(!db||!window.tdSession()){panel.append(el('p','Coach assignments and feedback appear here after a coach shares them with your account.'));return}
 let q=db.from('member_messages').select('*').eq('member',window.tdSession().user.id).order('created_at',{ascending:false}).limit(100);
 if(kind)q=q.eq('kind',kind);const {data,error}=await q;
 if(error){panel.append(el('p','Your coaching messages could not load.'));return}
 if(!data.length){panel.append(el('p','No coaching updates yet.'));return}
 for(const m of data){const row=el('div');row.className='acc-row';row.append(el('small',(m.kind==='note'?'Coach feedback':'Learning assignment')+' · '+date(m.created_at)),el('strong',m.title),el('p',m.body));
 const url=link(m.resource_url);if(url){const a=el('a','Open assigned resource');a.href=url;a.target='_blank';a.rel='noopener noreferrer';row.append(a)}
 const mark=async(complete)=>{const r=await db.rpc('acknowledge_member_message',{message_id:m.id,complete});if(r.error){row.append(el('p',r.error.message));return}panel.replaceChildren();await mountMemberFeed(panel,kind)};
 if(m.kind==='assignment'&&!m.completed_at)row.append(action('Mark completed',()=>mark(true)));else if(!m.read_at)row.append(action('Mark as read',()=>mark(false)));else row.append(el('small',m.completed_at?'Completed':'Read'));panel.append(row)}
}
export async function mountMembersAdmin(container){
 await initAccounts();const db=accountClient();container.innerHTML='<section class="acct"><div class="acc-main"><h1>Member management</h1><div data-staff></div></div></section>';const panel=container.querySelector('[data-staff]');
 if(!db||!window.tdSession()||!window.tdProfile()?.is_admin){panel.append(el('p','Sign in with an administrator account to manage members.'));return}
 const search=el('form');search.className='acc-form';const label=el('label','Find a member by name or email');const input=el('input');input.type='search';input.maxLength=150;label.append(input);search.append(label,el('button','Search'));panel.append(search);
 const list=el('div');panel.append(list);let offset=0,searchText='',seq=0;
 async function load(){const run=++seq;list.textContent='Loading members…';const {data,error}=await db.rpc('list_members',{search_text:searchText,skip_count:offset});if(run!==seq)return;list.replaceChildren();if(error){list.textContent=error.message;return}
 if(!data.length)list.append(el('p','No matching members.'));
 for(const m of data.slice(0,50)){const d=el('details'),title=el('summary',(m.name||m.email)+' · '+(m.suspended?'Suspended':'Active'));d.append(title,el('p',m.email+' · Joined '+date(m.created_at)));
 const result=el('output');result.setAttribute('role','status');
 const change=async(operation,extras={})=>{const {error}=await db.rpc('member_admin_change',{target:m.id,operation,...extras});if(error){result.textContent=error.message;return false}result.textContent='Saved.';return true};
 d.append(action(m.suspended?'Activate account':'Suspend account',async()=>{if(!confirm((m.suspended?'Activate ':'Suspend ')+m.email+'?'))return;if(await change(m.suspended?'activate':'suspend'))await load()}));
 const form=el('form');form.className='acc-form';form.innerHTML='<label>Send to member<select name="kind"><option value="assignment">Learning assignment</option><option value="note">Coaching note</option></select></label><label>Title<input required name="title" maxlength="160"></label><label>Instructions or feedback<textarea required name="body" maxlength="8000"></textarea></label><label>Resource link (optional)<input type="url" name="link" pattern="https://.*" placeholder="https://"></label><button>Send to dashboard</button>';
 form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{const f=new FormData(form);if(await change(f.get('kind'),{message_title:f.get('title'),message_body:f.get('body'),link:f.get('link')}))form.reset()}finally{b.disabled=false}};d.append(form,result);list.append(d)}
 const nav=el('div');nav.className='acc-links';if(offset)nav.append(action('Previous members',()=>{offset=Math.max(0,offset-50);return load()}));if(data.length>50)nav.append(action('Next members',()=>{offset+=50;return load()}));list.append(nav);
 }
 search.onsubmit=e=>{e.preventDefault();offset=0;searchText=input.value.trim();load()};await load();
}

