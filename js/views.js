'use strict';
/* =========================================================
   views.js : الشاشات الرئيسية
   ========================================================= */
const S = { view: 'home', ordStatus: 'all', ordQ: '', prodQ: '', prodCat: 'all', prodStock: 'all', custQ: '', custF: 'all', range: 'month', rFrom: '', rTo: '', expRange: 'month', ledAcc: 'all', purQ: '' };
const NAV = [
  { id: 'home', n: 'الرئيسية', i: 'ti-layout-dashboard' },
  { id: 'orders', n: 'الطلبات', i: 'ti-receipt' },
  { id: 'products', n: 'المنتجات', i: 'ti-diamond' },
  { id: 'customers', n: 'الزبائن', i: 'ti-users' },
  { id: 'purchases', n: 'المشتريات', i: 'ti-package-import' },
  { id: 'expenses', n: 'المصاريف', i: 'ti-wallet' },
  { id: 'treasury', n: 'الخزينة', i: 'ti-building-bank' },
  { id: 'reports', n: 'التقارير', i: 'ti-chart-line' },
  { id: 'settings', n: 'الإعدادات', i: 'ti-settings' },
];
const MORE = ['more', 'customers', 'purchases', 'expenses', 'treasury', 'reports', 'settings'];
const VIEWS = {};

function go(v) { if (location.hash !== '#' + v) location.hash = v; else render(); }
window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (VIEWS[h] && h !== S.view) { S.view = h; render(); window.scrollTo(0, 0); }
});
function render() {
  _cache = null;
  $('#sidebar').innerHTML = sidebarHTML();
  $('#tabbar').innerHTML = tabbarHTML();
  const v = $('#view'); v.innerHTML = VIEWS[S.view]();
  v.classList.remove('enter'); void v.offsetWidth; v.classList.add('enter');
  countUp();
  if (S.view === 'settings') fillSettingsExtras();
}
function refresh() {
  _cache = null; const y = window.scrollY;
  $('#sidebar').innerHTML = sidebarHTML();
  $('#tabbar').innerHTML = tabbarHTML();
  const v = $('#view'); v.classList.remove('enter'); v.innerHTML = VIEWS[S.view]();
  window.scrollTo(0, y);
  if (S.view === 'settings') fillSettingsExtras();
}
function countUp() {
  $$('[data-count]').forEach(el => {
    const target = +el.dataset.count; if (!target) return;
    const t0 = performance.now(), dur = 700;
    const step = t => { const k = Math.min(1, (t - t0) / dur); const e = 1 - Math.pow(1 - k, 3); el.textContent = nfmt(target * e); if (k < 1) requestAnimationFrame(step); else el.textContent = nfmt(target); };
    requestAnimationFrame(step);
  });
}
function sidebarHTML() {
  const n = DB.orders.filter(o => o.status === 'new').length;
  return `<div class="brand">${logoHTML(72)}<div class="brand-en">${esc(DB.settings.storeNameEn || 'OLIVIA')}</div><div class="brand-sub">منظومة المبيعات</div></div>
  <button class="btn primary block" onclick="orderForm()"><i class="ti ti-plus"></i> طلب جديد</button>
  <nav class="nav">${NAV.map(x => `<a class="nav-i ${S.view === x.id ? 'on' : ''}" href="#${x.id}"><i class="ti ${x.i}"></i><span>${x.n}</span>${x.id === 'orders' && n ? `<b class="badge">${n}</b>` : ''}</a>`).join('')}</nav>
  <div class="sb-foot">الإصدار ${APP_VERSION}</div>`;
}
function tabbarHTML() {
  const t = (id, i, n) => `<a class="tab ${S.view === id || (id === 'more' && MORE.includes(S.view)) ? 'on' : ''}" href="#${id}"><i class="ti ${i}"></i><span>${n}</span></a>`;
  return t('home', 'ti-layout-dashboard', 'الرئيسية') + t('orders', 'ti-receipt', 'الطلبات')
    + `<button class="tab tab-new" onclick="orderForm()"><span class="fab"><i class="ti ti-plus"></i></span><span>طلب جديد</span></button>`
    + t('products', 'ti-diamond', 'المنتجات') + t('more', 'ti-dots', 'المزيد');
}
function pageHead(title, sub, actions = '') {
  return `<div class="page-head"><div><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div><div class="head-actions">${actions}</div></div>`;
}
function rangeChips(key, onPick) {
  return `<div class="seg-scroll">${RANGES.map(([k, n]) => `<button class="seg ${S[key] === k ? 'on' : ''}" onclick="S.${key}='${k}';${onPick || 'refresh()'}">${n}</button>`).join('')}</div>
  ${S[key] === 'custom' ? `<div class="range-dates"><span class="lbl">من</span><input type="date" value="${S.rFrom || todayStr()}" onchange="S.rFrom=this.value;refresh()"><span class="lbl">إلى</span><input type="date" value="${S.rTo || todayStr()}" onchange="S.rTo=this.value;refresh()"></div>` : ''}`;
}
function backupBanner() {
  if (!hasData()) return '';
  const lb = DB.settings.lastBackup; const d = lb ? daysAgo(lb) : null;
  if (lb && d < 3) return '';
  return `<div class="banner"><i class="ti ti-cloud-upload"></i><span>${lb ? `آخر نسخة احتياطية منذ ${d} أيام` : 'لم تأخذ أي نسخة احتياطية حتى الآن'}</span><button class="btn primary sm" onclick="exportBackup()">خذ نسخة</button></div>`;
}

