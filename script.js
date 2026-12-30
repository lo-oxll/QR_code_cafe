const MENU={"مشروبات ساخنة":[["إسبريسو",2000],["كابتشينو",3500],["لاتيه",3500],["قهوة تركية",2000],["شاي",1000],["هوت شوكليت",3500]],"مشروبات باردة":[["آيس لاتيه",4000],["آيس أمريكانو",3000],["فرابتشينو",5000],["ميلك شيك",4500]],"مشروبات غازية":[["بيبسي",1000],["سفن أب",1000],["ميرندا",1000],["موهيتو",3500]],"مشروبات طبيعية":[["عصير برتقال",3000],["عصير رمان",3500],["ليمون ونعناع",2500],["موز وحليب",3000]],"كيك وكعك":[["تشيز كيك",4500],["كيك شوكولاتة",4000],["ريد فلفت",4000],["كعك بالسمسم",1500],["كرواسون",2500]],"كوكيز وحلويات":[["كوكيز شوكولاتة",2000],["براوني",3000],["دونات",2000],["مافن",2500]]};
const PIN="1234",DISC=[250,500,750,1000];
const ITEMS=Object.entries(MENU).flatMap(([c,a])=>a.map(([n,p])=>({c,n,p})));
const price=n=>ITEMS.find(i=>i.n===n).p;
let mem={orders:[]},me=null,cart={},note="",cashier=false;
const load=()=>{try{mem=JSON.parse(localStorage.getItem("qrcafe1"))||mem}catch(e){}return mem};
const save=()=>{try{localStorage.setItem("qrcafe1",JSON.stringify(mem))}catch(e){}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num=s=>s.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g,"");
const money=v=>v.toLocaleString("en")+" د.ع";
const $=id=>document.getElementById(id),app=$("app");
const paid=ph=>load().orders.filter(o=>o.phone===ph&&o.paid);
const total=c=>Object.entries(c).reduce((s,[n,q])=>s+price(n)*q,0);
const lines=c=>Object.entries(c).map(([n,q])=>n+" × "+q).join("، ");
const disc=(ph,sub)=>Math.min(sub,DISC[Math.min(paid(ph).length,3)]);

