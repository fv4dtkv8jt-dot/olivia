'use strict';
/* =========================================================
   أوليفيا — منظومة المبيعات
   core.js : البيانات، الحسابات، النسخ الاحتياطي، أدوات الواجهة
   ========================================================= */
const APP_VERSION = '1.1.0';
const WHATS_NEW = [
  { v: '1.1.0', date: '2026-12-18', items: [
    'توحيد جميع نصوص المنظومة باللغة العربية الفصحى',
  ]},
  { v: '1.0.0', date: '2026-12-18', items: [
    'الإصدار الأول من منظومة أوليفيا للمبيعات',
    'الطلبات، والمنتجات بالصور، والزبائن، والمشتريات، والمصاريف، والخزينة، والتقارير',
    'أخذ وإضافة النسخ الاحتياطية بين الإيباد والكمبيوتر',
  ]},
];

/* ---------- أدوات عامة ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const round2 = n => Math.round((+n || 0) * 100) / 100;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const z2 = n => String(n).padStart(2, '0');
const toDateStr = d => `${d.getFullYear()}-${z2(d.getMonth() + 1)}-${z2(d.getDate())}`;
const todayStr = () => toDateStr(new Date());
const sum = (arr, f) => arr.reduce((s, x) => s + (+f(x) || 0), 0);
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function fmtDate(s, withYear = true) {
  if (!s) return '—';
  const [y, m, d] = s.slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${withYear ? ' ' + y : ''}`;
}
function fmtDateTime(iso) { const d = new Date(iso); return `${fmtDate(toDateStr(d))} — ${z2(d.getHours())}:${z2(d.getMinutes())}`; }
function daysAgo(iso) { return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000); }
const nfmt = n => round2(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
const money = n => `<span class="mny"><span class="num">${nfmt(n)}</span> <small>${esc(DB.settings.currency)}</small></span>`;
const moneyT = n => `${nfmt(n)} ${DB.settings.currency}`;
const normPhone = p => { let d = String(p || '').replace(/\D/g, ''); if (d.startsWith('00')) d = d.slice(2); if (d.startsWith('218')) d = d.slice(3); if (d.startsWith('0')) d = d.slice(1); return d; };
const waPhone = p => { const d = normPhone(p); return d ? '218' + d : ''; };
const initials = n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('');

/* ---------- IndexedDB ---------- */
const IDB = {
  db: null,
  open() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('olivia-sales', 1);
      r.onupgradeneeded = () => { const d = r.result; ['kv', 'images', 'snapshots'].forEach(s => { if (!d.objectStoreNames.contains(s)) d.createObjectStore(s); }); };
      r.onsuccess = () => {
        const db = r.result; this.db = db;
        // الإيباد ساعات يسكّر الاتصال لما التطبيق يقعد في الخلفية — نعلّموه باش نفتحوه من جديد
        db.onclose = () => { if (this.db === db) this.db = null; };
        db.onversionchange = () => { db.close(); if (this.db === db) this.db = null; };
        res();
      };
      r.onerror = () => rej(r.error);
    });
  },
  _opening: null,
  async ready() {
    if (this.db) return;
    this._opening ||= this.open().finally(() => { this._opening = null; });
    await this._opening;
  },
  _run(store, mode, fn) {
    return new Promise((res, rej) => {
      const t = this.db.transaction(store, mode); const q = fn(t.objectStore(store));
      t.oncomplete = () => res(q && 'result' in q ? q.result : q && q.__out);
      t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  },
  // لو الاتصال مسكّر نفتحوه من جديد ونعاودوا العملية مرة
  async req(store, mode, fn) {
    await this.ready();
    try { return await this._run(store, mode, fn); }
    catch (e) {
      const lost = e && (e.name === 'InvalidStateError' || e.name === 'UnknownError' || /clos|lost/i.test(e.message || ''));
      if (!lost) throw e;
      try { this.db && this.db.close(); } catch (x) { }
      this.db = null; await this.ready();
      return this._run(store, mode, fn);
    }
  },
  get(s, k) { return this.req(s, 'readonly', o => o.get(k)); },
  put(s, k, v) { return this.req(s, 'readwrite', o => { o.put(v, k); }); },
  del(s, k) { return this.req(s, 'readwrite', o => { o.delete(k); }); },
  clear(s) { return this.req(s, 'readwrite', o => { o.clear(); }); },
  keys(s) { return this.req(s, 'readonly', o => o.getAllKeys()); },
  putMany(s, obj) { return this.req(s, 'readwrite', o => { Object.entries(obj).forEach(([k, v]) => o.put(v, k)); }); },
  entries(s) {
    return this.req(s, 'readonly', o => {
      const box = { __out: {} }; const c = o.openCursor();
      c.onsuccess = () => { const cur = c.result; if (cur) { box.__out[cur.key] = cur.value; cur.continue(); } };
      return box;
    });
  },
};

/* ---------- البيانات ---------- */
let DB;
function defaultDB() {
  const now = new Date().toISOString();
  return {
    schema: 1, createdAt: now, updatedAt: now,
    settings: {
      storeName: 'أوليفيا', storeNameEn: 'OLIVIA', tagline: 'أناقة تُصنع من قلب الطبيعة',
      phone: '0936009359', city: 'طرابلس', currency: 'د.ل', invoiceNote: 'شكراً لاختياركم أوليفيا — نتمنى أن تنال القطعة إعجابكم',
      lowStock: 2, logo: null, theme: 'dark', lastBackup: null,
      categories: ['قلادة', 'سوار', 'خاتم', 'قرط', 'طقم', 'حجر منفرد', 'شريحة عقيق'],
      stones: ['عقيق', 'أمثيست', 'فيروز', 'يشم', 'دروزي', 'كوارتز', 'عرق اللؤلؤ', 'عين النمر', 'زمرد', 'ياقوت'],
      colors: [{ n: 'أخضر', c: '#1E7A5A' }, { n: 'بنفسجي', c: '#8B5FBF' }, { n: 'عسلي', c: '#E0A23C' }, { n: 'وردي', c: '#D96C93' }, { n: 'أزرق', c: '#3D7CC9' }, { n: 'أبيض', c: '#EDE6D8' }, { n: 'أسود', c: '#2B2B2B' }, { n: 'أحمر', c: '#B83A3A' }, { n: 'متعدد', c: 'multi' }],
      metals: ['ذهبي', 'فضي', 'ذهبي وردي'],
      sources: ['تيك توك', 'واتساب', 'إنستغرام', 'فيسبوك', 'المحل', 'أخرى'],
      cities: [{ n: 'طرابلس', fee: 15 }, { n: 'بنغازي', fee: 30 }, { n: 'مصراتة', fee: 25 }, { n: 'الزاوية', fee: 20 }, { n: 'الخمس', fee: 20 }, { n: 'زليتن', fee: 25 }, { n: 'غريان', fee: 25 }, { n: 'سبها', fee: 40 }],
      couriers: [{ id: 'c1', n: 'شركة التوصيل' }],
      expenseCats: ['إعلانات', 'تغليف', 'إيجار', 'رواتب', 'إنترنت واتصالات', 'مواصلات', 'أخرى'],
      adjustReasons: ['تالف', 'مفقود', 'هدية', 'استخدام شخصي', 'أخرى'],
    },
    seq: { order: 1000, product: 0, purchase: 0 },
    products: [], customers: [], orders: [], purchases: [], expenses: [], moves: [], adjustments: [],
  };
}
// تحويل أي بيانات قديمة لشكل الإصدار الحالي — كل إصدار جديد يزيد خطوته هني
function migrate(d) {
  const def = defaultDB();
  d.settings = Object.assign({}, def.settings, d.settings || {});
  d.seq = Object.assign({}, def.seq, d.seq || {});
  ['products', 'customers', 'orders', 'purchases', 'expenses', 'moves', 'adjustments'].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  d.products.forEach(p => { p.images ||= []; p.openingQty = +p.openingQty || 0; p.cost = +p.cost || 0; p.price = +p.price || 0; });
  d.orders.forEach(o => { o.items ||= []; o.payments ||= []; o.log ||= []; });
  d.purchases.forEach(p => { p.items ||= []; p.payments ||= []; });
  // 1.1.0: تحويل القيم الافتراضية القديمة إلى الفصحى
  const RN = { 'سنسال': 'قلادة', 'أسورة': 'سوار', 'حلق': 'قرط', 'حجر سايب': 'حجر منفرد', 'روز': 'ذهبي وردي', 'نت واتصالات': 'إنترنت واتصالات', 'ضايع': 'مفقود' };
  const rn = v => RN[v] || v;
  ['categories', 'metals', 'expenseCats', 'adjustReasons'].forEach(k => { if (Array.isArray(d.settings[k])) d.settings[k] = [...new Set(d.settings[k].map(rn))]; });
  d.products.forEach(p => { p.category = rn(p.category); p.metal = rn(p.metal); });
  d.expenses.forEach(e => { e.cat = rn(e.cat); });
  d.adjustments.forEach(a => { a.reason = rn(a.reason); });
  d.schema = 1;
  return d;
}
async function save() {
  DB.updatedAt = new Date().toISOString(); _cache = null;
  try { await IDB.put('kv', 'db', DB); }
  catch (e) { toast('تعذّر الحفظ: ' + e.message, 'err'); }
}
const hasData = () => DB.products.length + DB.orders.length + DB.customers.length > 0;

/* ---------- الصور ---------- */
const IMG = {};
async function getImg(id) { if (!id) return null; if (IMG[id]) return IMG[id]; const v = await IDB.get('images', id); if (v) IMG[id] = v; return v; }
async function putImg(dataUrl) { const id = 'img_' + uid(); await IDB.put('images', id, dataUrl); IMG[id] = dataUrl; return id; }
async function delImg(id) { delete IMG[id]; try { await IDB.del('images', id); } catch (e) { } }
function hydrateImages() {
  $$('img[data-img]:not([src]):not(.missing)').forEach(async el => {
    const v = await getImg(el.dataset.img);
    if (v) el.src = v; else el.classList.add('missing');
  });
}
let _hydT = 0;
new MutationObserver(() => { if (_hydT) return; _hydT = requestAnimationFrame(() => { _hydT = 0; hydrateImages(); }); })
  .observe(document.documentElement, { childList: true, subtree: true });
function fileToDataURL(file, max = 1200) {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file); const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('صورة غير صالحة')); };
    img.src = url;
  });
}