/* ================= الرئيسية ================= */
VIEWS.home = () => {
  const now = new Date(), t = todayStr();
  const greet = now.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
  const head = `<div class="page-head"><div class="mob-logo"><span class="only-m">${logoHTML(46)}</span><div><h1>${greet}</h1><div class="sub">${DAYS[now.getDay()]} ${fmtDate(t)}</div></div></div>
    <div class="head-actions"><button class="icon-btn lg" onclick="globalSearch()" aria-label="بحث"><i class="ti ti-search"></i></button><button class="btn primary hide-m" onclick="orderForm()"><i class="ti ti-plus"></i> طلب جديد</button></div></div>`;
  if (!DB.products.length && !DB.orders.length) return head + welcomeHTML();

  const y = new Date(now); y.setDate(now.getDate() - 1); const ys = toDateStr(y);
  const today = pnl({ from: t, to: t }), yest = pnl({ from: ys, to: ys }), month = pnl(rangeOf('month'));
  const delta = yest.net ? Math.round((today.net - yest.net) / yest.net * 100) : null;
  const follow = DB.orders.filter(o => o.status === 'new' || o.status === 'preparing');
  const recvOrders = DB.orders.filter(o => oReceivable(o) > 0);
  const recv = sum(recvOrders, oReceivable); const recvCust = new Set(recvOrders.map(o => o.customerId)).size;

  // مبيعات آخر 7 أيام
  const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(now); d.setDate(now.getDate() - i); const ds = toDateStr(d); days.push({ ds, n: i === 0 ? 'اليوم' : DAYS[d.getDay()].replace('ال', ''), v: pnl({ from: ds, to: ds }).net }); }
  const mx = Math.max(...days.map(d => d.v), 1);

  // مصادر الطلبات هذا الشهر
  const src = {}; month.orders.forEach(o => src[o.source || 'أخرى'] = (src[o.source || 'أخرى'] || 0) + 1);
  const srcArr = Object.entries(src).sort((a, b) => b[1] - a[1]); const srcTot = month.count || 1;

  const recent = [...DB.orders].sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || '')).slice(0, 5);
  const low = DB.products.filter(p => !p.archived && !p.unique && stock(p.id) <= DB.settings.lowStock).sort((a, b) => stock(a.id) - stock(b.id)).slice(0, 6);
  const bal = balances(); const cour = DB.settings.couriers.filter(c => bal[c.id] > 0);

  return head + backupBanner() + `
  <div class="metrics">
    <div class="metric"><span class="ic"><i class="ti ti-coins"></i></span><div class="lbl">مبيعات اليوم</div><div class="v"><span class="num" data-count="${today.net}">${nfmt(today.net)}</span> <small>${esc(DB.settings.currency)}</small></div><div class="d">${delta === null ? `${today.count} طلب` : `<span class="${delta >= 0 ? 'pos' : 'neg'}">${delta >= 0 ? '+' : ''}${delta}%</span> مقارنة بالأمس`}</div></div>
    <div class="metric gold"><span class="ic"><i class="ti ti-trending-up"></i></span><div class="lbl">صافي ربح الشهر</div><div class="v"><span class="num" data-count="${Math.max(0, month.np)}">${nfmt(month.np)}</span> <small>${esc(DB.settings.currency)}</small></div><div class="d">${month.count} طلب هذا الشهر</div></div>
    <button class="metric" style="text-align:right" onclick="S.ordStatus='new';go('orders')"><span class="ic"><i class="ti ti-sparkles"></i></span><div class="lbl">طلبات قيد الانتظار</div><div class="v num">${follow.length}</div><div class="d">${follow.filter(o => o.status === 'new').length} جديد · ${follow.filter(o => o.status === 'preparing').length} قيد التجهيز</div></button>
    <div class="metric"><span class="ic"><i class="ti ti-user-dollar"></i></span><div class="lbl">المتبقي على الزبائن</div><div class="v"><span class="num">${nfmt(recv)}</span> <small>${esc(DB.settings.currency)}</small></div><div class="d ${recvCust ? 'neg' : ''}">${recvCust ? recvCust + ' زبون' : 'لا توجد ديون'}</div></div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">مبيعات آخر 7 أيام <span class="lbl">${esc(DB.settings.currency)}</span></div>
      <div class="bars">${days.map((d, i) => `<div class="bar ${i === 6 ? 'on' : ''}"><span class="val">${d.v ? nfmt(d.v) : ''}</span><div class="b" style="height:${Math.max(3, d.v / mx * 100)}%"></div><span class="t">${d.n}</span></div>`).join('')}</div></div>
    <div class="card"><div class="card-title">مصدر الطلبات <span class="lbl">هذا الشهر</span></div>
      ${srcArr.length ? srcArr.slice(0, 5).map(([k, v], i) => `<div class="prog-row"><span>${esc(k)}</span><span class="${i === 0 ? 'gold' : ''}">${Math.round(v / srcTot * 100)}%</span></div><div class="prog"><i style="width:${v / srcTot * 100}%;${i ? 'background:' + (i === 1 ? 'var(--em)' : 'var(--faint)') : ''}"></i></div>`).join('') : '<p class="lbl">لا توجد طلبات هذا الشهر حتى الآن</p>'}
    </div>
  </div>
  <div class="grid-2">
    <div class="card"><div class="card-title">آخر الطلبات <a class="lbl gold" href="#orders" onclick="S.ordStatus='all'">عرض الكل</a></div>
      ${recent.length ? recent.map(o => { const c = cust(o.customerId); return `<button class="mini-row" onclick="orderDetail('${o.id}')">${thumb(o.items[0] ? (productImg(o.items[0].productId) || o.items[0].img) : null, 'sm')}<div class="grow"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c?.name || 'زبون')} — ${esc(o.items.map(i => i.name).join('، '))}</div><div class="faint" style="font-size:12px">#${o.no} · ${esc(o.source || '')}${o.city ? ' · ' + esc(o.city) : ''}</div></div><div style="text-align:left"><div class="num">${nfmt(oTotal(o))}</div>${pill(o.status)}</div></button>`; }).join('') : '<p class="lbl">لا توجد طلبات حتى الآن</p>'}
    </div>
    <div>
      <div class="card"><div class="card-title"><span><i class="ti ti-alert-triangle neg" style="vertical-align:-3px"></i> قارب على النفاد</span><a class="lbl gold" href="#products" onclick="S.prodStock='low'">الكل</a></div>
        ${low.length ? low.map(p => `<button class="mini-row" onclick="productDetail('${p.id}')">${thumb(p.images[0], 'xs')}<span class="grow">${esc(p.name)}</span>${colorDot(p.color)}<b class="num ${stock(p.id) <= 0 ? 'neg' : 'gold'}">${stock(p.id) <= 0 ? 'نفد' : stock(p.id)}</b></button>`).join('') : '<p class="lbl" style="margin:0">المخزون جيد، ولا يوجد صنف قارب على النفاد</p>'}
      </div>
      ${cour.length ? `<div class="card" style="margin-top:14px"><div class="card-title">عند شركات التوصيل <a class="lbl gold" href="#treasury">الخزينة</a></div>${cour.map(c => `<div class="mini-row"><i class="ti ti-truck-delivery gold"></i><span class="grow">${esc(c.n)}</span><b>${money(bal[c.id])}</b></div>`).join('')}</div>` : ''}
    </div>
  </div>`;
};
function welcomeHTML() {
  return `<div class="card welcome">${logoHTML(96)}<h2>أهلاً بك في منظومة ${esc(DB.settings.storeName)}</h2><p>ثلاث خطوات لتبدأ العمل</p>
  <div class="steps">
    <button class="step-card" onclick="productForm()"><span class="n">1</span><div><b>أضف منتجاتك</b><span>صوّر القطع وأدخل أسعارها وكمياتها</span></div></button>
    <button class="step-card" onclick="orderForm()"><span class="n">2</span><div><b>سجّل أول طلب</b><span>اختر الزبون والمنتجات والتوصيل</span></div></button>
    <button class="step-card" onclick="go('settings')"><span class="n">3</span><div><b>راجع الإعدادات</b><span>المدن وأسعار التوصيل وشركات الشحن</span></div></button>
  </div></div>`;
}

/* ================= الطلبات ================= */
VIEWS.orders = () => {
  const counts = { all: DB.orders.length }; Object.keys(ST).forEach(k => counts[k] = 0); DB.orders.forEach(o => counts[o.status]++);
  return pageHead('الطلبات', `${DB.orders.length} طلب`, `<button class="btn primary hide-m" onclick="orderForm()"><i class="ti ti-plus"></i> طلب جديد</button>`)
    + `<div class="toolbar"><div class="search-box"><i class="ti ti-search"></i><input type="search" placeholder="ابحث برقم الطلب أو الزبون أو الهاتف أو المنتج" value="${esc(S.ordQ)}" oninput="S.ordQ=this.value;$('#lst').innerHTML=ordersList()"></div></div>
    <div class="seg-scroll">${[['all', 'الكل'], ...Object.entries(ST).map(([k, v]) => [k, v.n])].map(([k, n]) => `<button class="seg ${S.ordStatus === k ? 'on' : ''}" onclick="S.ordStatus='${k}';refresh()">${n} <b>${counts[k]}</b></button>`).join('')}</div>
    <div class="list" id="lst">${ordersList()}</div>`;
};
function ordersList() {
  const q = S.ordQ.trim();
  let list = DB.orders.filter(o => S.ordStatus === 'all' || o.status === S.ordStatus);
  if (q) list = list.filter(o => { const c = cust(o.customerId); return String(o.no).includes(q) || (c && (c.name.includes(q) || normPhone(c.phone).includes(normPhone(q) || '#'))) || o.items.some(i => i.name.includes(q)); });
  list.sort((a, b) => (b.date + (b.createdAt || '')).localeCompare(a.date + (a.createdAt || '')));
  if (!list.length) return emptyState('ti-receipt', q ? 'لا توجد نتائج' : 'لا توجد طلبات هنا', q ? 'جرّب كلمة أخرى' : 'سجّل طلباً جديداً من الزر الذهبي', q ? '' : `<button class="btn primary" onclick="orderForm()"><i class="ti ti-plus"></i> طلب جديد</button>`);
  return list.map(orderRow).join('');
}
function orderRow(o) {
  const c = cust(o.customerId); const f = o.items[0]; const due = oReceivable(o);
  return `<button class="row-card" onclick="orderDetail('${o.id}')">${thumb(f ? (productImg(f.productId) || f.img) : null)}
    <div class="rc-main"><div class="rc-title">${esc(c?.name || 'زبون')} <span class="faint" style="font-weight:400">#${o.no}</span></div>
    <div class="rc-sub">${esc(o.items.map(i => i.name + (i.qty > 1 ? ' ×' + i.qty : '')).join('، '))}</div>
    <div class="rc-meta">${fmtDate(o.date, false)} · ${esc(o.source || '')}${o.city ? ' · ' + esc(o.city) : ''} · ${PAY[o.payMethod]?.n || ''}</div></div>
    <div class="rc-end"><div class="rc-amt">${money(oTotal(o))}</div>${pill(o.status)}${due > 0 ? `<span class="pill pill-rose sm">متبقٍّ ${nfmt(due)}</span>` : ''}</div></button>`;
}

/* ================= المنتجات ================= */
VIEWS.products = () => {
  const cats = DB.settings.categories;
  const live = DB.products.filter(p => !p.archived);
  return pageHead('المنتجات', `${live.length} صنف · قيمة المخزون ${moneyT(sum(live, p => Math.max(0, stock(p.id)) * p.cost))}`, `<button class="btn primary" onclick="productForm()"><i class="ti ti-plus"></i> صنف جديد</button>`)
    + `<div class="toolbar"><div class="search-box"><i class="ti ti-search"></i><input type="search" placeholder="ابحث بالاسم أو الكود أو الحجر" value="${esc(S.prodQ)}" oninput="S.prodQ=this.value;$('#lst').innerHTML=productsList()"></div>
      <select style="width:auto;max-width:150px" onchange="S.prodStock=this.value;$('#lst').innerHTML=productsList()">${[['all', 'كل المخزون'], ['in', 'متوفر'], ['low', 'قارب على النفاد'], ['out', 'نافد / مباع'], ['archived', 'المؤرشف']].map(([k, n]) => `<option value="${k}" ${S.prodStock === k ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
    <div class="seg-scroll">${[['all', 'الكل'], ...cats.map(c => [c, c])].map(([k, n]) => `<button class="seg ${S.prodCat === k ? 'on' : ''}" onclick="S.prodCat='${esc(k)}';refresh()">${esc(n)}</button>`).join('')}</div>
    <div id="lst">${productsList()}</div>`;
};
function productMatch(p, q) {
  if (!q) return true; q = q.trim();
  return [p.name, p.sku, p.stone, p.category, p.color, p.metal].some(x => (x || '').toLowerCase().includes(q.toLowerCase()));
}
function productsList() {
  const low = DB.settings.lowStock;
  let list = DB.products.filter(p => (S.prodStock === 'archived') === !!p.archived);
  list = list.filter(p => (S.prodCat === 'all' || p.category === S.prodCat) && productMatch(p, S.prodQ));
  if (S.prodStock === 'in') list = list.filter(p => stock(p.id) > 0);
  if (S.prodStock === 'low') list = list.filter(p => !p.unique && stock(p.id) <= low);
  if (S.prodStock === 'out') list = list.filter(p => stock(p.id) <= 0);
  list.sort((a, b) => (stock(b.id) > 0) - (stock(a.id) > 0) || (b.createdAt || '').localeCompare(a.createdAt || ''));
  if (!list.length) return emptyState('ti-diamond', DB.products.length ? 'لا توجد أصناف' : 'ابدأ بأول صنف', DB.products.length ? 'جرّب بحثاً أو تصفية أخرى' : 'صوّر القطعة وأدخل سعرها، وستتولى المنظومة الباقي', DB.products.length ? '' : `<button class="btn primary" onclick="productForm()"><i class="ti ti-camera"></i> صنف جديد</button>`);
  return `<div class="p-grid">${list.map(productCard).join('')}</div>`;
}
function stockBadge(p) {
  const s = stock(p.id);
  if (p.unique) return s > 0 ? '<span class="pill pill-gold sm">قطعة فريدة</span>' : '<span class="pill pill-gray sm">مباعة</span>';
  if (s <= 0) return '<span class="pill pill-rose sm">نفد</span>';
  if (s <= DB.settings.lowStock) return `<span class="pill pill-rose sm">متبقٍّ ${s}</span>`;
  return `<span class="pill pill-gray sm">${s} قطعة</span>`;
}
function productCard(p) {
  return `<button class="p-card ${stock(p.id) <= 0 ? 'out' : ''}" onclick="productDetail('${p.id}')"><div class="p-img">${p.images[0] ? `<img data-img="${p.images[0]}" alt="">` : '<i class="ti ti-diamond"></i>'}${stockBadge(p)}</div>
  <div class="p-info"><div class="p-name">${esc(p.name)}</div><div class="p-sub">${colorDot(p.color)}<span>${esc([p.stone, p.category].filter(Boolean).join(' · '))}</span></div><div class="p-price">${money(p.price)}</div></div></button>`;
}

/* ================= الزبائن ================= */
function custStats(id) {
  const os = DB.orders.filter(o => o.customerId === id);
  const act = os.filter(o => ACTIVE(o.status));
  return { orders: os, count: act.length, spent: sum(act, oTotal), due: sum(os, oReceivable), last: os.map(o => o.date).sort().pop() };
}
VIEWS.customers = () => pageHead('الزبائن', `${DB.customers.length} زبون`, `<button class="btn primary" onclick="customerForm()"><i class="ti ti-user-plus"></i> زبون جديد</button>`)
  + `<div class="toolbar"><div class="search-box"><i class="ti ti-search"></i><input type="search" placeholder="ابحث بالاسم أو الهاتف أو المدينة" value="${esc(S.custQ)}" oninput="S.custQ=this.value;$('#lst').innerHTML=customersList()"></div></div>
  <div class="seg-scroll">${[['all', 'الكل'], ['due', 'عليهم مستحقات'], ['top', 'الأكثر شراء']].map(([k, n]) => `<button class="seg ${S.custF === k ? 'on' : ''}" onclick="S.custF='${k}';refresh()">${n}</button>`).join('')}</div>
  <div class="list" id="lst">${customersList()}</div>`;
function customersList() {
  const q = S.custQ.trim();
  let list = DB.customers.map(c => ({ c, s: custStats(c.id) }));
  if (q) list = list.filter(({ c }) => c.name.includes(q) || (c.city || '').includes(q) || (normPhone(q) && normPhone(c.phone).includes(normPhone(q))));
  if (S.custF === 'due') list = list.filter(x => x.s.due > 0);
  if (S.custF === 'top') list.sort((a, b) => b.s.spent - a.s.spent); else list.sort((a, b) => (b.s.last || '').localeCompare(a.s.last || ''));
  if (!list.length) return emptyState('ti-users', q || S.custF !== 'all' ? 'لا يوجد زبائن' : 'لا يوجد زبائن حتى الآن', 'يُسجَّل الزبائن تلقائياً عند تسجيل الطلبات');
  return list.map(({ c, s }) => `<button class="row-card" onclick="customerDetail('${c.id}')"><div class="avatar">${esc(initials(c.name))}</div>
    <div class="rc-main"><div class="rc-title">${esc(c.name)}</div><div class="rc-meta">${esc(c.phone || 'بدون رقم')}${c.city ? ' · ' + esc(c.city) : ''} · ${s.count} طلب</div></div>
    <div class="rc-end"><div class="rc-amt">${money(s.spent)}</div>${s.due > 0 ? `<span class="pill pill-rose sm">متبقٍّ ${nfmt(s.due)}</span>` : ''}</div></button>`).join('');
}

/* ================= المشتريات ================= */
VIEWS.purchases = () => {
  const m = rangeOf('month'); const mt = sum(DB.purchases.filter(p => inR(p.date, m)), puTotal);
  const due = sum(DB.purchases, puDue);
  const list = [...DB.purchases].sort((a, b) => (b.date + b.no).localeCompare(a.date + a.no));
  return pageHead('المشتريات', 'البضاعة التي تشتريها من الموردين', `<button class="btn primary" onclick="purchaseForm()"><i class="ti ti-package-import"></i> شراء بضاعة</button>`)
    + `<div class="grid-eq" style="margin:0 0 16px"><div class="metric"><div class="lbl">مشتريات هذا الشهر</div><div class="v">${money(mt)}</div></div><div class="metric"><div class="lbl">المتبقي للموردين</div><div class="v ${due ? 'neg' : ''}">${money(due)}</div></div></div>
    <div class="list">${list.length ? list.map(p => `<button class="row-card" onclick="purchaseDetail('${p.id}')"><div class="avatar"><i class="ti ti-package"></i></div>
      <div class="rc-main"><div class="rc-title">${esc(p.supplier || 'مورد')} <span class="faint" style="font-weight:400">#${p.no}</span></div><div class="rc-sub">${esc(p.items.map(i => (prod(i.productId)?.name || 'صنف') + ' ×' + i.qty).join('، '))}</div><div class="rc-meta">${fmtDate(p.date)}</div></div>
      <div class="rc-end"><div class="rc-amt">${money(puTotal(p))}</div>${puDue(p) > 0 ? `<span class="pill pill-rose sm">متبقٍّ ${nfmt(puDue(p))}</span>` : '<span class="pill pill-em sm">خالص</span>'}</div></button>`).join('')
      : emptyState('ti-package-import', 'لا توجد مشتريات مسجلة', 'عند وصول بضاعة جديدة سجّلها هنا، وسيُحدَّث المخزون والتكلفة تلقائياً', `<button class="btn primary" onclick="purchaseForm()"><i class="ti ti-plus"></i> شراء بضاعة</button>`)}</div>`;
};

/* ================= المصاريف ================= */
VIEWS.expenses = () => {
  const r = rangeOf(S.expRange === 'custom' ? 'custom' : S.expRange);
  const list = DB.expenses.filter(e => inR(e.date, r)).sort((a, b) => b.date.localeCompare(a.date));
  const tot = sum(list, e => e.amount);
  const byCat = {}; list.forEach(e => byCat[e.cat] = (byCat[e.cat] || 0) + +e.amount);
  const cats = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  return pageHead('المصاريف', 'إعلانات، تغليف، إيجار، وغيرها', `<button class="btn primary" onclick="expenseForm()"><i class="ti ti-plus"></i> مصروف جديد</button>`)
    + rangeChips('expRange')
    + `<div class="grid-2" style="margin-top:0"><div class="card"><div class="card-title">المصاريف <span class="gold">${money(tot)}</span></div>
      ${list.length ? list.map(e => `<div class="mini-row"><div class="avatar" style="width:36px;height:36px;font-size:13px"><i class="ti ti-receipt-2"></i></div><div class="grow"><div>${esc(e.cat)}${e.note ? ` <span class="muted">— ${esc(e.note)}</span>` : ''}</div><div class="faint" style="font-size:12px">${fmtDate(e.date)} · من ${esc(accName(e.acc))}</div></div><b>${money(e.amount)}</b><button class="icon-btn plain" onclick="deleteExpense('${e.id}')" aria-label="حذف"><i class="ti ti-trash"></i></button></div>`).join('') : '<p class="lbl">لا توجد مصاريف في هذه الفترة</p>'}
      </div><div class="card"><div class="card-title">حسب النوع</div>${cats.length ? cats.map(([k, v]) => `<div class="prog-row"><span>${esc(k)}</span><span>${money(v)}</span></div><div class="prog"><i style="width:${v / tot * 100}%"></i></div>`).join('') : '<p class="lbl">—</p>'}</div></div>`;
};

/* ================= الخزينة ================= */
VIEWS.treasury = () => {
  const b = balances(); const accs = accounts();
  const liquid = sum(accs, a => b[a.id]);
  const all = pnl({ from: '0000-01-01', to: '9999-12-31' });
  let L = ledger(); if (S.ledAcc !== 'all') L = L.filter(l => l.acc === S.ledAcc);
  return pageHead('الخزينة', 'أين أموالك بالضبط', `<button class="btn ghost" onclick="moveForm('transfer')"><i class="ti ti-arrows-exchange"></i> تحويل</button>`)
    + `<div class="acc-cards">
      <div class="acc total"><div class="h"><i class="ti ti-moneybag"></i> المجموع</div><div class="v">${money(liquid)}</div><div class="lbl">إجمالي الأموال في جميع الحسابات</div></div>
      ${accs.map(a => `<div class="acc"><div class="h"><i class="ti ${a.i}"></i> ${a.courier ? 'عند ' : ''}${esc(a.n)}</div><div class="v ${b[a.id] < 0 ? 'neg' : ''}">${money(b[a.id])}</div>
        ${a.courier ? (b[a.id] > 0 ? `<button class="btn sm em" onclick="moveForm('transfer','${a.id}')"><i class="ti ti-download"></i> استلام من الشركة</button>` : b[a.id] < 0 ? `<button class="btn sm ghost" onclick="moveForm('transfer','cash','${a.id}')">سداد للشركة</button>` : '<div class="lbl">لا توجد لديها مبالغ لك</div>') : `<div class="lbl">${a.id === 'cash' ? 'المبالغ النقدية التي بحوزتك' : 'رصيد الحساب المصرفي'}</div>`}</div>`).join('')}
    </div>
    <div class="grid-3" style="margin-top:14px">
      <button class="card" style="text-align:right" onclick="moveForm('capital')"><div class="card-title"><span><i class="ti ti-pig-money gold"></i> رأس المال</span><i class="ti ti-plus faint"></i></div><div style="font-size:20px">${money(all.cap)}</div><div class="lbl">أموال أدخلتها إلى المتجر</div></button>
      <button class="card" style="text-align:right" onclick="moveForm('withdraw')"><div class="card-title"><span><i class="ti ti-arrow-up-right gold"></i> السحوبات</span><i class="ti ti-plus faint"></i></div><div style="font-size:20px">${money(all.wd)}</div><div class="lbl">مبالغ سحبتها لنفسك (ليست مصروفاً)</div></button>
      <div class="card"><div class="card-title"><span><i class="ti ti-box gold"></i> قيمة المخزون</span></div><div style="font-size:20px">${money(sum(DB.products.filter(p => !p.archived), p => Math.max(0, stock(p.id)) * p.cost))}</div><div class="lbl">بسعر التكلفة</div></div>
    </div>
    <div class="section-title">حركة الأموال</div>
    <div class="seg-scroll">${[['all', 'الكل'], ...accs.map(a => [a.id, a.n])].map(([k, n]) => `<button class="seg ${S.ledAcc === k ? 'on' : ''}" onclick="S.ledAcc='${k}';refresh()">${esc(n)}</button>`).join('')}</div>
    <div class="card">${L.length ? L.slice(0, 150).map(l => `<div class="mini-row"><i class="ti ${l.amount >= 0 ? 'ti-arrow-down-left pos' : 'ti-arrow-up-right neg'}"></i><div class="grow"><div>${esc(l.label)}</div><div class="faint" style="font-size:12px">${fmtDate(l.date)} · ${esc(accName(l.acc))}</div></div><b class="num ${l.amount >= 0 ? 'pos' : 'neg'}">${l.amount >= 0 ? '+' : ''}${nfmt(l.amount)}</b>${l.ref.t === 'move' ? `<button class="icon-btn plain" onclick="deleteMove('${l.ref.id}')" aria-label="حذف"><i class="ti ti-trash"></i></button>` : ''}</div>`).join('') : '<p class="lbl" style="margin:0">لا توجد حركة حتى الآن</p>'}</div>`;
};

/* ================= التقارير ================= */
VIEWS.reports = () => {
  const r = rangeOf(S.range); const p = pnl(r);
  return pageHead('التقارير', `${fmtDate(r.from === '0000-01-01' ? (DB.createdAt || '').slice(0, 10) : r.from)} — ${fmtDate(r.to)}`, `<button class="btn ghost" onclick="printReport()"><i class="ti ti-printer"></i> طباعة</button>`)
    + rangeChips('range') + reportBody(r, p);
};
function reportBody(r, p, forPrint = false) {
  const pct = (a, b) => b ? Math.round(a / b * 100) + '%' : '—';
  const row = (n, v, cls = '') => `<tr class="${cls}"><td>${n}</td><td>${money(v)}</td></tr>`;
  const plT = `<table class="pl">
    ${row('المبيعات', p.gross)}${p.disc ? row('− التخفيضات', -p.disc, 'sub') : ''}
    ${row('صافي المبيعات', p.net, 'tot')}
    ${row('− تكلفة البضاعة المباعة', -p.cogs, 'sub')}
    ${row(`الربح الإجمالي <small>(${pct(p.gp, p.net)})</small>`, p.gp, 'tot')}
    ${row('± فرق التوصيل', p.deliv, 'sub')}
    ${row('− المصاريف', -p.exp, 'sub')}
    ${p.loss ? row('− التالف والمفقود', -p.loss, 'sub') : ''}
    <tr class="grand"><td>صافي الربح</td><td class="${p.np >= 0 ? 'gold' : 'neg'}">${money(p.np)}</td></tr></table>
    ${p.wd ? `<div class="hint">السحوبات في هذه الفترة: ${money(p.wd)} (لا تُخصم من الربح)</div>` : ''}`;
  if (forPrint) return plT;
  // تفاصيل
  const by = (keyFn) => { const m = {}; p.orders.forEach(o => { const k = keyFn(o) || 'غير محدد'; m[k] = (m[k] || 0) + oSub(o) - (+o.discount || 0); }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
  const bars = (arr) => { const t = sum(arr, x => x[1]) || 1; return arr.length ? arr.slice(0, 8).map(([k, v], i) => `<div class="prog-row"><span>${esc(k)}</span><span>${money(v)} <small>${Math.round(v / t * 100)}%</small></span></div><div class="prog"><i style="width:${v / t * 100}%;${i ? 'opacity:.6' : ''}"></i></div>`).join('') : '<p class="lbl">لا توجد بيانات</p>'; };
  const catM = {}, prodM = {};
  p.orders.forEach(o => o.items.forEach(i => { const pr = prod(i.productId); const c = pr?.category || 'غير محدد'; catM[c] = (catM[c] || 0) + i.qty * i.price; const k = i.productId; prodM[k] ||= { n: i.name, q: 0, v: 0, pr: 0 }; prodM[k].q += +i.qty; prodM[k].v += i.qty * i.price; prodM[k].pr += i.qty * (i.price - (+i.cost || 0)); }));
  const top = Object.entries(prodM).sort((a, b) => b[1].q - a[1].q).slice(0, 10);
  const L = ledger().filter(l => inR(l.date, r));
  const inByAcc = {}; L.forEach(l => { if (l.amount > 0 && l.ref.t === 'order') inByAcc[l.acc] = (inByAcc[l.acc] || 0) + l.amount; });
  const live = DB.products.filter(x => !x.archived);
  return `<div class="metrics">
      <div class="metric"><div class="lbl">صافي المبيعات</div><div class="v">${money(p.net)}</div><div class="d">${p.count} طلب</div></div>
      <div class="metric gold"><div class="lbl">صافي الربح</div><div class="v">${money(p.np)}</div><div class="d">هامش ${pct(p.np, p.net)}</div></div>
      <div class="metric"><div class="lbl">متوسط الطلب</div><div class="v">${money(p.count ? p.net / p.count : 0)}</div><div class="d">${p.returned} مرتجع · ${p.cancelled} ملغي</div></div>
      <div class="metric"><div class="lbl">المشتريات</div><div class="v">${money(p.pur)}</div><div class="d">مصاريف ${nfmt(p.exp)}</div></div>
    </div>
    <div class="grid-2"><div class="card"><div class="card-title">الأرباح والخسائر</div>${plT}</div>
      <div class="card"><div class="card-title">المحصّل من الزبائن <span class="lbl">حسب الحساب</span></div>
        ${Object.keys(inByAcc).length ? Object.entries(inByAcc).map(([k, v]) => `<div class="mini-row"><span class="grow">${esc(accName(k))}</span><b>${money(v)}</b></div>`).join('') : '<p class="lbl">لم تدخل أي مبالغ في هذه الفترة</p>'}
        <div class="card-title" style="margin-top:18px">المخزون <span class="lbl">الآن</span></div>
        <div class="mini-row"><span class="grow">قيمة المخزون بسعر التكلفة</span><b>${money(sum(live, x => Math.max(0, stock(x.id)) * x.cost))}</b></div>
        <div class="mini-row"><span class="grow">قيمة المخزون بسعر البيع</span><b>${money(sum(live, x => Math.max(0, stock(x.id)) * x.price))}</b></div>
        <div class="mini-row"><span class="grow">عدد القطع</span><b class="num">${sum(live, x => Math.max(0, stock(x.id)))}</b></div>
      </div></div>
    <div class="grid-eq">
      <div class="card"><div class="card-title">حسب المصدر</div>${bars(by(o => o.source))}</div>
      <div class="card"><div class="card-title">حسب المدينة</div>${bars(by(o => o.city))}</div>
      <div class="card"><div class="card-title">حسب الصنف</div>${bars(Object.entries(catM).sort((a, b) => b[1] - a[1]))}</div>
      <div class="card"><div class="card-title">الأكثر مبيعاً</div>${top.length ? top.map(([id, x], i) => `<button class="mini-row" onclick="productDetail('${id}')"><b class="gold num" style="width:20px">${i + 1}</b>${thumb(productImg(id), 'xs')}<span class="grow">${esc(x.n)}</span><span class="muted num">${x.q} قطعة</span><b>${money(x.v)}</b></button>`).join('') : '<p class="lbl">لا توجد مبيعات</p>'}</div>
    </div>`;
}
function printReport() {
  const r = rangeOf(S.range); const p = pnl(r); const s = DB.settings;
  $('#print').innerHTML = `<div class="inv rep"><div class="inv-head"><div class="inv-brand"><img src="${s.logo ? IMG[s.logo] || '' : 'icons/logo.png'}"><div><div class="inv-en">${esc(s.storeNameEn)}</div><div>${esc(s.storeName)}</div></div></div>
    <div class="inv-meta"><div class="inv-title">تقرير الأرباح</div><div>${fmtDate(r.from === '0000-01-01' ? (DB.createdAt || '').slice(0, 10) : r.from)} — ${fmtDate(r.to)}</div><div>عدد الطلبات: ${p.count}</div></div></div>
    ${reportBody(r, p, true)}<div class="inv-foot">طُبع في ${fmtDateTime(new Date().toISOString())}</div></div>`;
  setTimeout(() => window.print(), 300);
}

/* ================= المزيد (للإيباد) ================= */
VIEWS.more = () => pageHead('المزيد', '') + `<div class="tiles">${NAV.filter(n => MORE.includes(n.id)).map(n => {
  const sub = { customers: `${DB.customers.length} زبون`, purchases: 'البضاعة والموردين', expenses: 'إعلانات، تغليف…', treasury: 'النقدية، المصرف، التوصيل', reports: 'الأرباح والمبيعات', settings: 'المتجر والنسخ الاحتياطي' }[n.id];
  return `<a class="tile" href="#${n.id}"><span class="ti-wrap"><i class="ti ${n.i}"></i></span><b>${n.n}</b><span>${sub}</span></a>`; }).join('')}</div>
  <div style="margin-top:16px">${backupBanner()}</div>`;

/* ================= الإعدادات ================= */
VIEWS.settings = () => {
  const s = DB.settings;
  const listEd = (key, title, icon) => `<div class="card set-sec"><div class="card-title"><span><i class="ti ${icon}"></i> ${title}</span></div>
    <div class="chips static">${s[key].map((v, i) => `<span class="chip">${esc(v)}<button class="x" onclick="listRemove('${key}',${i})" aria-label="حذف"><i class="ti ti-x"></i></button></span>`).join('')}<button class="chip-add" onclick="listAdd('${key}')"><i class="ti ti-plus"></i> إضافة</button></div></div>`;
  return pageHead('الإعدادات', `الإصدار ${APP_VERSION}`) + `
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-cloud-upload"></i> النسخ الاحتياطي</span><span class="lbl">${s.lastBackup ? 'آخر نسخة: ' + fmtDateTime(s.lastBackup) : 'لم تأخذ نسخة حتى الآن'}</span></div>
    <p class="lbl" style="margin-top:-4px">لنقل البيانات من الإيباد إلى الكمبيوتر (أو العكس): خذ نسخة من الجهاز الأول، وأرسل الملف إلى الجهاز الآخر، ثم اختر عليه "إضافة نسخة".</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" onclick="exportBackup()"><i class="ti ti-cloud-upload"></i> أخذ نسخة</button><button class="btn" onclick="importBackup()"><i class="ti ti-cloud-download"></i> إضافة نسخة</button></div>
    <div id="snaps" style="margin-top:14px"></div></div>
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-building-store"></i> بيانات المتجر</span></div>
    <div style="display:flex;gap:16px;align-items:center;margin-bottom:14px">${logoHTML(70)}<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" onclick="changeLogo()"><i class="ti ti-photo"></i> تغيير الشعار</button>${s.logo ? '<button class="btn sm ghost" onclick="resetLogo()">الشعار الأصلي</button>' : ''}</div></div>
    <div class="grid2"><label class="field"><span>اسم المتجر</span><input value="${esc(s.storeName)}" onchange="setS('storeName',this.value)"></label><label class="field"><span>الاسم بالإنجليزي</span><input value="${esc(s.storeNameEn)}" onchange="setS('storeNameEn',this.value)" dir="ltr"></label>
    <label class="field"><span>رقم الهاتف</span><input value="${esc(s.phone)}" inputmode="tel" onchange="setS('phone',this.value)"></label><label class="field"><span>المدينة</span><input value="${esc(s.city)}" onchange="setS('city',this.value)"></label>
    <label class="field"><span>الشعار النصي</span><input value="${esc(s.tagline)}" onchange="setS('tagline',this.value)"></label><label class="field"><span>العملة</span><input value="${esc(s.currency)}" onchange="setS('currency',this.value)"></label></div>
    <label class="field"><span>رسالة آخر الفاتورة</span><input value="${esc(s.invoiceNote)}" onchange="setS('invoiceNote',this.value)"></label>
    <label class="field" style="max-width:260px"><span>تنبيه "قارب على النفاد" عندما تصل الكمية إلى</span><input type="number" min="0" value="${s.lowStock}" onchange="setS('lowStock',+this.value||0)"></label></div>
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-palette"></i> المظهر</span></div>
    <div class="chips">${[['dark', 'داكن', 'ti-moon'], ['light', 'فاتح', 'ti-sun'], ['auto', 'حسب الجهاز', 'ti-device-ipad']].map(([k, n, i]) => `<button class="chip ${s.theme === k ? 'on' : ''}" onclick="setS('theme','${k}');applyTheme();refresh()"><i class="ti ${i}"></i> ${n}</button>`).join('')}</div></div>
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-map-pin"></i> المدن وسعر التوصيل</span></div>
    ${s.cities.map((c, i) => `<div class="city-row"><input value="${esc(c.n)}" onchange="DB.settings.cities[${i}].n=this.value.trim();save()"><input type="number" min="0" value="${c.fee}" onchange="DB.settings.cities[${i}].fee=+this.value||0;save()"><button class="icon-btn" onclick="DB.settings.cities.splice(${i},1);save();refresh()" aria-label="حذف"><i class="ti ti-trash"></i></button></div>`).join('')}
    <button class="btn sm ghost" onclick="DB.settings.cities.push({n:'مدينة جديدة',fee:0});save();refresh()"><i class="ti ti-plus"></i> مدينة</button></div>
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-truck-delivery"></i> شركات التوصيل</span></div>
    ${s.couriers.map((c, i) => `<div class="city-row"><input value="${esc(c.n)}" onchange="DB.settings.couriers[${i}].n=this.value.trim();save()"><button class="icon-btn" onclick="removeCourier('${c.id}')" aria-label="حذف"><i class="ti ti-trash"></i></button></div>`).join('')}
    <button class="btn sm ghost" onclick="DB.settings.couriers.push({id:'c'+uid(),n:'شركة جديدة'});save();refresh()"><i class="ti ti-plus"></i> شركة</button></div>
  ${listEd('categories', 'الأصناف', 'ti-category')}${listEd('stones', 'أنواع الأحجار', 'ti-diamond')}${listEd('metals', 'المعادن', 'ti-circle-dot')}${listEd('sources', 'مصادر الطلبات', 'ti-brand-tiktok')}${listEd('expenseCats', 'أنواع المصاريف', 'ti-wallet')}
  <div class="card set-sec"><div class="card-title"><span><i class="ti ti-info-circle"></i> حول المنظومة</span><span class="lbl">الإصدار ${APP_VERSION}</span></div>
    <button class="btn sm" onclick="showWhatsNew()"><i class="ti ti-sparkles"></i> ما الجديد</button> <span class="lbl" id="persist"></span></div>
  <div class="card set-sec" style="border-color:var(--rose-soft)"><div class="card-title"><span><i class="ti ti-alert-triangle" style="color:var(--rose)"></i> مسح كل البيانات</span></div>
    <p class="lbl" style="margin-top:-4px">يحذف جميع المنتجات والطلبات والزبائن من هذا الجهاز. خذ نسخة احتياطية قبل ذلك.</p><button class="btn danger sm" onclick="wipeAll()">مسح كل البيانات</button></div>`;
};
async function fillSettingsExtras() {
  const box = $('#snaps'); if (!box) return;
  const meta = (await IDB.get('kv', 'snapmeta')) || [];
  box.innerHTML = meta.length ? `<div class="lbl" style="margin-bottom:4px">نسخ تلقائية في الجهاز (للطوارئ)</div>` + meta.map(m => `<div class="snap"><i class="ti ti-history gold"></i><div class="grow">${esc(m.reason)}<div class="faint" style="font-size:12px">${fmtDateTime(m.at)} · ${m.counts.products} منتج · ${m.counts.orders} طلب</div></div><button class="btn sm ghost" onclick="restoreSnapshot('${m.id}')">استرجاع</button></div>`).join('') : '';
  const pe = $('#persist');
  if (pe && navigator.storage?.persisted) { const p = await navigator.storage.persisted(); pe.textContent = p ? ' · الحفظ الدائم مفعّل' : ''; }
}
function setS(k, v) { DB.settings[k] = typeof v === 'string' ? v.trim() : v; save(); if (['storeNameEn', 'storeName'].includes(k)) $('#sidebar').innerHTML = sidebarHTML(); }
async function listAdd(key) { const v = await promptModal('إضافة', { placeholder: 'اكتب الاسم' }); if (!v) return; if (!DB.settings[key].includes(v)) DB.settings[key].push(v); save(); refresh(); }
function listRemove(key, i) { DB.settings[key].splice(i, 1); save(); refresh(); }
function removeCourier(id) {
  if (DB.orders.some(o => o.courierId === id) || DB.moves.some(m => m.from === id || m.to === id)) return toast('هذه الشركة مرتبطة بطلبات، يمكنك تغيير اسمها فقط', 'err');
  DB.settings.couriers = DB.settings.couriers.filter(c => c.id !== id); save(); refresh();
}
function changeLogo() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
  inp.onchange = async () => { const f = inp.files[0]; if (!f) return; const d = await cropImage(await fileToDataURL(f, 1200)); if (!d) return; const old = DB.settings.logo; DB.settings.logo = await putImg(d); if (old) delImg(old); save(); refresh(); toast('تم تغيير الشعار'); };
  inp.click();
}
function resetLogo() { const old = DB.settings.logo; DB.settings.logo = null; if (old) delImg(old); save(); refresh(); }
async function wipeAll() {
  const v = await promptModal('اكتب كلمة "مسح" للتأكيد', { placeholder: 'مسح' });
  if (v !== 'مسح') return;
  await snapshot('قبل مسح كل البيانات');
  const s = DB.settings; const fresh = defaultDB(); fresh.settings = Object.assign(fresh.settings, { storeName: s.storeName, storeNameEn: s.storeNameEn, phone: s.phone, city: s.city, logo: s.logo, theme: s.theme, cities: s.cities, couriers: s.couriers });
  DB = fresh; await save(); go('home'); toast('تم المسح — يمكنك استرجاع البيانات من النسخ التلقائية عند الحاجة');
}
function showWhatsNew(afterUpdate = false) {
  openModal(`${mHead(afterUpdate ? 'تم تحديث المنظومة ✨' : 'ما الجديد')}<div class="m-body">${afterUpdate ? '<div class="info-box">بياناتك كاملة كما هي، وحُفظت نسخة تلقائية منها قبل التحديث.</div>' : ''}
    ${WHATS_NEW.map(w => `<div style="margin-bottom:16px"><b>الإصدار ${w.v}</b> <span class="lbl">${fmtDate(w.date)}</span><ul style="margin:6px 0 0;padding-right:20px;color:var(--muted)">${w.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul></div>`).join('')}</div>
    <div class="m-foot"><button class="btn primary" data-close>حسناً</button></div>`, { size: 'sm' });
}

/* ================= بحث شامل ================= */
function globalSearch() {
  const w = openModal(`${mHead('بحث')}<div class="m-body"><div class="search-box"><i class="ti ti-search"></i><input id="gs_q" type="search" placeholder="منتج، زبون، رقم طلب، رقم هاتف…"></div><div id="gs_r" style="margin-top:12px"></div></div>`, { size: 'lg' });
  const inp = $('#gs_q', w); setTimeout(() => inp.focus(), 250);
  inp.oninput = () => {
    const q = inp.value.trim(); if (!q) { $('#gs_r', w).innerHTML = ''; return; }
    const ps = DB.products.filter(p => productMatch(p, q)).slice(0, 6);
    const cs = DB.customers.filter(c => c.name.includes(q) || (normPhone(q) && normPhone(c.phone).includes(normPhone(q)))).slice(0, 6);
    const os = DB.orders.filter(o => String(o.no).includes(q)).slice(0, 6);
    const sec = (t, arr) => arr.length ? `<div class="lbl" style="margin:10px 0 4px">${t}</div>${arr.join('')}` : '';
    $('#gs_r', w).innerHTML = (sec('المنتجات', ps.map(p => `<button class="mini-row" onclick="closeModal();productDetail('${p.id}')">${thumb(p.images[0], 'xs')}<span class="grow">${esc(p.name)}</span><span class="muted">${money(p.price)}</span></button>`))
      + sec('الزبائن', cs.map(c => `<button class="mini-row" onclick="closeModal();customerDetail('${c.id}')"><div class="avatar" style="width:36px;height:36px;font-size:13px">${esc(initials(c.name))}</div><span class="grow">${esc(c.name)}</span><span class="muted">${esc(c.phone || '')}</span></button>`))
      + sec('الطلبات', os.map(o => `<button class="mini-row" onclick="closeModal();orderDetail('${o.id}')"><b class="gold">#${o.no}</b><span class="grow">${esc(cust(o.customerId)?.name || '')}</span>${pill(o.status)}</button>`)))
      || '<p class="lbl" style="text-align:center">لا توجد نتائج</p>';
  };
}
