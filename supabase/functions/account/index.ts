import {createClient} from 'npm:@supabase/supabase-js@2.49.8';
const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Cache-Control':'no-store'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response(null,{headers:cors});
 const reply=(status:number,message:string)=>Response.json({message},{status,headers:cors});
 if(req.method!=='DELETE') return reply(405,'Use DELETE for account removal.');
 const url=Deno.env.get('SUPABASE_URL')!, key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
 const auth=req.headers.get('Authorization')?.replace(/^Bearer /i,'');
 if(!auth) return reply(401,'Sign in first.');
 const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await client.auth.getUser(auth);
 if(error||!data.user) return reply(401,'Your session has expired.');
 const {error:removeError}=await client.auth.admin.deleteUser(data.user.id);
 return removeError?reply(409,'Account deletion could not be completed.'):reply(200,'Account deleted.');
});