function login(){cashier=false;me=null;cart={};note="";
const t=(location.hash.match(/^#t(\d+)$/)||[])[1]||"";
app.innerHTML=`<h1>أهلاً بك في <bdi>QR Code</bdi></h1><p class="mute">عرّفنا بنفسك حتى تبدأ الطلب، وخصمك يكبر مع كل زيارة.</p>
<div class="box"><input id="n" placeholder="اسمك"><input id="p" inputmode="tel" placeholder="رقم الهاتف"><input id="t" inputmode="numeric" placeholder="رقم الطاولة" value="${t}"><p id="err" class="mute" role="alert"></p><button class="full" onclick="enter()">ابدأ الطلب</button></div>
<button class="alt" onclick="gate()">دخول الكاشير</button>`}
function enter(){const name=$("n").value.trim(),phone=num($("p").value),table=num($("t").value);
if(!name||phone.length<10||!table){$("err").textContent="اكتب الاسم ورقم هاتف صحيح ورقم الطاولة.";return}
me={name,phone,table};menu()}

function suggest(h){const count={};h.forEach(o=>Object.entries(o.items).forEach(([n,q])=>count[n]=(count[n]||0)+q));
const known=ITEMS.filter(i=>count[i.n]);const cats={};known.forEach(i=>cats[i.c]=(cats[i.c]||0)+count[i.n]);
return ITEMS.filter(i=>!count[i.n]).sort((a,b)=>(cats[b.c]||0)-(cats[a.c]||0)).slice(0,2)}

function menu(){const h=paid(me.phone),last=h[h.length-1];
let s=`<h1>${h.length?"نورتنا من جديد":"أهلاً وسهلاً"} يا ${esc(me.name)}</h1><p class="mute">طاولة ${me.table}. خصم هذه الزيارة ${money(DISC[Math.min(h.length,3)])}</p>`;
if(last){s+=`<div class="box hi"><h2>تحب نفس طلبك السابق؟</h2><p>${esc(lines(last.items))}</p><button class="full" onclick="again()">نعم، نفس الطلب</button></div>`;
const g=suggest(h);if(g.length)s+=`<div class="box"><h2>أو جرّب شيئاً على ذوقك</h2>${g.map(i=>`<div class="row"><span>${i.n} (${money(i.p)})</span><button class="alt" onclick="add('${i.n}',1)">أضف</button></div>`).join("")}</div>`}
for(const[c,a]of Object.entries(MENU))s+=`<div class="box"><h2>${c}</h2>${a.map(([n,p])=>`<div class="row"><span>${n}<br><small class="mute">${money(p)}</small></span><span><button class="q" aria-label="زيادة" onclick="add('${n}',1)">+</button> <b>${cart[n]||0}</b> <button class="q alt" aria-label="إنقاص" onclick="add('${n}',-1)">−</button></span></div>`).join("")}</div>`;
const sub=total(cart),d=disc(me.phone,sub);
s+=`<textarea placeholder="ملاحظات (سكر قليل، بدون ثلج...)" oninput="note=this.value">${esc(note)}</textarea><div class="box hi"><div class="row"><span>المجموع</span><span>${money(sub)}</span></div><div class="row"><span>الخصم</span><span>${money(d)}</span></div><div class="row"><b>الإجمالي</b><b>${money(sub-d)}</b></div><button class="full" onclick="order()">أرسل الطلب وأظهر رمز الدفع</button><p id="err" class="mute" role="alert"></p></div>`;
const y=scrollY;app.innerHTML=s;scrollTo(0,y)}
function add(n,q){cart[n]=(cart[n]||0)+q;if(cart[n]<=0)delete cart[n];menu()}
function again(){cart={...paid(me.phone).pop().items};menu()}

function order(){const sub=total(cart);if(!sub){$("err").textContent="اختر صنفاً واحداً على الأقل.";return}
load();const d=disc(me.phone,sub);
const o={id:Date.now().toString(36).slice(-5).toUpperCase(),...me,items:{...cart},note,sub,d,total:sub-d,paid:false,served:false,at:new Date().toDateString()};
mem.orders.push(o);save();
app.innerHTML=`<h1>شكراً يا ${esc(o.name)}، أنت من أهل المكان</h1><p>اعرض الرمز على الكاشير للدفع.</p><div id="qr"></div><div class="box"><p>طلب ${o.id}، طاولة ${o.table}</p><p>${esc(lines(o.items))}</p><p class="mute">المجموع ${money(o.sub)}، الخصم ${money(o.d)}</p><h2>الإجمالي ${money(o.total)}</h2></div><button class="full alt" onclick="login()">زبون جديد</button>`;
const text=[`QR Code`,`طلب ${o.id}`,`الطاولة: ${o.table}`,`الزبون: ${o.name}`,...Object.entries(o.items).map(([n,q])=>`${n} × ${q} = ${price(n)*q}`),`المجموع: ${o.sub}`,`الخصم: ${o.d}`,`الإجمالي: ${o.total} د.ع`].join("\n");
try{qrcode.stringToBytes=qrcode.stringToBytesFuncs["UTF-8"];const q=qrcode(0,"M");q.addData(text);q.make();$("qr").innerHTML=q.createImgTag(5,4)}catch(e){$("qr").textContent="تعذر إنشاء الرمز، أعطِ الكاشير رقم الطلب "+o.id}}

function gate(){app.innerHTML=`<h1>الكاشير</h1><input id="pin" type="password" inputmode="numeric" placeholder="الرمز السري (التجريبي 1234)"><button class="full" onclick="$('pin').value===PIN&&desk()">دخول</button><button class="full alt" onclick="login()">رجوع</button>`}
function desk(){cashier=true;load();const today=mem.orders.filter(o=>o.paid&&o.at===new Date().toDateString()),c={};
today.forEach(o=>Object.entries(o.items).forEach(([n,q])=>c[n]=(c[n]||0)+q));
const top=Object.entries(c).sort((a,b)=>b[1]-a[1])[0];
const open=mem.orders.filter(o=>!o.paid||!o.served);
app.innerHTML=`<h1>الكاشير</h1><div class="box hi"><p>مبيعات اليوم: <b>${money(today.reduce((s,o)=>s+o.total,0))}</b></p><p>طلبات مدفوعة: ${today.length}</p><p>الأكثر طلباً: ${top?top[0]:"لا يوجد بعد"}</p></div>`+(open.map(o=>`<div class="box"><b>طاولة ${o.table}، طلب ${o.id}</b><p>${esc(lines(o.items))}</p>${o.note?`<p class="mute">ملاحظة: ${esc(o.note)}</p>`:""}<p>الإجمالي ${money(o.total)}</p><p class="mute">عند التقديم قل: «تفضل ${esc(o.name)}، نورتنا»</p>${o.served?"":`<button class="alt" onclick="mark('${o.id}','served')">تم التقديم</button>`} ${o.paid?"":`<button onclick="mark('${o.id}','paid')">تم الدفع</button>`}</div>`).join("")||"<p>لا توجد طلبات مفتوحة.</p>")+`<button class="full alt" onclick="login()">خروج</button>`}
function mark(id,k){load();const o=mem.orders.find(o=>o.id===id);o[k]=true;save();desk()}
addEventListener("storage",()=>{if(cashier)desk()});
login();
