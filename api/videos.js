export default async function handler(req,res){
 if(req.method!=="GET"){res.setHeader("Allow","GET");return res.status(405).json({error:"Method not allowed"});}
 const key=process.env.TELEGRAM_HUB_API_KEY;
 if(!key)return res.status(503).json({error:"Thiếu cấu hình TELEGRAM_HUB_API_KEY trên Vercel."});
 const limit=Math.min(100,Math.max(1,Number.parseInt(req.query.limit||"100",10)||100));
 const offset=Math.max(0,Number.parseInt(req.query.offset||"0",10)||0);
 const q=typeof req.query.q==="string"?req.query.q.slice(0,200):"";
 const url=new URL("https://hub.ocodejs.studio/external/v1/videos");
 url.searchParams.set("limit",String(limit));url.searchParams.set("offset",String(offset));if(q)url.searchParams.set("q",q);
 try{
  const upstream=await fetch(url.toString(),{method:"GET",headers:{"X-API-Key":key,"Accept":"application/json"},signal:AbortSignal.timeout(15000)});
  const text=await upstream.text();let body;try{body=JSON.parse(text)}catch{body={error:"Telegram Hub returned non-JSON response"}}
  const stripStreams=value=>{
   if(Array.isArray(value))return value.map(stripStreams);
   if(!value||typeof value!=="object")return value;
   const clean={};
   for(const [field,item] of Object.entries(value)){
    if(["playback_url","media_url","stream_url","file_url","url","source_url","video_sources","streams"].includes(field))continue;
    clean[field]=stripStreams(item);
   }
   return clean;
  };
  const sanitizeVideo=v=>{
   if(!v||typeof v!=="object"||Array.isArray(v))return v;
   return v.rights_status==="approved_stream"&&v.playback_approved===true?v:stripStreams(v);
  };
  const sanitizeList=list=>Array.isArray(list)?list.map(sanitizeVideo):list;
  if(Array.isArray(body))body=sanitizeList(body);
  else if(body&&typeof body==="object"){
   for(const field of ["videos","items"])if(Array.isArray(body[field]))body[field]=sanitizeList(body[field]);
   if(body.data&&typeof body.data==="object"){
    for(const field of ["videos","items"])if(Array.isArray(body.data[field]))body.data[field]=sanitizeList(body.data[field]);
   }else if(Array.isArray(body.data))body.data=sanitizeList(body.data);
  }
  res.setHeader("Cache-Control","private, no-store");
  return res.status(upstream.status).json(body);
 }catch(error){return res.status(502).json({error:"Không kết nối được Telegram Hub.",detail:error.message});}
}