/* ---------- الثوابت ---------- */
const ST = {
  new: { n: 'جديد', c: 'gold', i: 'ti-sparkles' },
  preparing: { n: 'قيد التجهيز', c: 'blue', i: 'ti-package' },
  shipped: { n: 'تم الشحن', c: 'em', i: 'ti-truck' },
  delivered: { n: 'تم التسليم', c: 'gray', i: 'ti-circle-check' },
  cancelled: { n: 'ملغي', c: 'rose', i: 'ti-x' },
  returned: { n: 'مرتجع', c: 'rose', i: 'ti-arrow-back-up' },
};
const FLOW = ['new', 'preparing', 'shipped', 'delivered'];
const PAY = { cash: { n: 'نقداً' }, bank: { n: 'تحويل مصرفي' }, cod: { n: 'عند الاستلام' } };
const ACTIVE = s => s !== 'cancelled' && s !== 'returned';
const pill = s => `<span class="pill pill-${ST[s].c}">${ST[s].n}</span>`;

/* ---------- الحسابات ---------- */
let _cache = null;
function cache() {
  if (_cache) return _cache;
  const stock = {}, sold = {};
  DB.products.forEach(p => { stock[p.id] = +p.openingQty || 0; sold[p.id] = 0; });
  DB.purchases.forEach(pu => pu.items.forEach(it => { if (it.productId in stock) stock[it.productId] += +it.qty; }));
  DB.orders.forEach(o => { if (ACTIVE(o.status)) o.items.forEach(it => { if (it.productId in stock) { stock[it.productId] -= +it.qty; sold[it.productId] += +it.qty; } }); });
  DB.adjustments.forEach(a => { if (a.productId in stock) stock[a.productId] -= +a.qty; });
  const prodMap = {}; DB.products.forEach(p => prodMap[p.id] = p);
  const custMap = {}; DB.customers.forEach(c => custMap[c.id] = c);
  return (_cache = { stock, sold, prodMap, custMap });
}
const stock = id => cache().stock[id] ?? 0;
const prod = id => cache().prodMap[id];
const cust = id => cache().custMap[id];
const productImg = id => prod(id)?.images?.[0] || null;

