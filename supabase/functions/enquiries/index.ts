const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Content-Type":"application/json"};
Deno.serve(async req=>{
 const reply=(status:number,message:string)=>new Response(JSON.stringify({message}),{status,headers});
 if(req.method==="OPTIONS")return new Response(null,{headers});
 if(req.method!=="POST")return reply(405,"POST required");
 try {
  const body=await req.text();if(body.length>10000)return reply(413,"Enquiry too large");
  const raw=JSON.parse(body);const name=String(raw.name||"").trim(),email=String(raw.email||"").trim(),message=String(raw.message||"").trim();
  if(!name||name.length>100||!message||message.length>3000||email.length>254||!/^\S+@\S+\.\S+$/.test(email))return reply(400,"Check your contact details");
  const secret=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");if(!secret)return reply(503,"Unavailable");
  const ip=req.headers.get("x-real-ip")||req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim()||"shared";
  const h=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret+ip));
  const key=Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,"0")).join("");
  const r=await fetch(Deno.env.get("SUPABASE_URL")+"/rest/v1/rpc/submit_enquiry",{method:"POST",headers:{apikey:secret,authorization:"Bearer "+secret,"Content-Type":"application/json"},body:JSON.stringify({sender_key:key,n:name,e:email,m:message})});
  if(!r.ok){const detail=await r.text();return reply(detail.includes("Too many enquiries")?429:503,"Enquiry could not be accepted")}
  return reply(201,"Received");
 }catch{return reply(400,"Invalid enquiry")}
});
