const app = document.getElementById('app');
const esc = v => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ST = { open:'🟢 مفتوح', closed:'🔴 مغلق', break:'🟡 استراحة' };
const badge = s => `<span class="badge ${s.status}">${ST[s.status]}</span>`;
let me = localStorage.getItem('hala2een_me');
if (!me) { me = 'c' + Date.now() + Math.random().toString(36).slice(2); localStorage.setItem('hala2een_me', me); }
let barberId = null; // دخول تجريبي فقط وليس حماية حقيقية
let filter = { q:'', area:'' };

function toast(msg) {
  const t = document.getElementById('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.h); toast.h = setTimeout(() => t.style.display = 'none', 2500);
}
const stats = s => `<div class="stats">
  <div><b>${DB.serving(s)?.no ?? '—'}</b>الآن</div>
  <div><b>${DB.waiting(s).length}</b>منتظرين</div>
  <div><b>${DB.eta(s)}</b>دقيقة تقريباً</div></div>`;

function home(d) {
  const areas = [...new Set(d.shops.map(s => s.area))];
  return `<h1>احجز دورك.. واحلق من غير انتظار</h1>
  <input id="q" placeholder="ابحث باسم المحل أو الحلاق" value="${esc(filter.q)}">
  <select id="area"><option value="">كل المناطق</option>${areas.map(a => `<option ${a===filter.area?'selected':''}>${esc(a)}</option>`).join('')}</select>
  <div class="grid" id="list">${cards(d)}</div>`;
}
const cards = d => d.shops
  .filter(s => (!filter.area || s.area === filter.area) && (s.name + s.barber).includes(filter.q.trim()))
  .sort((a,b) => (b.status==='open') - (a.status==='open') || DB.eta(a) - DB.eta(b))
  .map(s => `<div class="card"><div class="row"><b>${esc(s.name)}</b>${badge(s)}</div>
    <div class="muted">${esc(s.barber)} · ${esc(s.area)}</div>${stats(s)}<a class="btn" href="#/shop/${s.id}">عرض واحجز</a></div>`).join('') || '<p>لا توجد نتائج</p>';

function shopPage(s) {
  const wa = s.phone.replace(/\D/g,'').replace(/^0/,'20');
  return `<div class="card"><div class="row"><h2>${esc(s.name)}</h2>${badge(s)}</div>
  <div class="muted">${esc(s.barber)} · ${esc(s.area)}</div>${stats(s)}
  ${s.phone ? `<a class="btn alt" href="tel:${esc(s.phone)}">اتصال</a> <a class="btn alt" target="_blank" rel="noopener" href="https://wa.me/${wa}">واتساب</a>` : ''}</div>
  <form class="card" data-form="book" data-id="${s.id}"><h2>خد دورك</h2>
  <input name="name" placeholder="اسمك" required maxlength="40">
  <select name="service">${s.services.map(v => `<option value="${v.id}">${esc(v.name)} — ${v.price} ج — ${v.mins} د</option>`).join('')}</select>
  <button ${s.status==='open'?'':'disabled'}>احجز دوري</button></form>`;
}
function mine(d) {
  const list = d.shops.flatMap(s => s.tickets.filter(t => t.owner === me).map(t => ({s,t}))).reverse();
  const names = { done:'تم ✅', cancelled:'ملغي', noshow:'لم يحضر' };
  return '<h1>دوري</h1>' + (list.map(({s,t}) => {
    let body = `<p>${names[t.state] || ''}</p>`;
    if (t.state === 'serving') body = '<p class="big">دورك الآن!</p>';
    if (t.state === 'waiting') {
      const ahead = DB.waiting(s).findIndex(x => x.id === t.id) + (DB.serving(s) ? 1 : 0);
      body = `<p>أمامك <b>${ahead}</b> · حوالي <b>${DB.eta(s,t.id)}</b> دقيقة ${badge(s)}</p>
      <button class="alt" data-act="cancel" data-id="${s.id}" data-t="${t.id}">إلغاء الدور</button>`;
    }
    return `<div class="card"><b>${esc(s.name)}</b><p class="big">${t.no}</p><div class="muted">${esc(t.service)}</div>${body}</div>`;
  }).join('') || '<p>لا يوجد حجز. <a href="#/">اختر حلاق</a></p>');
}
function barber(d) {
  const s = d.shops.find(x => x.id === barberId);
  if (!s) return `<h1>دخول الحلاق</h1><form class="card" data-form="login">
    <select name="shop">${d.shops.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('')}</select>
    <input name="pin" type="password" inputmode="numeric" placeholder="الرقم السري (التجريبي 1234)" required><button>دخول</button></form>`;
  const cur = DB.serving(s), done = s.tickets.filter(t => t.state === 'done');
  const b = (act, label, extra='') => `<button data-act="${act}" data-id="${s.id}" ${extra}>${label}</button>`;
  return `<div class="row"><h2>${esc(s.name)}</h2>${badge(s)}</div>
  <div class="row">${Object.keys(ST).map(k => b('status', ST[k], `class="alt" data-v="${k}"`)).join('')}</div>${stats(s)}
  <div class="card"><b>${cur ? `الحالي: #${cur.no} ${esc(cur.name)} — ${esc(cur.service)}` : 'لا يوجد زبون على الكرسي'}</b>
  <div class="row">${b('next','⏭ التالي', s.status==='open'?'':'disabled')}${cur ? b('finish','إنهاء','class="alt"') + b('noshow','لم يحضر','class="alt"') : ''}</div></div>
  <div class="card"><b>قائمة الانتظار</b>${DB.waiting(s).map(t => `<div>#${t.no} ${esc(t.name)} — ${esc(t.service)}</div>`).join('') || '<div class="muted">فارغة</div>'}</div>
  <form class="card" data-form="walkin" data-id="${s.id}"><b>زبون من غير حجز</b><input name="name" placeholder="الاسم (اختياري)">
  <select name="service">${s.services.map(v => `<option value="${v.id}">${esc(v.name)}</option>`).join('')}</select><button>إضافة للطابور</button></form>
  <form class="card" data-form="service" data-id="${s.id}"><b>إضافة خدمة</b><input name="name" placeholder="اسم الخدمة" required>
  <input name="price" type="number" min="0" placeholder="السعر" required><input name="mins" type="number" min="1" placeholder="المدة بالدقائق" required><button>حفظ</button></form>
  <div class="card">تم اليوم: ${done.length} · الإيراد: ${done.reduce((a,t)=>a+t.price,0)} ج</div>`;
}
const admin = d => `<h1>لوحة الأدمن</h1><p class="muted">مفتوحة للتجربة فقط</p>
  <form class="card" data-form="shop"><input name="name" placeholder="اسم المحل" required><input name="barber" placeholder="اسم الحلاق" required>
  <input name="area" placeholder="المنطقة" required><input name="phone" type="tel" placeholder="التليفون / واتساب (اختياري)">
  <input name="pin" inputmode="numeric" pattern="[0-9]{4,}" placeholder="رقم سري (4 أرقام أو أكثر)" required><button>إضافة محل</button></form>
  ${d.shops.map(s => `<div class="card row"><span>${esc(s.name)} — ${esc(s.area)}</span><button class="alt" data-act="remove" data-id="${s.id}">حذف</button></div>`).join('')}`;

function render() {
  const [, page = '', id] = location.hash.split('/');
  const d = DB.load(); DB.save(d);
  const s = d.shops.find(x => x.id === id);
  app.innerHTML = page === 'shop' && s ? shopPage(s) : page === 'mine' ? mine(d) : page === 'barber' ? barber(d) : page === 'admin' ? admin(d) : home(d);
}
// لا نعيد رسم الصفحة أثناء الكتابة في نموذج
function liveRender() { if (!app.contains(document.activeElement) || !document.activeElement.matches('input,select')) render(); }

app.addEventListener('input', e => {
  if (e.target.id !== 'q' && e.target.id !== 'area') return;
  filter[e.target.id] = e.target.value; document.getElementById('list').innerHTML = cards(DB.load());
});
app.addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), id = f.dataset.id, type = f.dataset.form;
  try {
    if (type === 'book') { DB.addTicket(id, v.service, v.name, me); location.hash = '#/mine'; return; }
    if (type === 'walkin') DB.addTicket(id, v.service, v.name, null);
    if (type === 'service') DB.addService(id, v.name.trim(), +v.price, +v.mins);
    if (type === 'shop') DB.addShop(v.name.trim(), v.barber.trim(), v.area.trim(), v.phone.trim(), v.pin);
    if (type === 'login') {
      if (DB.load().shops.find(s => s.id === v.shop)?.pin !== v.pin) throw new Error('الرقم السري غير صحيح');
      barberId = v.shop;
    }
    document.activeElement.blur(); render(); toast('تم');
  } catch (err) { toast(err.message); }
});
app.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const { act, id, t, v } = b.dataset;
  try {
    if (act === 'next') DB.next(id);
    if (act === 'finish') DB.finish(id);
    if (act === 'noshow') DB.noShow(id);
    if (act === 'status') DB.setStatus(id, v);
    if (act === 'cancel') DB.cancel(id, t, me);
    if (act === 'remove') { if (!confirm('حذف المحل؟')) return; DB.removeShop(id); }
    render();
  } catch (err) { toast(err.message); }
});
window.addEventListener('hashchange', render);
window.addEventListener('storage', e => { if (e.key === DB.KEY) liveRender(); }); // تحديث لحظي بين التبويبات
setInterval(liveRender, 30000);
render();
