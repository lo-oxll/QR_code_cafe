const express=require("express"),fs=require("fs"),crypto=require("crypto");
const PIN=process.env.ADMIN_PIN||String(crypto.randomInt(100000,999999));
const DISC=[250,500,750,1000],MIN=3000;
const day=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Baghdad"});
const seed={"مشروبات ساخنة":{"إسبريسو":2000,"كابتشينو":3500,"لاتيه":3500,"قهوة تركية":2000,"شاي":1000,"هوت شوكليت":3500},"مشروبات باردة":{"آيس لاتيه":4000,"آيس أمريكانو":3000,"ميلك شيك":4500},"مشروبات غازية":{"بيبسي":1000,"سفن أب":1000,"موهيتو":3500},"مشروبات طبيعية":{"عصير برتقال":3000,"عصير رمان":3500,"ليمون ونعناع":2500},"كيك وكعك":{"تشيز كيك":4500,"كيك شوكولاتة":4000,"كعك بالسمسم":1500,"كرواسون":2500},"كوكيز وحلويات":{"كوكيز شوكولاتة":2000,"براوني":3000,"دونات":2000}};
let db={orders:[],menu:Object.entries(seed).flatMap(([cat,o])=>Object.entries(o).map(([name,price])=>({cat,name,price,on:true}))).map((x,i)=>({id:i+1,...x}))};
let pool,queue=Promise.resolve();
if(process.env.DATABASE_URL){const{Pool}=require("pg");pool=new Pool({connectionString:process.env.DATABASE_URL})}
async function load(){if(!pool){if(fs.existsSync("data.json"))db=JSON.parse(fs.readFileSync("data.json"));return}
await pool.query("CREATE TABLE IF NOT EXISTS store(id int PRIMARY KEY,data jsonb)");
const r=await pool.query("SELECT data FROM store WHERE id=1");if(r.rows[0])db=r.rows[0].data}
function save(){const j=JSON.stringify(db);queue=queue.catch(()=>{}).then(()=>pool?pool.query("INSERT INTO store VALUES(1,$1) ON CONFLICT(id) DO UPDATE SET data=$1",[j]):fs.promises.writeFile("data.json",j));return queue}
const app=express();app.set("trust proxy",1);app.use(express.json({limit:"20kb"}),express.static("public"));
const route=f=>(q,r)=>Promise.resolve(f(q,r)).catch(e=>{console.error(e);r.status(500).json({error:"خطأ في السيرفر"})});
const bad=(r,m,c=400)=>r.status(c).json({error:m});
const who=b=>({name:String(b.name||"").trim().slice(0,40),phone:String(b.phone||"").replace(/\D/g,"").slice(0,15)});
function info({name,phone}){const mine=db.orders.filter(o=>o.phone===phone&&!o.cancel),paid=mine.filter(o=>o.paid),days=new Set(paid.map(o=>o.day).filter(d=>d!==day()));
const used=mine.some(o=>o.day===day()&&o.d>0);
return{visits:days.size,discount:used?0:DISC[Math.min(days.size,3)],min:MIN,history:paid.filter(o=>o.name===name)}}
app.get("/api/menu",(q,r)=>r.json(db.menu.filter(i=>i.on)));
app.post("/api/me",(q,r)=>{const u=who(q.body);if(!u.name||u.phone.length<10)return bad(r,"اكتب الاسم ورقم هاتف صحيح");
const x=info(u),h=x.history,count={};h.forEach(o=>o.lines.forEach(l=>count[l.id]=(count[l.id]||0)+l.q));
const cats={};db.menu.forEach(i=>{if(count[i.id])cats[i.cat]=(cats[i.cat]||0)+count[i.id]});
r.json({visits:x.visits,discount:x.discount,min:MIN,last:h.length?h[h.length-1].lines:null,suggest:h.length?db.menu.filter(i=>i.on&&!count[i.id]).sort((a,b)=>(cats[b.cat]||0)-(cats[a.cat]||0)).slice(0,2).map(i=>i.id):[]})});
app.post("/api/order",route(async(q,r)=>{const b=q.body,u=who(b),table=+b.table;
if(!u.name||u.phone.length<10||!Number.isInteger(table)||table<1||table>200)return bad(r,"تأكد من الاسم والهاتف ورقم الطاولة");
const lines=db.menu.filter(i=>i.on).map(i=>({id:i.id,name:i.name,price:i.price,q:Number((b.items||{})[i.id])||0})).filter(l=>Number.isInteger(l.q)&&l.q>0&&l.q<=20);
if(!lines.length)return bad(r,"اختر صنفاً واحداً على الأقل");
const sub=lines.reduce((s,l)=>s+l.price*l.q,0),d=sub>=MIN?info(u).discount:0;
const o={id:crypto.randomBytes(3).toString("hex").toUpperCase(),...u,table,lines,note:String(b.note||"").slice(0,200),ads:!!b.ads,sub,d,total:sub-d,day:day(),paid:false,served:false};
db.orders.push(o);await save();r.json(o)}));
const tokens=new Map(),fails=new Map();
app.post("/api/admin/login",(q,r)=>{let f=fails.get(q.ip);if(!f||Date.now()>f.until)f={n:0,until:Date.now()+9e5};
if(f.n>=5)return bad(r,"محاولات كثيرة، انتظر ربع ساعة",429);
if(String(q.body.pin)!==PIN){f.n++;fails.set(q.ip,f);return bad(r,"الرمز غير صحيح",401)}
const t=crypto.randomBytes(24).toString("hex");tokens.set(t,Date.now()+432e5);r.json({token:t})});
app.use("/api/admin",(q,r,next)=>tokens.get(q.get("x-token"))>Date.now()?next():bad(r,"سجل الدخول",401));
app.get("/api/admin/data",(q,r)=>{const rep=p=>{const a=db.orders.filter(o=>o.paid&&!o.cancel&&o.day.startsWith(p)),c={};a.forEach(o=>o.lines.forEach(l=>c[l.name]=(c[l.name]||0)+l.q));
return{n:a.length,total:a.reduce((s,o)=>s+o.total,0),disc:a.reduce((s,o)=>s+o.d,0),top:Object.entries(c).sort((x,y)=>y[1]-x[1]).slice(0,3).map(x=>x[0]).join("، ")}};
r.json({open:db.orders.filter(o=>!o.cancel&&(!o.paid||!o.served)),today:rep(day()),month:rep(day().slice(0,7)),menu:db.menu})});
app.post("/api/admin/order",route(async(q,r)=>{const o=db.orders.find(o=>o.id===q.body.id),a=q.body.action;
if(!o||!["paid","served","cancel"].includes(a)||(a==="cancel"&&o.paid))return bad(r,"غير ممكن");o[a]=true;await save();r.json({})}));
app.post("/api/admin/item",route(async(q,r)=>{const b=q.body,price=+b.price;let i=db.menu.find(i=>i.id===b.id);
if(!Number.isInteger(price)||price<0)return bad(r,"سعر غير صحيح");
if(!i){const name=String(b.name||"").trim(),cat=String(b.cat||"").trim();if(!name||!cat)return bad(r,"اكتب القسم والاسم");i={id:Math.max(0,...db.menu.map(x=>x.id))+1,name,cat};db.menu.push(i)}
i.price=price;i.on=!!b.on;await save();r.json({})}));
app.post("/api/admin/forget",route(async(q,r)=>{const p=who(q.body).phone,n=db.orders.length;db.orders=db.orders.filter(o=>o.phone!==p);await save();r.json({n:n-db.orders.length})}));
load().then(()=>app.listen(process.env.PORT||3000,()=>console.log("جاهز",process.env.ADMIN_PIN?"":"رمز الإدارة المؤقت: "+PIN))).catch(e=>{console.error(e);process.exit(1)});
