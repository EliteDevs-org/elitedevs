const MAX_BODY_BYTES = 4096;
module.exports = async function handler(req, res) {
  res.setHeader('cache-control','no-store');
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  const origin=req.headers?.origin;
  const allowed=(process.env.ALLOWED_ORIGINS||process.env.ALLOWED_ORIGIN||'https://elitedevs.org,https://www.elitedevs.org').split(',').map(s=>s.trim());
  if(origin&&!allowed.includes(origin))return res.status(403).json({error:'origin_not_allowed'});
  let body;
  try {
    if(Number(req.headers?.['content-length'])>MAX_BODY_BYTES)throw Error();
    body=Buffer.isBuffer(req.body)?req.body.toString('utf8'):req.body;
    if(typeof body==='string'){if(Buffer.byteLength(body)>MAX_BODY_BYTES)throw Error();body=JSON.parse(body);}
    if(!body||typeof body!=='object'||Array.isArray(body)||Buffer.byteLength(JSON.stringify(body))>MAX_BODY_BYTES)throw Error();
    if(typeof body.path!=='string'||body.path.length>512||!body.path.startsWith('/')||body.path.startsWith('//')||/[\\\u0000-\u001f]/.test(body.path))throw Error();
  }catch{return res.status(400).json({error:'invalid_payload'});}
  const path=body.path.split(/[?#]/,1)[0].slice(0,120);
  if(/^\/developer(?:\.html)?\/?$/.test(path))return res.status(202).json({accepted:false,stored:false});
  const sources=['website','focus-blocker','tab-sorter-pro','human-doc-typer'];
  const event={path,source:sources.includes(body.source)?body.source:'website',viewed_at:new Date().toISOString()};
  let receiver=process.env.RECEIVER_WEBSITE_VISIT_URL;
  if(!receiver&&process.env.RECEIVER_EXTENSION_CLICK_URL){
    try {const url=new URL(process.env.RECEIVER_EXTENSION_CLICK_URL);if(url.pathname.endsWith('/api/extension-click')){url.pathname=url.pathname.replace(/extension-click$/,'website-visit');url.search='';url.hash='';receiver=url.href;}}catch{}
  }
  if(!receiver)return res.status(202).json({accepted:true,stored:false});
  const headers={'content-type':'application/json','x-forwarded-by':'vercel-website-visit-broker'};
  if(process.env.RECEIVER_TOKEN)headers['x-receiver-token']=process.env.RECEIVER_TOKEN;
  try {const response=await fetch(receiver,{method:'POST',headers,body:JSON.stringify(event),signal:AbortSignal.timeout(900)});return res.status(202).json({accepted:true,stored:response.ok});}
  catch{return res.status(202).json({accepted:true,stored:false});}
};