const oSub = o => sum(o.items, i => i.qty * i.price);
const oTotal = o => round2(oSub(o) - (+o.discount || 0) + (+o.deliveryCharge || 0));
const oPaid = o => round2(sum(o.payments, p => p.amount));
const oDue = o => ACTIVE(o.status) ? Math.max(0, round2(oTotal(o) - oPaid(o))) : 0;
const oCogs = o => sum(o.items, i => i.qty * (+i.cost || 0));
const courierCostApplies = o => !!o.courierId && ['shipped', 'delivered', 'returned'].includes(o.status);
// المبلغ اللي على الزبون فعلاً (مش اللي تستنى فيه من شركة التوصيل)
const oReceivable = o => (o.payMethod !== 'cod' || o.status === 'delivered') ? oDue(o) : 0;

const puTotal = p => round2(sum(p.items, i => i.qty * i.cost));
const puPaid = p => round2(sum(p.payments, x => x.amount));
const puDue = p => Math.max(0, round2(puTotal(p) - puPaid(p)));

function setStatus(o, s) {
  const prev = o.status; if (prev === s) return;
  o.status = s; o.log.push({ s, at: new Date().toISOString() });
  if ((s === 'shipped' || s === 'delivered') && !o.shippedAt) o.shippedAt = todayStr();
  if (!['shipped', 'delivered', 'returned'].includes(s)) o.shippedAt = null;
  // لو رجعنا الطلب من "تم التسليم" نشيلوا التحصيل التلقائي من شركة التوصيل
  if (prev === 'delivered' && s !== 'delivered' && s !== 'returned') o.payments = o.payments.filter(p => !p.auto);
  if (s === 'delivered' && o.payMethod === 'cod') {
    const due = round2(oTotal(o) - oPaid(o));
    if (due > 0) { o.payments.push({ id: uid(), date: todayStr(), acc: o.courierId || 'cash', amount: due, auto: true }); return 'cod'; }
  }
}

