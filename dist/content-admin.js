const publicFields='id,kind,slug,title,category,summary,body,revision,published,published_at,modified_at';
const config=()=>window.TD_CONFIG||{};
const configured=()=>Boolean(config().supabaseUrl&&config().supabaseAnonKey);
async function api(table,params,method='GET',body,access=false){
  const cfg=config(),session=access?window.tdSession?.():null;
  if(access&&!session?.access_token)throw Error('Sign in with an administrator account.');
  const url=new URL('/rest/v1/'+table,cfg.supabaseUrl);
  Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));
  const headers={apikey:cfg.supabaseAnonKey,Authorization:'Bearer '+(session?.access_token||cfg.supabaseAnonKey)};
  if(method!=='GET'){headers.Prefer='return=representation';headers['Content-Type']='application/json'}
  const resp=await fetch(url,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
  if(!resp.ok){const info=await resp.json().catch(()=>({}));throw Error(info.code==='23505'?'This slug already exists. Choose a different one.':resp.status===403?'Administrator access is required.':info.message||'Content could not be loaded.')}
  return resp.json();
}
export async function publishedContent(kind,slug){
  if(!configured())return [];
  return api('coach_content',{select:publicFields,kind:'eq.'+kind,published:'eq.true',...(slug?{slug:'eq.'+slug}:{}),order:'published_at.desc'});
}
export async function getPublicContactSettings(){
  const keys={'business-hours':'businessHours','whatsapp-number':'whatsappNumber','contact-email':'contactEmail'};
  return Object.fromEntries((await publishedContent('contact')).filter(row=>keys[row.slug]).map(row=>[keys[row.slug],row.body]));
}
function element(parent,tag,txt,cls){const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;parent.append(n);return n}
function action(parent,text,fn){const n=element(parent,'button',text,'lc-button lc-outline');n.type='button';n.onclick=fn;return n}
function field(parent,label,name,kind,value=''){
  const wrap=element(parent,'label',label),input=element(wrap,kind==='textarea'?'textarea':'input');input.name=name;
  if(kind==='textarea')input.rows=8;else input.type=kind;
  input.value=value;return input;
}
function choices(parent,label,name,pairs,current){
  const wrap=element(parent,'label',label),s=element(wrap,'select');s.name=name;
  pairs.forEach(([value,text])=>{const o=element(s,'option',text);o.value=value});if(current)s.value=current;return s;
}
export async function mountContentAdmin(container){
  const root=document.createElement('section');container.replaceChildren(root);root.className='lc-wrap';
  const home=element(root,'a','Administrator overview','lc-back');home.href='#admin';
  element(root,'h1','Content management');element(root,'p','Publish articles, worksheets and contact details. Each saved change creates a revision.');
  if(!configured()){element(root,'p','Connect Supabase and apply the content migration to enable publishing.');return}
  const {initAccounts}=await import('./accounts.js');await initAccounts();
  if(!window.tdProfile?.()?.is_admin){element(root,'p','Administrator access is required.');const l=element(root,'a','Sign in');l.href='#login';return}
  const status=element(root,'p','','lc-status');status.setAttribute('role','status');
  const bar=element(root,'div','','lc-actions'),list=element(root,'div'),editor=element(root,'section');
  function report(err){status.textContent=err.message||'Unable to complete the request.'}
  async function refresh(){
    const rows=await api('coach_content',{select:publicFields,order:'modified_at.desc'},'GET',undefined,true);
    list.replaceChildren();element(list,'h2','Your content');
    if(!rows.length)element(list,'p','Published content and drafts will appear here.');
    rows.forEach(r=>{const row=element(list,'div','','lc-admin-row');element(row,'span',r.title+' · '+r.kind+' · '+(r.published?'Published':'Draft')+' · v'+r.revision);action(row,'Edit',()=>edit(r.kind,r))});
  }
  function edit(kind,r){
    editor.replaceChildren();element(editor,'h2',(r?'Edit ':'Create ')+kind);
    const f=element(editor,'form','','simple-form');
    const contactKeys=[['contact-email','Enquiry email'],['whatsapp-number','WhatsApp number with country code'],['business-hours','Business hours']];
    const slug=kind==='contact'?choices(f,'Setting','slug',contactKeys,r?.slug):field(f,'URL slug','slug','text',r?.slug);
    if(kind!=='contact'){slug.pattern='[a-z0-9]+(-[a-z0-9]+)*';slug.maxLength=80;slug.required=true}
    slug.disabled=!!r;
    const title=kind==='contact'?null:field(f,'Title','title','text',r?.title);
    if(title){title.required=true;title.maxLength=150}
    const category=kind==='article'?field(f,'Category','category','text',r?.category):null;
    if(category)category.maxLength=90;
    const summary=kind==='article'?field(f,'Article summary','summary','text',r?.summary):null;
    if(summary)summary.maxLength=400;
    const body=field(f,kind==='contact'?'Public value':kind==='article'?'Article text · use blank lines between paragraphs':'Worksheet text','body',kind==='contact'?'text':'textarea',r?.body);
    body.maxLength=kind==='contact'?250:50000;body.required=true;
    const pub=choices(f,'Visibility','published',[['false','Draft'],['true','Published']],String(r?.published||false));element(f,'button',r?'Save revision':'Create content','lc-button');
    const here=element(f,'output');here.setAttribute('aria-live','polite');
    const extras=element(editor,'div','','lc-actions');
    action(extras,'Close editor',()=>editor.replaceChildren());
    function payload(){return {title:title?.value.trim()||contactKeys.find(([k])=>k===slug.value)[1],category:category?.value.trim()||'',summary:summary?.value.trim()||'',body:body.value.trim(),published:pub.value==='true'}}
    f.onsubmit=async e=>{
      e.preventDefault();const btn=f.querySelector('button');btn.disabled=true;
      try{const rows=r?await api('coach_content',{id:'eq.'+r.id,revision:'eq.'+r.revision},'PATCH',payload(),true):await api('coach_content',{},'POST',{kind,slug:slug.value,...payload()},true);
        if(!rows.length)throw Error('This item changed in another session. Reopen the latest revision.');
        status.textContent='Saved revision '+rows[0].revision+'.';await refresh();edit(kind,rows[0])
      }catch(err){here.textContent=err.message}finally{btn.disabled=false}
    };
    if(!r)return;
    action(extras,'Revision history',async()=>{
      try{const history=await api('coach_content_history',{select:'revision,snapshot,recorded_at,operation',content_id:'eq.'+r.id,order:'recorded_at.desc'},'GET',undefined,true);
        const block=editor.querySelector('[data-versions]')||element(editor,'section');block.dataset.versions='';block.replaceChildren();element(block,'h3','Saved revisions');
        history.forEach(v=>{const d=element(block,'details');element(d,'summary','Version '+v.revision+' · '+new Date(v.recorded_at).toLocaleString());element(d,'p',v.snapshot.title);element(d,'p',v.snapshot.body);if(v.revision!==r.revision)action(d,'Load into editor',()=>{if(title)title.value=v.snapshot.title;if(category)category.value=v.snapshot.category;if(summary)summary.value=v.snapshot.summary;body.value=v.snapshot.body;pub.value=String(v.snapshot.published);here.textContent='Earlier revision loaded. Save revision to apply it.'})});
      }catch(err){report(err)}
    });
    action(extras,'Delete item',async()=>{
      if(!confirm('Delete this '+kind+' from the site?'))return;
      try{const rows=await api('coach_content',{id:'eq.'+r.id,revision:'eq.'+r.revision},'DELETE',undefined,true);if(!rows.length)throw Error('Content changed. Reopen the current version.');editor.replaceChildren();await refresh();status.textContent='Item deleted.'}catch(err){report(err)}
    });
    editor.scrollIntoView({block:'start'});
  }
  ['article','resource','contact'].forEach(kind=>action(bar,'New '+kind,()=>edit(kind)));
  try{await refresh()}catch(err){report(err)}
}
