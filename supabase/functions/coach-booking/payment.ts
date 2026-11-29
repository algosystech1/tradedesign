const bytes=(v:string)=>new TextEncoder().encode(v);
export async function signature(data:string,sig:string,secret:string){
 if(!secret||!/^([A-Fa-f0-9]{2}){32}$/.test(sig))return false;
 const key=await crypto.subtle.importKey('raw',bytes(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 return crypto.subtle.verify('HMAC',key,new Uint8Array(sig.match(/../g)!.map(x=>parseInt(x,16))),bytes(data));
}