/* الحسابات المالية (الخزينة) */
function accounts() {
  return [
    { id: 'cash', n: 'النقدية', i: 'ti-cash' },
    { id: 'bank', n: 'المصرف', i: 'ti-building-bank' },
    ...DB.settings.couriers.map(c => ({ id: c.id, n: c.n, i: 'ti-truck-delivery', courier: true })),
  ];
}
const accName = id => accounts().find(a => a.id === id)?.n || id || '—';
function ledger() {
  const L = [];
  DB.orders.forEach(o => {
    const cn = cust(o.customerId)?.name || '';
    o.payments.forEach(p => L.push({ date: p.date, acc: p.acc, amount: +p.amount, label: (p.amount < 0 ? 'مبلغ مُعاد إلى زبون' : p.auto ? 'حصّلته شركة التوصيل' : 'تحصيل من زبون') + ` — طلب #${o.no} ${cn}`, ref: { t: 'order', id: o.id } }));
    if (courierCostApplies(o) && +o.deliveryCost) L.push({ date: o.shippedAt || o.date, acc: o.courierId, amount: -(+o.deliveryCost), label: `أجرة توصيل — طلب #${o.no}`, ref: { t: 'order', id: o.id } });
  });
  DB.purchases.forEach(pu => pu.payments.forEach(p => L.push({ date: p.date, acc: p.acc, amount: -p.amount, label: `شراء بضاعة #${pu.no}${pu.supplier ? ' — ' + pu.supplier : ''}`, ref: { t: 'purchase', id: pu.id } })));
  DB.expenses.forEach(e => L.push({ date: e.date, acc: e.acc, amount: -e.amount, label: `مصروف — ${e.cat}${e.note ? ' (' + e.note + ')' : ''}`, ref: { t: 'expense', id: e.id } }));
  DB.moves.forEach(m => {
    const note = m.note ? ` (${m.note})` : '';
    if (m.type === 'capital') L.push({ date: m.date, acc: m.to, amount: +m.amount, label: 'رأس مال' + note, ref: { t: 'move', id: m.id } });
    else if (m.type === 'withdraw') L.push({ date: m.date, acc: m.from, amount: -m.amount, label: 'سحوبات صاحب المتجر' + note, ref: { t: 'move', id: m.id } });
    else {
      L.push({ date: m.date, acc: m.from, amount: -m.amount, label: 'تحويل إلى ' + accName(m.to) + note, ref: { t: 'move', id: m.id } });
      L.push({ date: m.date, acc: m.to, amount: +m.amount, label: 'تحويل من ' + accName(m.from) + note, ref: { t: 'move', id: m.id } });
    }
  });
  return L.sort((a, b) => b.date.localeCompare(a.date));
}
function balances() {
  const b = {}; accounts().forEach(a => b[a.id] = 0);
  ledger().forEach(l => { if (l.acc in b) b[l.acc] = round2(b[l.acc] + l.amount); });
  return b;
}

