// طبقة البيانات: عند الانتقال إلى Firebase نستبدل هذا الملف (وتصبح الدوال async)
const DB = (() => {
  const KEY = 'hala2een_v1';
  const today = () => new Date().toLocaleDateString('en-CA');
  const shop = (id, name, barber, area, services) =>
    ({ id, name, barber, area, services, phone: '', status: 'open', pin: '1234', lastNo: 0, day: today(), tickets: [] });
  const seed = () => ({ shops: [
    shop('s1','صالون النجم (تجريبي)','أحمد','وسط البلد',[{id:'a',name:'قص شعر',price:80,mins:20},{id:'b',name:'دقن',price:50,mins:10},{id:'c',name:'قص + دقن',price:120,mins:30}]),
    shop('s2','صالون الملوك (تجريبي)','محمود','المحطة',[{id:'a',name:'قص شعر',price:70,mins:25},{id:'b',name:'دقن',price:40,mins:15}])
  ]});
  function load() {
    let data;
    try { data = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!data || !Array.isArray(data.shops)) data = seed();
    // يوم جديد = طابور جديد
    data.shops.forEach(s => { if (s.day !== today()) { s.day = today(); s.lastNo = 0; s.tickets = []; s.status = 'closed'; } });
    return data;
  }
  const save = d => localStorage.setItem(KEY, JSON.stringify(d));
  function edit(shopId, fn) {
    const d = load(), s = d.shops.find(x => x.id === shopId);
    if (!s) throw new Error('المحل غير موجود');
    const out = fn(s, d); save(d); return out;
  }
  const waiting = s => s.tickets.filter(t => t.state === 'waiting');
  const serving = s => s.tickets.find(t => t.state === 'serving');
  // الوقت المتوقع = الباقي من الحالي + مدد خدمات من قبلك
  function eta(s, ticketId, now = Date.now()) {
    const cur = serving(s);
    let mins = cur ? Math.max(0, cur.mins - (now - cur.startedAt) / 60000) : 0;
    for (const t of waiting(s)) { if (t.id === ticketId) break; mins += t.mins; }
    return Math.ceil(mins);
  }
  function addTicket(shopId, serviceId, name, owner) {
    return edit(shopId, (s, d) => {
      const walkIn = !owner;
      if (s.status === 'closed' || (!walkIn && s.status !== 'open')) throw new Error('المحل لا يستقبل حجوزات الآن');
      const active = t => t.owner === owner && ['waiting','serving'].includes(t.state);
      if (!walkIn && d.shops.some(x => x.tickets.some(active))) throw new Error('لديك دور نشط بالفعل');
      const sv = s.services.find(x => x.id === serviceId);
      if (!sv) throw new Error('اختر الخدمة');
      const t = { id: s.id + '-' + s.day + '-' + (++s.lastNo), no: s.lastNo, name: name.trim() || 'زبون', owner: owner || null,
        service: sv.name, price: sv.price, mins: sv.mins, state: 'waiting' };
      s.tickets.push(t); return t;
    });
  }
  // إنهاء الحالي (إن وجد) وبدء التالي
  const next = id => edit(id, s => {
    if (s.status !== 'open') throw new Error('افتح المحل أولاً');
    const cur = serving(s); if (cur) cur.state = 'done';
    const t = waiting(s)[0]; if (t) { t.state = 'serving'; t.startedAt = Date.now(); }
  });
  const finish = id => edit(id, s => { const c = serving(s); if (c) c.state = 'done'; });
  const noShow = id => edit(id, s => { const c = serving(s); if (c) c.state = 'noshow'; });
  const cancel = (id, tid, owner) => edit(id, s => {
    const t = s.tickets.find(x => x.id === tid && x.owner === owner && x.state === 'waiting');
    if (!t) throw new Error('لا يمكن إلغاء هذا الدور');
    t.state = 'cancelled';
  });
  const setStatus = (id, st) => edit(id, s => { s.status = st; });
  function addShop(name, barber, area, phone, pin) {
    const d = load();
    const s = shop('s' + Date.now(), name, barber, area, [{id:'a',name:'قص شعر',price:70,mins:20}]);
    s.phone = phone; s.pin = pin; d.shops.push(s); save(d);
  }
  const removeShop = id => { const d = load(); d.shops = d.shops.filter(s => s.id !== id); save(d); };
  const addService = (id, name, price, mins) => edit(id, s => { s.services.push({ id: 'v' + Date.now(), name, price, mins }); });
  return { KEY, load, save, waiting, serving, eta, addTicket, next, finish, noShow, cancel, setStatus, addShop, removeShop, addService };
})();
