const $=id=>document.getElementById(id),app=$("app");
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const num=s=>s.replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\D/g,"");
const money=v=>v.toLocaleString("en")+" د.ع";
const list=l=>l.map(x=>esc(x.name)+" × "+x.q).join("، ");
let me,info,menu,cart={},note="",token="",timer;
async function api(u,body){const r=await fetch("/api/"+u,{method:body?"POST":"GET",headers:{"Content-Type":"application/json","x-token":token},body:body&&JSON.stringify(body)});const j=await r.json();if(!r.ok)throw Error(j.error);return j}
const fail=e=>alert(e.message);
function qr(text){qrcode.stringToBytes=qrcode.stringToBytesFuncs["UTF-8"];const q=qrcode(0,"M");q.addData(text);q.make();return q.createImgTag(5,4)}
function home(){clearInterval(timer);cart={};note="";token="";
app.innerHTML=`<h1>أهلاً بك في <bdi>QR Code</bdi></h1><div class="box"><input id="n" placeholder="اسمك"><input id="p" inputmode="tel" placeholder="رقم الهاتف"><input id="t" inputmode="numeric" placeholder="رقم الطاولة" value="${esc(new URLSearchParams(location.search).get("t")||"")}">
<p class="mute">نحفظ اسمك ورقمك وطلباتك لحساب الخصم وتذكّر ذوقك. لحذفها اطلب من الكاشير.</p><label><input type="checkbox" id="ads" style="width:auto"> أوافق على استلام العروض</label><button class="full" onclick="enter()">ابدأ الطلب</button></div><button class="alt" onclick="gate()">دخول الإدارة</button>`}
async function enter(){me={name:$("n").value.trim(),phone:num($("p").value),table:+num($("t").value),ads:$("ads").checked};
if(!me.table)return alert("اكتب رقم الطاولة");try{info=await api("me",me);menu=await api("menu");draw()}catch(e){fail(e)}}
function add(id,q){cart[id]=Math.min(20,Math.max(0,(cart[id]||0)+q));draw()}
function again(){cart={};info.last.forEach(l=>{if(menu.some(i=>i.id===l.id))cart[l.id]=l.q});draw()}
function draw(){const y=scrollY;const sub=menu.reduce((s,i)=>s+i.price*(cart[i.id]||0),0),d=sub>=info.min?info.discount:0;
let s=`<h1>${info.last?"نورتنا من جديد":"أهلاً وسهلاً"} يا ${esc(me.name)}</h1><p class="mute">${info.discount?`خصمك ${money(info.discount)} للطلب من ${money(info.min)}`:"استعملت خصم اليوم"}</p>`;
if(info.last)s+=`<div class="box hi"><h2>نفس طلبك السابق؟</h2><p>${list(info.last)}</p><button onclick="again()">نعم</button>${menu.filter(i=>info.suggest.includes(i.id)).map(i=>`<div class="row"><span>جرّب ${esc(i.name)}</span><button class="alt" onclick="add(${i.id},1)">أضف</button></div>`).join("")}</div>`;
for(const c of new Set(menu.map(i=>i.cat)))s+=`<div class="box"><h2>${esc(c)}</h2>${menu.filter(i=>i.cat===c).map(i=>`<div class="row"><span>${esc(i.name)}<br><small class="mute">${money(i.price)}</small></span><span><button class="q" onclick="add(${i.id},1)">+</button> <b>${cart[i.id]||0}</b> <button class="q alt" onclick="add(${i.id},-1)">−</button></span></div>`).join("")}</div>`;
s+=`<textarea placeholder="ملاحظات (سكر قليل، بدون ثلج...)" oninput="note=this.value">${esc(note)}</textarea><div class="box hi"><p>المجموع ${money(sub)}، الخصم ${money(d)}</p><h2>الإجمالي ${money(sub-d)}</h2><button class="full" onclick="send(this)">أرسل الطلب</button></div>`;
app.innerHTML=s;scrollTo(0,y)}
async function send(btn){btn.disabled=true;try{const o=await api("order",{...me,items:cart,note});
app.innerHTML=`<h1>شكراً يا ${esc(o.name)}، أنت من أهل المكان</h1><p>وصل طلبك. اعرض الرمز على الكاشير للدفع.</p><div id="qr">${qr([`QR Code`,`طلب ${o.id}`,`طاولة ${o.table}`,`الزبون ${o.name}`,...o.lines.map(l=>`${l.name} × ${l.q} = ${l.price*l.q}`),`الخصم ${o.d}`,`الإجمالي ${o.total} د.ع`].join("\n"))}</div><h2>الإجمالي ${money(o.total)}</h2><button class="full alt" onclick="home()">طلب جديد</button>`}catch(e){btn.disabled=false;fail(e)}}
function gate(){app.innerHTML=`<h1>الإدارة</h1><input id="pin" type="password" placeholder="الرمز السري"><button class="full" onclick="login()">دخول</button><button class="full alt" onclick="home()">رجوع</button>`}
async function login(){try{token=(await api("admin/login",{pin:$("pin").value})).token;
app.innerHTML=`<div class="noprint"><div id="live"></div><h2>المنيو</h2><div id="menu"></div><div class="box"><input id="nc" placeholder="القسم"><input id="nn" placeholder="اسم الصنف"><input id="np" inputmode="numeric" placeholder="السعر"><button onclick="newItem()">أضف صنفاً</button></div><div class="box"><input id="del" inputmode="tel" placeholder="هاتف زبون طلب حذف بياناته"><button onclick="forget()">احذف بياناته</button></div><h2>رموز الطاولات</h2><input id="count" inputmode="numeric" placeholder="عدد الطاولات"><button onclick="tables()">أنشئ الرموز</button> <button class="alt" onclick="print()">اطبع</button> <button class="alt" onclick="home()">خروج</button></div><div id="codes"></div>`;
await refresh();drawMenu();timer=setInterval(()=>refresh().catch(()=>{}),6000)}catch(e){fail(e)}}
let data;
async function refresh(){data=await api("admin/data");const rep=(t,r)=>`<p><b>${t}:</b> ${money(r.total)}، ${r.n} طلب، خصومات ${money(r.disc)}<br><span class="mute">الأكثر طلباً: ${esc(r.top||"لا يوجد")}</span></p>`;
$("live").innerHTML=`<h1>الطلبات</h1><div class="box hi">${rep("اليوم",data.today)}${rep("الشهر",data.month)}</div>`+data.open.map(o=>`<div class="box"><b>طاولة ${o.table}، طلب ${o.id}</b><p>${list(o.lines)}</p><p class="mute">${esc(o.note)}</p><p>الإجمالي ${money(o.total)}. قل: «تفضل ${esc(o.name)}، نورتنا»</p>${o.served?"":`<button class="alt" onclick="act('${o.id}','served')">تم التقديم</button>`} ${o.paid?"":`<button onclick="act('${o.id}','paid')">تم الدفع</button> <button class="alt" onclick="act('${o.id}','cancel')">إلغاء</button>`}</div>`).join("")}
async function act(id,action){try{await api("admin/order",{id,action});await refresh()}catch(e){fail(e)}}
function drawMenu(){$("menu").innerHTML=data.menu.map(i=>`<div class="row"><span>${esc(i.name)}</span><input id="pr${i.id}" value="${i.price}" style="width:90px"><label><input type="checkbox" id="on${i.id}" style="width:auto" ${i.on?"checked":""}>متوفر</label><button onclick="saveItem(${i.id})">حفظ</button></div>`).join("")}
async function put(body){try{await api("admin/item",body);await refresh();drawMenu();alert("تم الحفظ")}catch(e){fail(e)}}
const saveItem=id=>put({id,price:num($("pr"+id).value),on:$("on"+id).checked});
const newItem=()=>put({cat:$("nc").value,name:$("nn").value,price:num($("np").value),on:true});
async function forget(){if(!confirm("حذف كل طلبات هذا الرقم نهائياً؟ ستتغير تقارير المبيعات."))return;try{const j=await api("admin/forget",{phone:num($("del").value)});alert("حُذف "+j.n+" طلب");await refresh()}catch(e){fail(e)}}
function tables(){const n=Math.min(100,+num($("count").value));$("codes").innerHTML=Array.from({length:n},(_,i)=>`<div class="box" style="text-align:center;break-inside:avoid"><h2>طاولة ${i+1}</h2><div id="qr">${qr(location.origin+"/?t="+(i+1))}</div></div>`).join("")}
home();