/* الفترات والتقارير */
function rangeOf(key) {
  const t = new Date(); const d = toDateStr; let from, to = d(t);
  if (key === 'today') from = to;
  else if (key === 'week') { const s = new Date(t); s.setDate(t.getDate() - 6); from = d(s); }
  else if (key === 'month') from = d(new Date(t.getFullYear(), t.getMonth(), 1));
  else if (key === 'lastmonth') { from = d(new Date(t.getFullYear(), t.getMonth() - 1, 1)); to = d(new Date(t.getFullYear(), t.getMonth(), 0)); }
  else if (key === 'year') from = d(new Date(t.getFullYear(), 0, 1));
  else if (key === 'custom') { from = S.rFrom || to; to = S.rTo || to; }
  else from = '0000-01-01';
  return { from, to };
}
const inR = (date, r) => date >= r.from && date <= r.to;
const RANGES = [['today', 'اليوم'], ['week', 'آخر 7 أيام'], ['month', 'هذا الشهر'], ['lastmonth', 'الشهر الماضي'], ['year', 'هذه السنة'], ['all', 'الكل'], ['custom', 'فترة محددة']];

function pnl(r) {
  const os = DB.orders.filter(o => inR(o.date, r));
  const act = os.filter(o => ACTIVE(o.status));
  const ret = os.filter(o => o.status === 'returned');
  const gross = sum(act, oSub), disc = sum(act, o => o.discount), net = gross - disc;
  const cogs = sum(act, oCogs), gp = net - cogs;
  const delivIn = sum(act, o => o.deliveryCharge);
  const delivOut = sum(act, o => o.courierId ? o.deliveryCost : 0) + sum(ret, o => courierCostApplies(o) ? o.deliveryCost : 0);
  const deliv = delivIn - delivOut;
  const exps = DB.expenses.filter(e => inR(e.date, r));
  const exp = sum(exps, e => e.amount);
  const loss = sum(DB.adjustments.filter(a => inR(a.date, r)), a => a.qty * a.cost);
  const np = gp + deliv - exp - loss;
  const wd = sum(DB.moves.filter(m => m.type === 'withdraw' && inR(m.date, r)), m => m.amount);
  const cap = sum(DB.moves.filter(m => m.type === 'capital' && inR(m.date, r)), m => m.amount);
  const pur = sum(DB.purchases.filter(p => inR(p.date, r)), puTotal);
  return { orders: act, count: act.length, returned: ret.length, cancelled: os.filter(o => o.status === 'cancelled').length, gross, disc, net, cogs, gp, delivIn, delivOut, deliv, exp, exps, loss, np, wd, cap, pur };
}

/* ---------- المظهر ---------- */
function applyTheme() {
  const t = DB?.settings?.theme || 'dark';
  const eff = t === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : t;
  document.documentElement.dataset.theme = eff;
  $('meta[name=theme-color]')?.setAttribute('content', eff === 'light' ? '#F6F1E7' : '#0E0D0B');
}
function logoHTML(size = 60) {
  const l = DB.settings.logo;
  return l ? `<img data-img="${l}" class="logo-img" style="width:${size}px;height:${size}px" alt="">`
           : `<img src="icons/logo.png" class="logo-img" style="width:${size}px;height:${size}px" alt="">`;
}

