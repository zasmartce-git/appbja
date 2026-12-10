const $=s=>document.querySelector(s), ls=localStorage;
let token=ls.token, S=JSON.parse(ls.cache||'null'), page='home', filter='semua', q='', period='hari', form='toko', from, to;
const pending={};
if(ls.dark)document.body.classList.add('dark');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const rp=n=>'Rp'+Math.round(n).toLocaleString('id-ID');
const day=(d=new Date())=>d.toLocaleDateString('sv');
const toast=m=>{const t=$('#toast');t.textContent=m;t.style.display='block';setTimeout(()=>t.style.display='none',3000)};
async function api(action,body={}){
  const r=await(await fetch(GAS_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...body})})).json();
  if(!r.success){if(r.expired)logout();throw Error(r.message)}
  return r;
}
function logout(){ls.removeItem('token');ls.removeItem('cache');token=S=null;render()}
const save=()=>ls.cache=JSON.stringify(S);
async function sync(){
  try{const r=await api('boot');if(!token)return;S=r;
    Object.values(pending).forEach(([t,d])=>{if(!S.data[t].some(x=>x.id===d.id))S.data[t].push(d)});
    save();if(page!=='add')render()}catch(e){toast(e.message)}
}
const all=()=>Object.entries(S.data).flatMap(([t,a])=>a.map(x=>({...x,t}))).sort((a,b)=>(b.tanggal+b.waktuInput).localeCompare(a.tanggal+a.waktuInput));
function sum(list){
  const s={toko:0,untung:0,modal:0,pindah:0};
  list.forEach(x=>{if(x.t==='toko')s.toko+=+x.jumlah;else if(x.t==='pindah')s.pindah+=+x.nominal;else s[x.jenis==='Modal'?'modal':'untung']+=+x.nominal});
  s.total=s.toko+s.untung;return s;
}
const stats=s=>`<div class="grid" style="margin-top:10px">${[['Pendapatan Toko',s.toko],['Keuntungan ATM',s.untung],['Total Pendapatan',s.total],['Modal ATM',s.modal]].map(([l,v])=>`<div class="card"><small>${l}</small><b>${rp(v)}</b></div>`).join('')}</div><div class="card row"><span>Pindah Saldo</span><b>${rp(s.pindah)}</b></div>`;
const ring=(pct,bg=`conic-gradient(var(--p) ${pct}%,#8883 0)`,label=Math.round(pct)+'%')=>`<div class="ring" style="background:${bg}"><b>${label}</b></div>`;
const item=x=>`<div class="card row"><div><b>${esc(x.t==='toko'?x.kategori:x.t==='atm'?x.channel+' · '+x.jenis:x.dari+' → '+x.ke)}</b><small>${x.tanggal} ${esc(x.keterangan)}${+x.biayaAdmin?' · admin '+rp(x.biayaAdmin):''}</small></div><div><b>${rp(x.jumlah??x.nominal)}</b>${S.user.peran==='Admin'&&page==='list'?`<button data-del="${esc(x.id)}" data-t="${x.t}">Hapus</button>`:''}</div></div>`;
const chips=(key,cur,opts)=>`<div class="chips">${opts.map(([v,l])=>`<button type="button" data-${key}="${v}" class="${v===cur?'on':''}">${l}</button>`).join('')}</div>`;
const sel=(n,o)=>`<select name="${n}">${o.map(x=>`<option>${x}</option>`).join('')}</select>`;
function listHtml(){return all().filter(x=>(filter==='semua'||x.t===filter)&&JSON.stringify(x).toLowerCase().includes(q)).slice(0,100).map(item).join('')||'<p class="card">Belum ada data.</p>'}
const views={
  home(){const l=all().filter(x=>x.tanggal===day()),s=sum(l),pct=S.target?Math.min(100,s.total/S.target*100):0;
    return `<small>Halo,</small><h1>${esc(S.user.nama)} 👋</h1><div class="card row">${ring(pct)}<div><b>Progres Harian</b><small>${rp(s.total)} dari ${rp(S.target)}</small></div></div>${stats(s)}<h3>Transaksi Hari Ini</h3>${l.map(item).join('')||'<p class="card">Belum ada transaksi.</p>'}`},
  list(){return `<h1>Riwayat</h1><input id="q" placeholder="Cari..." value="${esc(q)}">${chips('f',filter,[['semua','Semua'],['toko','Toko'],['atm','Mini ATM'],['pindah','Pindah']])}<div id="list">${listHtml()}</div>`},
  add(){const num=(n,l,req='required')=>`<input name="${n}" type="number" inputmode="numeric" min="${req?1:0}" placeholder="${l}" ${req}>`;
    return `<h1>Tambah Data</h1>${chips('form',form,[['toko','Toko'],['atm','Mini ATM'],['pindah','Pindah Saldo']])}<form><input name="tanggal" type="date" value="${day()}" required>${
    form==='toko'?sel('kategori',['ATK','Lainnya'])+sel('metodeBayar',['Tunai','QRIS','Transfer'])+num('jumlah','Jumlah'):
    form==='atm'?sel('channel',S.channels)+sel('jenis',['Keuntungan','Modal'])+num('nominal','Nominal'):
    '<small>Dari</small>'+sel('dari',S.channels)+'<small>Ke</small>'+sel('ke',S.channels)+num('nominal','Nominal')+num('biayaAdmin','Biaya admin (opsional)','')
    }<input name="keterangan" placeholder="Keterangan" maxlength="200"><button class="main">Simpan</button></form>`},
  stat(){const now=new Date(),mon=new Date(now);mon.setDate(now.getDate()-(now.getDay()+6)%7);
    const a=period==='kustom'?from||day():period==='minggu'?day(mon):period==='bulan'?day().slice(0,8)+'01':day(), b=period==='kustom'?to||day():day();
    const l=all().filter(x=>x.tanggal>=a&&x.tanggal<=b),s=sum(l),p=s.total?s.toko/s.total*100:0;
    const dates=[...new Set(l.map(x=>x.tanggal))].sort(),days=dates.map(d=>[d,sum(l.filter(x=>x.tanggal===d))]),max=Math.max(1,...days.map(d=>d[1].total));
    return `<h1>Analitik</h1>${chips('p',period,[['hari','Hari Ini'],['minggu','Minggu'],['bulan','Bulan'],['kustom','Kustom']])}${period==='kustom'?`<input type="date" id="from" value="${a}"><input type="date" id="to" value="${b}">`:''}${stats(s)}
    <div class="card row">${ring(p,s.total?`conic-gradient(var(--p) ${p}%,#2DD4BF 0)`:'#8883','')}<div>🟣 Toko ${Math.round(p)}%<br>🟢 Mini ATM ${s.total?Math.round(100-p):0}%</div></div>
    <h3>Tren Harian</h3><div class="card">${days.map(([d,v])=>`<div class="row"><small>${d}</small><b>${rp(v.total)}</b></div><div class="bar" style="width:${v.total/max*100}%"></div>`).join('')||'Belum ada data.'}</div>
    <h3>Per Channel</h3><div class="card">${S.channels.map(c=>{const v=sum(l.filter(x=>x.channel===c));return `<div class="row"><span>${c}</span><small>Untung ${rp(v.untung)} · Modal ${rp(v.modal)}</small></div>`}).join('')}</div>`},
  me(){return `<h1>Profil</h1><div class="card"><b>${esc(S.user.nama)}</b><small>${esc(S.user.email)} · ${esc(S.user.peran)}</small></div><button class="main" data-a="dark">Mode Terang/Gelap</button><button class="main" data-a="sync">Muat Ulang Data</button><button class="main" data-a="out">Keluar</button>`}
};
function render(){
  if(!token){$('#nav').innerHTML='';$('#app').innerHTML=`<h1 style="font-size:32px;margin-top:60px">Laporan Toko,<br><span style="color:var(--p)">Rapi</span> di Satu Tempat</h1><form id="login"><input name="email" type="email" placeholder="Email" required><input name="pin" type="password" inputmode="numeric" placeholder="PIN" required><button class="main" style="background:#1B2440">Masuk →</button></form>`;return}
  if(!S){$('#app').innerHTML='<p>Memuat data…</p>';return}
  $('#app').innerHTML=views[page]();
  $('#nav').innerHTML=[['home','🏠 Beranda'],['list','🧾 Riwayat'],['add','+'],...(S.user.peran==='Admin'?[['stat','📈 Analitik']]:[]),['me','👤 Profil']].map(([k,l])=>`<button data-go="${k}" class="${k==='add'?'plus':k===page?'act':''}">${l}</button>`).join('');
}
document.onclick=async e=>{
  const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.go){page=d.go;render();scrollTo(0,0)}
  else if(d.f){filter=d.f;render()}else if(d.p){period=d.p;render()}else if(d.form){form=d.form;render()}
  else if(d.a==='out')logout();else if(d.a==='sync')sync();else if(d.a==='dark')ls.dark=document.body.classList.toggle('dark')?'1':'';
  else if(d.del){
    if(!b.ok){b.ok=1;b.textContent='Yakin?';return}
    const arr=S.data[d.t],row=arr.find(x=>x.id===d.del);
    S.data[d.t]=arr.filter(x=>x!==row);save();render();
    try{await api('del',{type:d.t,id:d.del})}catch(err){toast(err.message);sync()}
  }
};
document.oninput=e=>{if(e.target.id==='q'){q=e.target.value.toLowerCase();$('#list').innerHTML=listHtml()}};
document.onchange=e=>{if(e.target.id==='from'){from=e.target.value;render()}if(e.target.id==='to'){to=e.target.value;render()}};
document.onsubmit=async e=>{
  e.preventDefault();const f=e.target,d=Object.fromEntries(new FormData(f));
  if(f.id==='login'){const b=f.querySelector('button');b.disabled=true;b.textContent='Memeriksa…';
    try{token=ls.token=(await api('login',d)).token;page='home';render();sync()}catch(err){toast(err.message);b.disabled=false;b.textContent='Masuk →'}return}
  const t=form;if(t==='pindah'&&d.dari===d.ke)return toast('Channel asal dan tujuan harus berbeda');
  d.id=crypto.randomUUID();d.waktuInput=new Date().toISOString();
  pending[d.id]=[t,d];S.data[t].push(d);save();page='home';render();toast('Menyimpan…');
  try{await api('add',{type:t,data:d});delete pending[d.id];toast('Tersimpan ✓')}
  catch(err){delete pending[d.id];if(!S)return;S.data[t]=S.data[t].filter(x=>x.id!==d.id);save();page='add';render();
    Object.entries(d).forEach(([k,v])=>{const el=$(`[name="${k}"]`);if(el)el.value=v});toast('Gagal: '+err.message)}
};
render();if(token)sync();
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&token)sync()});
