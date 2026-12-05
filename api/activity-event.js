const products = new Set(['focus-blocker','tab-sorter-pro','human-doc-typer']);
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cleanPath(value) {
  if(typeof value!=='string'||value.length>180||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u001f\u007f]/.test(value))throw Error();
  const path=value.split(/[?#]/,1)[0];
  if(/^\/developer(?:\.html)?\/?$/.test(path))throw Error();
  return path;
}
function geo(req,name,max) {
  const cloudflareName=name.replace('x-vercel-ip-','x-elitedevs-');
  try {return decodeURIComponent(String(req.headers?.[cloudflareName]??req.headers?.[name]??'')).replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,max);}catch{return '';}
}
module.exports = async function handler(req,res) {
  res.setHeader('cache-control','no-store');
  const origin=req.headers?.origin;
  const allowed=['https://elitedevs.org','https://www.elitedevs.org'];
  if(origin&&!allowed.includes(origin)&&!/^chrome-extension:\/\/[a-p]{32}$/.test(origin))return res.status(403).json({error:'origin_not_allowed'});
  if(origin){res.setHeader('access-control-allow-origin',origin);res.setHeader('vary','Origin');}
  if(req.method==='OPTIONS'){res.setHeader('access-control-allow-methods','POST');res.setHeader('access-control-allow-headers','content-type');return res.status(204).end();}
  if(req.method!=='POST')return res.status(405).json({error:'method_not_allowed'});
  let raw,event;
  try {
    if(Number(req.headers?.['content-length'])>4096)throw Error();
    raw=Buffer.isBuffer(req.body)?req.body.toString('utf8'):req.body;
    if(typeof raw==='string'){if(Buffer.byteLength(raw)>4096)throw Error();raw=JSON.parse(raw);}
    if(!raw||typeof raw!=='object'||Array.isArray(raw)||Buffer.byteLength(JSON.stringify(raw))>4096)throw Error();
    if(!uuid.test(raw.event_id)||!uuid.test(raw.view_id)||!['page_view','page_time','link_click','button_click'].includes(raw.event_type))throw Error();
    if(!['website','update-page'].includes(raw.source)||typeof raw.product!=='string'||(raw.product&&!products.has(raw.product)))throw Error();
    if(raw.source==='update-page'&&!products.has(raw.product))throw Error();
    if(typeof raw.version!=='string'||(raw.version&&!/^\d+(?:\.\d+){1,3}$/.test(raw.version)))throw Error();
    for(const key of ['visible_ms','elapsed_ms'])if(!Number.isInteger(raw[key])||raw[key]<0||raw[key]>86400000)throw Error();
    if(raw.visible_ms>raw.elapsed_ms+1000)throw Error();
    let target='';
    if(raw.target){const url=new URL(raw.target);if(!['https:','extension:'].includes(url.protocol)||url.username||url.password||raw.target.length>180)throw Error();target=(url.protocol==='extension:'?'extension:':url.origin)+url.pathname;}
    const page=cleanPath(raw.page);
    if(raw.source==='update-page'&&page!==`/extension/${raw.product}/updates`)throw Error();
    event={event_id:raw.event_id,view_id:raw.view_id,event_type:raw.event_type,page,source:raw.source,product:raw.product,version:raw.version,
      target,control:typeof raw.control==='string'?raw.control.replace(/[\u0000-\u001f\u007f]/g,'').slice(0,80):'',visible_ms:raw.visible_ms,elapsed_ms:raw.elapsed_ms,
      occurred_at:new Date().toISOString(),location:{country:geo(req,'x-vercel-ip-country',80),city:geo(req,'x-vercel-ip-city',120),region:''}};
  }catch{return res.status(400).json({error:'invalid_activity'});}
  let receiver=process.env.RECEIVER_ACTIVITY_URL;
  if(!receiver&&process.env.RECEIVER_EXTENSION_CLICK_URL){try{const url=new URL(process.env.RECEIVER_EXTENSION_CLICK_URL);if(url.pathname.endsWith('/api/extension-click')){url.pathname=url.pathname.replace(/extension-click$/,'activity-event');url.search='';url.hash='';receiver=url.href;}}catch{}}
  if(!receiver)return res.status(202).json({accepted:true,stored:false});
  const headers={'content-type':'application/json'};if(process.env.RECEIVER_TOKEN)headers['x-receiver-token']=process.env.RECEIVER_TOKEN;
  try{const response=await fetch(receiver,{method:'POST',headers,body:JSON.stringify(event),signal:AbortSignal.timeout(900)});return res.status(202).json({accepted:true,stored:response.ok});}
  catch{return res.status(202).json({accepted:true,stored:false});}
};