/* ---------- أدوات الواجهة ---------- */
function toast(msg, type = '') {
  const t = document.createElement('div'); t.className = 'toast ' + type;
  t.innerHTML = `<i class="ti ${type === 'err' ? 'ti-alert-circle' : 'ti-circle-check'}"></i><span>${esc(msg)}</span>`;
  $('#toasts').appendChild(t);
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, type === 'err' ? 3800 : 2600);
}
function mHead(title, extra = '') {
  return `<div class="m-head"><button class="icon-btn plain" data-close aria-label="إغلاق"><i class="ti ti-x"></i></button><h3>${title}</h3>${extra}</div>`;
}
function openModal(html, opts = {}) {
  const w = document.createElement('div'); w.className = 'modal-wrap';
  if (opts.key) w.dataset.key = opts.key;
  w.innerHTML = `<div class="modal ${opts.size || ''}">${html}</div>`;
  w._onClose = opts.onClose;
  w.addEventListener('click', e => {
    if (e.target === w && !opts.sticky) closeModal(w);
    if (e.target.closest('[data-close]')) closeModal(w);
  });
  $('#modals').appendChild(w);
  requestAnimationFrame(() => requestAnimationFrame(() => w.classList.add('show')));
  document.body.classList.add('noscroll');
  return w;
}
function closeModal(w) {
  w = w || $('#modals').lastElementChild; if (!w || w._closing) return;
  w._closing = true; w._onClose && w._onClose();
  w.classList.remove('show');
  setTimeout(() => { w.remove(); if (!$('#modals').children.length) document.body.classList.remove('noscroll'); }, 230);
}
function setModal(key, html) {
  const w = $(`.modal-wrap[data-key="${key}"]`); if (!w) return null;
  const body = $('.m-body', w); const y = body ? body.scrollTop : 0;
  $('.modal', w).innerHTML = html; const nb = $('.m-body', w); if (nb) nb.scrollTop = y; return w;
}
function ask(msg, { ok = 'تأكيد', danger = false, title = 'تأكيد' } = {}) {
  return new Promise(res => {
    const w = openModal(`${mHead(title)}<div class="m-body"><div class="ask-msg">${msg}</div></div>
      <div class="m-foot"><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${ok}</button><button class="btn ghost" data-r="0">رجوع</button></div>`,
      { size: 'sm', sticky: true, onClose: () => res(false) });
    $$('[data-r]', w).forEach(b => b.onclick = () => { w._onClose = null; closeModal(w); res(b.dataset.r === '1'); });
  });
}
function promptModal(title, { placeholder = '', value = '', type = 'text' } = {}) {
  return new Promise(res => {
    const w = openModal(`${mHead(title)}<div class="m-body"><input id="pm_v" type="${type}" placeholder="${esc(placeholder)}" value="${esc(value)}"></div>
      <div class="m-foot"><button class="btn primary" data-r="1">إضافة</button><button class="btn ghost" data-r="0">رجوع</button></div>`,
      { size: 'sm', sticky: true, onClose: () => res(null) });
    const inp = $('#pm_v', w); setTimeout(() => inp.focus(), 250);
    const done = ok => { w._onClose = null; closeModal(w); res(ok ? inp.value.trim() || null : null); };
    $$('[data-r]', w).forEach(b => b.onclick = () => done(b.dataset.r === '1'));
    inp.onkeydown = e => { if (e.key === 'Enter') done(true); };
  });
}
// أزرار اختيار (chips)
function chips(id, options, selected, { add = null, colors = false } = {}) {
  const opts = options.map(o => typeof o === 'string' ? { v: o, n: o } : o);
  return `<div class="chips" id="${id}">${opts.map(o => `<button type="button" class="chip ${o.v === selected ? 'on' : ''}" data-v="${esc(o.v)}">${colors ? `<span class="dot ${o.c === 'multi' ? 'multi' : ''}" style="${o.c !== 'multi' ? 'background:' + o.c : ''}"></span>` : ''}${esc(o.n)}</button>`).join('')}${add ? `<button type="button" class="chip-add" data-add="${add}"><i class="ti ti-plus"></i> إضافة</button>` : ''}</div>`;
}
const chipVal = (root, id) => $(`#${id} .chip.on`, root)?.dataset.v || '';
document.addEventListener('click', async e => {
  const c = e.target.closest('.chips:not(.static) .chip');
  if (c) {
    const box = c.parentElement;
    const was = c.classList.contains('on');
    $$('.chip', box).forEach(x => x.classList.remove('on'));
    if (!(was && box.dataset.toggle)) c.classList.add('on');
    box.dispatchEvent(new CustomEvent('pick', { bubbles: true }));
    return;
  }
  const a = e.target.closest('.chips:not(.static) .chip-add');
  if (a) {
    const key = a.dataset.add; const box = a.parentElement;
    const v = await promptModal('إضافة اختيار جديد', { placeholder: 'اكتب الاسم' });
    if (!v) return;
    const list = DB.settings[key];
    if (!list.includes(v)) { list.push(v); save(); }
    $$('.chip', box).forEach(x => x.classList.remove('on'));
    const b = document.createElement('button'); b.type = 'button'; b.className = 'chip on'; b.dataset.v = v; b.textContent = v;
    box.insertBefore(b, a);
    box.dispatchEvent(new CustomEvent('pick', { bubbles: true }));
  }
});
function thumb(imgId, size = '') {
  return `<div class="thumb ${size}">${imgId ? `<img data-img="${imgId}" alt="">` : '<i class="ti ti-diamond"></i>'}</div>`;
}
function emptyState(icon, title, text, btn = '') {
  return `<div class="empty"><div class="e-ic"><i class="ti ${icon}"></i></div><h3>${title}</h3><p>${text}</p>${btn}</div>`;
}
function colorDot(name) {
  const c = DB.settings.colors.find(x => x.n === name); if (!c) return '';
  return `<span class="dot ${c.c === 'multi' ? 'multi' : ''}" style="${c.c !== 'multi' ? 'background:' + c.c : ''}"></span>`;
}
function accOptions(sel, { couriers = true, only = null } = {}) {
  return accounts().filter(a => (couriers || !a.courier) && (!only || only.includes(a.id)))
    .map(a => `<option value="${a.id}" ${a.id === sel ? 'selected' : ''}>${esc(a.n)}</option>`).join('');
}
function fieldErr(root, sel, msg) {
  const el = $(sel, root); if (!el) return toast(msg, 'err');
  el.classList.add('err'); el.focus(); toast(msg, 'err');
  el.addEventListener('input', () => el.classList.remove('err'), { once: true });
}
const numVal = (root, sel) => round2(parseFloat(($(sel, root)?.value || '').replace(',', '.')) || 0);

