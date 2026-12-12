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
  res.setHeader("Cache-Control","private, no-store");
  return res.status(upstream.status).json(body);
 }catch(error){return res.status(502).json({error:"Không kết nối được Telegram Hub.",detail:error.message});}
}