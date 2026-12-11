[app.js](https://github.com/user-attachments/files/36190644/app.js)
(function(){
// ====== AJUSTE OBLIGATORIO ======
// Pega aquí la dirección que te da Google Apps Script al publicar (termina en /exec)
var API='';
// ================================
var KEY='sellos-card-v3',NKEY='sellos-name',IKEY='sellos-id';
var $=function(s){return document.querySelector(s)};
var tab='C',sub='Q',pin='',pending='',busy=false,newIdx=-1,lastCode='',exp=0,rows=[],armId='';

function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e}
function toast(t,k){var b=$('#toast');b.textContent=t;b.className=t?k:''}
function rnd(){var a='abcdefghijklmnopqrstuvwxyz0123456789',s='';for(var i=0;i<20;i++)s+=a[Math.floor(Math.random()*36)];return s}
function get(k){try{return localStorage.getItem(k)}catch(e){return null}}
function put(k,v){try{localStorage.setItem(k,v)}catch(e){}}
var ID=get(IKEY);if(!ID){ID=rnd();put(IKEY,ID)}
function cardLoad(){try{return JSON.parse(get(KEY))||{stamps:0,free:0}}catch(e){return{stamps:0,free:0}}}
function cardSave(r){put(KEY,JSON.stringify({stamps:r.stamps||0,free:r.free||0}))}

function api(p){
  if(!API)return Promise.reject({code:'noapi'});
  var q=Object.keys(p).map(function(k){return encodeURIComponent(k)+'='+encodeURIComponent(p[k])}).join('&');
  var ctl=new AbortController(),t=setTimeout(function(){ctl.abort()},15000);
  return fetch(API+(API.indexOf('?')>-1?'&':'?')+q,{signal:ctl.signal}).then(function(r){return r.json()})
    .then(function(j){clearTimeout(t);return j}).catch(function(){clearTimeout(t);throw{code:'net'}});
}
function netErr(e){toast(e&&e.code==='noapi'?'Falta conectar la app con Google (ver pasos de configuración).':'No hay conexión. Inténtalo otra vez.','err')}

/* ---------- CLIENTE ---------- */
function readHash(){
  var m=/^#sello-([a-z0-9]{6})$/.exec(location.hash);
  if(!m)return;
  pending=m[1];
  try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
  toast('¡QR leído! Escribe tu nombre y toca el botón rojo.','ok');
}
var MSG={code:'Este QR ya venció o ya lo usó otra persona. Pídele al barbero el QR actual.',
  cooldown:'Ya pusiste un sello hace poco. Vuelve en tu próximo corte.',
  full:'Tu tarjeta está completa: el barbero te canjea tu corte gratis.',
  data:'Escribe tu nombre para poner el sello.',busy:'Hay mucha actividad, inténtalo otra vez.'};

function press(){
  var name=($('#nm').value||'').trim().slice(0,40);
  if(!name)return toast(MSG.data,'err');
  if(busy)return;busy=true;put(NKEY,name);
  $('#go').disabled=true;$('#go').textContent='PONIENDO SELLO…';
  api({action:'stamp',id:ID,name:name,code:pending}).then(function(r){
    busy=false;
    if(r.ok){
      pending='';cardSave(r);newIdx=r.stamps-1;
      toast(r.stamps>=10?'¡Sello 10! Tu próximo corte es GRATIS.':'¡Sello puesto! Te faltan '+(10-r.stamps)+' para tu corte gratis.','ok');
    }else{
      if(r.err==='code')pending='';
      toast(MSG[r.err]||'No se pudo poner el sello.','err');
    }
    renderCard();
  }).catch(function(e){busy=false;netErr(e);renderCard()});
}

function renderCard(){
  var c=cardLoad(),n=Math.min(c.stamps,10),won=n>=10,can=!!pending&&!won,box=$('#cardBox');
  box.textContent='';
  if(!API)box.appendChild(el('div','warn','La app todavía no está conectada con tu Google Sheet. Completa los pasos de configuración.'));
  if(can){
    var lab=el('p','lead','Tu nombre');
    var inp=el('input','txt');inp.id='nm';inp.maxLength=40;inp.placeholder='Ej. Adriano';inp.value=get(NKEY)||'';inp.setAttribute('aria-label','Tu nombre');
    var b=el('button','btn red','✂ PONER MI SELLO');b.id='go';b.onclick=press;
    box.appendChild(lab);box.appendChild(inp);box.appendChild(b);
  }
  var card=el('div','card'+(won?' win':'')),top=el('div','top');
  top.appendChild(el('h2',null,get(NKEY)?'Hola, '+get(NKEY):'Mi tarjeta'));
  top.appendChild(el('div','count',n+' / 10'));
  card.appendChild(top);
  var g=el('div','grid');
  for(var i=0;i<10;i++){
    var on=i<n,free=i===9,s=el('div','slot'+(on?' on':'')+(free?' free':'')+(i===n&&can?' next':'')+(i===newIdx?' new':''));
    s.textContent=free?(on?'★':'GRATIS'):(on?'✂':String(i+1));g.appendChild(s);
  }
  card.appendChild(g);
  if(won){card.appendChild(el('div','win-msg','¡Corte gratis!'));card.appendChild(el('div','meta','Muéstrale esta pantalla al barbero. Él te lo canjea.'))}
  else if(!can)card.appendChild(el('div','meta','Al terminar tu corte, escanea el QR del barbero. Te faltan '+(10-n)+(10-n===1?' sello':' sellos')+' para tu corte gratis.'));
  if(c.free)card.appendChild(el('div','meta','Cortes gratis canjeados: '+c.free));
  box.appendChild(card);
}
function syncCard(){
  if(!API)return;
  api({action:'card',id:ID}).then(function(r){if(r.ok&&r.found){cardSave(r);if(!busy&&tab==='C')renderCard()}}).catch(function(){});
}

/* ---------- BARBERO ---------- */
function drawQr(code){
  var box=$('#qr');box.textContent='';
  if(location.protocol==='file:'){box.appendChild(el('div','warn','Este archivo aún no está en internet. Súbelo a Netlify y abre esa dirección para ver el QR.'));return}
  var link=location.origin+location.pathname+'#sello-'+code;
  try{var q=qrcode(0,'M');q.addData(link);q.make();box.innerHTML=q.createSvgTag({cellSize:6,margin:0,scalable:true})}
  catch(e){box.appendChild(el('code',null,link))}
}
function pollQr(){
  if(tab!=='B'||sub!=='Q'||!pin)return;
  api({action:'qr',pin:pin}).then(function(r){
    if(!r.ok)return;
    if(r.code!==lastCode){
      if(lastCode&&Date.now()<exp-3000)toast('✓ Un cliente acaba de poner su sello. QR renovado.','ok');
      lastCode=r.code;drawQr(r.code);
    }
    exp=r.exp;
  }).catch(function(){});
}
function tick(){
  if(tab!=='B'||sub!=='Q'||!exp)return;
  var left=Math.max(0,exp-Date.now());
  $('#timer').textContent='Se renueva en '+Math.floor(left/60000)+':'+('0'+Math.floor(left%60000/1000)).slice(-2);
}
function fmt(ms){
  if(!ms)return 'sin visitas';
  var d=new Date(ms);return d.toLocaleDateString('es',{day:'numeric',month:'short'})+' '+d.toLocaleTimeString('es',{hour:'2-digit',minute:'2-digit'});
}
function act(a,id,extra){
  var p={action:a,pin:pin,id:id};for(var k in extra)p[k]=extra[k];
  api(p).then(function(r){if(!r.ok)toast('No se pudo hacer el cambio.','err');loadList()}).catch(netErr);
}
function renderList(){
  var q=($('#q').value||'').trim().toLowerCase(),list=$('#list');list.textContent='';
  var f=rows.filter(function(r){return !q||r.name.toLowerCase().indexOf(q)>-1});
  if(!f.length){list.appendChild(el('div','empty',rows.length?'Sin resultados.':'Aún no hay clientes. Aparecerán cuando escaneen tu QR.'));return}
  list.appendChild(el('p','meta',rows.length+(rows.length===1?' cliente registrado':' clientes registrados')));
  f.forEach(function(r){
    var won=r.stamps>=10,row=el('div','row'+(won?' win':'')),top=el('div','top');
    top.appendChild(el('div','nm',r.name));top.appendChild(el('div','count',r.stamps+'/10'));
    row.appendChild(top);
    var bar=el('div','bar'),b=el('b');b.style.width=(r.stamps*10)+'%';bar.appendChild(b);row.appendChild(bar);
    row.appendChild(el('div','meta','Último sello: '+fmt(r.last)+(r.free?' · Gratis canjeados: '+r.free:'')));
    var a=el('div','acts');
    if(won){
      var g=el('button','btn gold',armId===r.id?'¿CONFIRMAR CANJE?':'CANJEAR CORTE GRATIS');
      g.onclick=function(){if(armId!==r.id){armId=r.id;return renderList()}armId='';act('redeem',r.id)};
      a.appendChild(g);
    }
    var m=el('button','btn ghost sm','−');m.title='Quitar un sello';m.disabled=r.stamps<1;m.onclick=function(){act('fix',r.id,{delta:-1})};
    var p=el('button','btn ghost sm','+');p.title='Agregar un sello';p.disabled=won;p.onclick=function(){act('fix',r.id,{delta:1})};
    a.appendChild(m);a.appendChild(p);row.appendChild(a);list.appendChild(row);
  });
}
function loadList(){
  api({action:'list',pin:pin}).then(function(r){
    if(!r.ok)return toast('PIN incorrecto.','err');
    rows=r.rows||[];renderList();
  }).catch(netErr);
}

function show(t){
  tab=t;$('#vC').hidden=t!=='C';$('#vB').hidden=t!=='B';
  $('#tabC').setAttribute('aria-selected',t==='C');$('#tabB').setAttribute('aria-selected',t==='B');
  if(t==='C'){renderCard();syncCard()}
  else if(pin){setSub(sub)}
}
function setSub(s){
  sub=s;$('#pQ').hidden=s!=='Q';$('#pL').hidden=s!=='L';
  $('#sQ').setAttribute('aria-selected',s==='Q');$('#sL').setAttribute('aria-selected',s==='L');
  if(s==='Q'){lastCode='';exp=0;pollQr()}else loadList();
}
$('#tabC').onclick=function(){show('C')};
$('#tabB').onclick=function(){show('B')};
$('#sQ').onclick=function(){setSub('Q')};
$('#sL').onclick=function(){setSub('L')};
$('#refresh').onclick=loadList;
$('#q').oninput=renderList;
$('#pinGo').onclick=function(){
  var v=$('#pin').value;
  api({action:'qr',pin:v}).then(function(r){
    if(!r.ok)return toast('PIN incorrecto.','err');
    pin=v;$('#pin').value='';toast('','');$('#pinBox').hidden=true;$('#barber').hidden=false;setSub('Q');
  }).catch(netErr);
};
window.addEventListener('hashchange',function(){readHash();if(tab==='C')renderCard()});
setInterval(pollQr,4000);setInterval(tick,1000);

readHash();renderCard();syncCard();
if('serviceWorker' in navigator&&location.protocol!=='file:'){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){})})}
})();