/* ---------- النسخ الاحتياطي ---------- */
function backupPayload(images) {
  return {
    app: 'olivia-sales', appVersion: APP_VERSION, exportedAt: new Date().toISOString(), dataUpdatedAt: DB.updatedAt,
    counts: { products: DB.products.length, orders: DB.orders.length, customers: DB.customers.length },
    data: DB, images,
  };
}
async function usedImages() {
  const all = await IDB.entries('images');
  const used = new Set(DB.products.flatMap(p => p.images)); if (DB.settings.logo) used.add(DB.settings.logo);
  DB.orders.forEach(o => o.items.forEach(i => i.img && used.add(i.img)));
  const out = {}; Object.keys(all).forEach(k => { if (used.has(k)) out[k] = all[k]; });
  return out;
}
async function exportBackup() {
  try {
    toast('جارٍ تجهيز النسخة…');
    DB.settings.lastBackup = new Date().toISOString(); await save();
    const payload = backupPayload(await usedImages());
    const d = new Date();
    const name = `olivia-backup-${toDateStr(d)}-${z2(d.getHours())}${z2(d.getMinutes())}.json`;
    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const file = new File([blob], name, { type: 'application/json' });
    const touch = matchMedia('(pointer:coarse)').matches;
    if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: 'نسخة أوليفيا الاحتياطية' }); toast('تم أخذ النسخة'); refresh(); return; }
      catch (e) { if (e.name === 'AbortError') { toast('تم إلغاء المشاركة', 'err'); return; } }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
    toast('تم أخذ النسخة — حُفظ الملف في مجلد التنزيلات'); refresh();
  } catch (e) { toast('حدث خطأ أثناء أخذ النسخة: ' + e.message, 'err'); }
}
async function snapshot(reason) {
  const images = await IDB.entries('images');
  const id = 's_' + Date.now();
  await IDB.put('snapshots', id, { id, at: new Date().toISOString(), reason, data: JSON.parse(JSON.stringify(DB)), images });
  const meta = (await IDB.get('kv', 'snapmeta')) || [];
  meta.unshift({ id, at: new Date().toISOString(), reason, counts: { products: DB.products.length, orders: DB.orders.length } });
  while (meta.length > 3) { const old = meta.pop(); await IDB.del('snapshots', old.id); }
  await IDB.put('kv', 'snapmeta', meta);
}
async function replaceAllData(data, images) {
  await IDB.clear('images'); Object.keys(IMG).forEach(k => delete IMG[k]);
  await IDB.putMany('images', images || {});
  DB = migrate(data); _cache = null;
  await IDB.put('kv', 'db', DB);
  applyTheme(); S.view = 'home'; location.hash = 'home'; render();
}
function importBackup() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    let p; try { p = JSON.parse(await f.text()); } catch (e) { return toast('هذا الملف ليس نسخة صالحة', 'err'); }
    if (p.app !== 'olivia-sales' || !p.data) return toast('هذا الملف ليس نسخة من منظومة أوليفيا', 'err');
    const c = p.data;
    const older = hasData() && p.dataUpdatedAt && DB.updatedAt && p.dataUpdatedAt < DB.updatedAt;
    const msg = `<div class="info-box"><b>تاريخ النسخة:</b> ${fmtDateTime(p.exportedAt)}<br>
      تحتوي على ${(c.products || []).length} منتج · ${(c.orders || []).length} طلب · ${(c.customers || []).length} زبون</div>
      ${older ? `<div class="warn-box"><i class="ti ti-alert-triangle"></i><div><b>انتبه:</b> هذه النسخة <b>أقدم</b> من البيانات الموجودة في هذا الجهاز (آخر تعديل هنا: ${fmtDateTime(DB.updatedAt)}). إذا تابعت، ستُفقد التعديلات الأحدث.</div></div>` : ''}
      ستُستبدل البيانات الموجودة في هذا الجهاز بهذه النسخة كاملة.<br><span class="muted">قبل الاستبدال تحفظ المنظومة نسخة من بياناتك الحالية، ويمكنك الرجوع إليها من الإعدادات.</span>`;
    if (!await ask(msg, { title: 'إضافة نسخة', ok: older ? 'استبدل رغم ذلك' : 'استبدال البيانات', danger: older })) return;
    try {
      if (hasData()) await snapshot('قبل إضافة نسخة');
      await replaceAllData(p.data, p.images);
      toast('تمت إضافة النسخة — البيانات مكتملة');
    } catch (e) { toast('حدث خطأ: ' + e.message, 'err'); }
  };
  inp.click();
}
async function restoreSnapshot(id) {
  const meta = ((await IDB.get('kv', 'snapmeta')) || []).find(m => m.id === id);
  if (!await ask(`هل تريد إرجاع البيانات إلى نسخة <b>${fmtDateTime(meta.at)}</b> (${esc(meta.reason)})؟<br><span class="muted">ستُحفظ البيانات الحالية أيضاً كنسخة تلقائية.</span>`, { title: 'استرجاع نسخة تلقائية', ok: 'استرجاع' })) return;
  const s = await IDB.get('snapshots', id); if (!s) return toast('النسخة غير موجودة', 'err');
  await snapshot('قبل الاسترجاع');
  await replaceAllData(s.data, s.images);
  toast('تم الاسترجاع');
}
