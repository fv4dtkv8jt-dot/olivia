'use strict';
/* =========================================================
   forms.js : نماذج الإدخال والتفاصيل
   ========================================================= */

/* ================= اختيار منتج ================= */
function pickProduct(onPick, { all = false, title = 'اختيار منتج', extraBtn = '' } = {}) {
  let q = '', cat = 'all';
  const w = openModal(`${mHead(title)}<div class="m-body"><div class="toolbar"><div class="search-box"><i class="ti ti-search"></i><input id="pp_q" type="search" placeholder="ابحث بالاسم أو الكود أو الحجر"></div>${extraBtn}</div>
    <div class="seg-scroll" id="pp_c"></div><div id="pp_g"></div></div>`, { size: 'lg' });
  const draw = () => {
    $('#pp_c', w).innerHTML = [['all', 'الكل'], ...DB.settings.categories.map(c => [c, c])].map(([k, n]) => `<button class="seg ${cat === k ? 'on' : ''}" data-cat="${esc(k)}">${esc(n)}</button>`).join('');
    const list = DB.products.filter(p => !p.archived && (all || stock(p.id) > 0) && (cat === 'all' || p.category === cat) && productMatch(p, q));
    $('#pp_g', w).innerHTML = list.length ? `<div class="p-grid compact">${list.map(p => `<button class="p-card" data-id="${p.id}"><div class="p-img">${p.images[0] ? `<img data-img="${p.images[0]}" alt="">` : '<i class="ti ti-diamond"></i>'}${stockBadge(p)}</div><div class="p-info"><div class="p-name">${esc(p.name)}</div><div class="p-price">${money(p.price)}</div></div></button>`).join('')}</div>`
      : emptyState('ti-diamond', 'لا توجد منتجات متوفرة', all ? 'أضف صنفاً جديداً' : 'المنتجات النافدة لا تظهر هنا');
  };
  draw();
  $('#pp_q', w).oninput = e => { q = e.target.value; draw(); };
  w.addEventListener('click', e => {
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; draw(); return; }
    const b = e.target.closest('.p-card[data-id]'); if (b) { closeModal(w); onPick(prod(b.dataset.id)); }
  });
  return w;
}

/* ================= الطلب: إنشاء وتعديل ================= */
function cityOptions(sel) {
  const cs = DB.settings.cities; const has = cs.some(c => c.n === sel);
  return `<option value="">اختر المدينة</option>${cs.map(c => `<option value="${esc(c.n)}" ${c.n === sel ? 'selected' : ''}>${esc(c.n)} — توصيل ${nfmt(c.fee)}</option>`).join('')}${sel && !has ? `<option selected>${esc(sel)}</option>` : ''}`;
}
function orderForm(id, preset = {}) {
  const editing = !!id; const orig = editing ? DB.orders.find(o => o.id === id) : null;
  if (editing && !orig) return;
  const o = editing ? JSON.parse(JSON.stringify(orig)) : {
    id: uid(), no: null, date: todayStr(), customerId: null, items: [], discount: 0, deliveryCharge: 0, deliveryCost: 0,
    courierId: DB.settings.couriers[0]?.id || '', city: '', address: '', source: DB.settings.sources[0] || '', payMethod: 'cod',
    status: 'new', payments: [], notes: '', log: [],
  };
  if (!editing && preset.customerId) { const pc = cust(preset.customerId); if (pc) { o.city = pc.city || ''; o.address = pc.address || ''; o.customerId = pc.id; const fee = DB.settings.cities.find(x => x.n === o.city)?.fee; if (fee != null) { o.deliveryCharge = fee; o.deliveryCost = o.courierId ? fee : 0; } } }
  const c0 = o.customerId ? cust(o.customerId) : null;
  let custId = c0?.id || null; let touchedPaid = false;
  const origQty = {}; if (orig && ACTIVE(orig.status)) orig.items.forEach(i => origQty[i.productId] = (origQty[i.productId] || 0) + +i.qty);
  const avail = pid => stock(pid) + (origQty[pid] || 0);
  const prevPaid = oPaid(o);

  const w = openModal(`${mHead(editing ? 'تعديل الطلب #' + o.no : 'طلب جديد')}<div class="m-body">
    <section class="fsec"><h4><i class="ti ti-user"></i> الزبون</h4>
      <div class="grid2"><label class="field"><span>الاسم</span><input id="of_name" autocomplete="off" value="${esc(c0?.name || '')}" placeholder="اسم الزبون"></label>
      <label class="field"><span>رقم الهاتف</span><input id="of_phone" inputmode="tel" autocomplete="off" value="${esc(c0?.phone || '')}" placeholder="09XXXXXXXX"></label></div>
      <div id="of_sugg" class="sugg"></div><div id="of_tag"></div>
      <div class="grid2"><label class="field"><span>المدينة</span><select id="of_city">${cityOptions(o.city)}</select></label>
      <label class="field"><span>العنوان</span><input id="of_addr" value="${esc(o.address)}" placeholder="المنطقة، أقرب نقطة دالة"></label></div>
    </section>
    <section class="fsec"><h4><i class="ti ti-diamond"></i> المنتجات</h4><div class="lines" id="of_items"></div>
      <button class="btn block dashed" id="of_add" type="button"><i class="ti ti-plus"></i> إضافة منتج</button></section>
    <section class="fsec"><h4><i class="ti ti-truck"></i> المصدر والتوصيل</h4>
      <label class="field"><span>مصدر الطلب</span>${chips('of_src', DB.settings.sources, o.source)}</label>
      <div class="grid3"><label class="field"><span>شركة التوصيل</span><select id="of_cour"><option value="">بدون — استلام من المحل</option>${DB.settings.couriers.map(c => `<option value="${c.id}" ${c.id === o.courierId ? 'selected' : ''}>${esc(c.n)}</option>`).join('')}</select></label>
      <label class="field"><span>التوصيل على الزبون</span><input id="of_dch" type="number" inputmode="decimal" min="0" value="${o.deliveryCharge || 0}"></label>
      <label class="field" id="of_dcow"><span>أجرة شركة التوصيل</span><input id="of_dco" type="number" inputmode="decimal" min="0" value="${o.deliveryCost || 0}"></label></div>
      <div class="hint" style="margin-top:-6px">إذا كان التوصيل مجانياً للزبون فاجعل "التوصيل على الزبون" صفراً، وستُحتسب أجرة الشركة عليك.</div>
    </section>
    <section class="fsec"><h4><i class="ti ti-cash"></i> الدفع</h4>
      <label class="field"><span>طريقة الدفع</span>${chips('of_pay', Object.entries(PAY).map(([k, v]) => ({ v: k, n: v.n })), o.payMethod)}</label>
      <div class="grid3"><label class="field"><span>التخفيض</span><input id="of_disc" type="number" inputmode="decimal" min="0" value="${o.discount || 0}"></label>
      <label class="field"><span id="of_plbl">المدفوع الآن</span><input id="of_paid" type="number" inputmode="decimal" min="0" placeholder="0"></label>
      <label class="field"><span>استُلم في</span><select id="of_acc"><option value="cash">النقدية</option><option value="bank">المصرف</option></select></label></div>
      ${prevPaid ? `<div class="hint">مدفوع سابقاً: ${money(prevPaid)}</div>` : ''}
    </section>
    <section class="fsec"><div class="grid2"><label class="field"><span>تاريخ الطلب</span><input id="of_date" type="date" value="${o.date}"></label>
      <label class="field"><span>ملاحظات</span><input id="of_notes" value="${esc(o.notes)}" placeholder="مقاس، تغليف هدية، وقت التوصيل…"></label></div></section>
    <div class="totals" id="of_tot"></div>
  </div><div class="m-foot"><button class="btn primary" id="of_save"><i class="ti ti-check"></i> حفظ الطلب</button><button class="btn ghost" data-close>إلغاء</button></div>`, { size: 'lg', sticky: true });

  const el = s => $(s, w);
  const drawTag = () => {
    const c = custId ? cust(custId) : null;
    el('#of_tag').innerHTML = c ? `<div class="cust-tag"><i class="ti ti-user-check"></i> زبون مسجل — ${custStats(c.id).count} طلب سابق<button type="button" id="of_untag" aria-label="إلغاء"><i class="ti ti-x"></i></button></div>` : '';
    const u = el('#of_untag'); if (u) u.onclick = () => { custId = null; drawTag(); };
  };
  const sugg = () => {
    const n = el('#of_name').value.trim(), p = normPhone(el('#of_phone').value);
    if (custId) { const c = cust(custId); if (c && (c.name !== n || (p && normPhone(c.phone) !== p))) { custId = null; drawTag(); } }
    if (custId || (n.length < 2 && p.length < 3)) { el('#of_sugg').innerHTML = ''; return; }
    const res = DB.customers.filter(c => (n.length >= 2 && c.name.includes(n)) || (p.length >= 3 && normPhone(c.phone).includes(p))).slice(0, 4);
    el('#of_sugg').innerHTML = res.map(c => `<button type="button" data-cid="${c.id}"><div class="avatar" style="width:32px;height:32px;font-size:12px">${esc(initials(c.name))}</div><span class="grow">${esc(c.name)}</span><span class="muted num">${esc(c.phone || '')}</span><span class="muted">${esc(c.city || '')}</span></button>`).join('');
  };
  el('#of_name').oninput = sugg; el('#of_phone').oninput = sugg;
  el('#of_sugg').onclick = e => {
    const b = e.target.closest('[data-cid]'); if (!b) return; const c = cust(b.dataset.cid); custId = c.id;
    el('#of_name').value = c.name; el('#of_phone').value = c.phone || '';
    if (c.city) { el('#of_city').innerHTML = cityOptions(c.city); applyCity(); }
    if (c.address && !el('#of_addr').value) el('#of_addr').value = c.address;
    el('#of_sugg').innerHTML = ''; drawTag();
  };
  const applyCity = () => {
    const c = DB.settings.cities.find(x => x.n === el('#of_city').value);
    if (c) { el('#of_dch').value = c.fee; el('#of_dco').value = el('#of_cour').value ? c.fee : 0; }
    drawTot();
  };
  el('#of_city').onchange = applyCity;
  el('#of_cour').onchange = () => { el('#of_dcow').style.opacity = el('#of_cour').value ? 1 : .4; if (!el('#of_cour').value) el('#of_dco').value = 0; else applyCity(); };
  el('#of_dcow').style.opacity = o.courierId ? 1 : .4;

  const drawItems = () => {
    el('#of_items').innerHTML = o.items.map((it, i) => `<div class="line">${thumb(productImg(it.productId) || it.img, 'sm')}
      <div class="grow"><div class="nm">${esc(it.name)}</div><div class="st">متوفر ${avail(it.productId)}</div></div>
      <div class="l-ctrl"><div class="stepper-q"><button type="button" data-dec="${i}" aria-label="إنقاص"><i class="ti ti-minus"></i></button><span class="num">${it.qty}</span><button type="button" data-inc="${i}" aria-label="زيادة"><i class="ti ti-plus"></i></button></div>
      <input type="number" inputmode="decimal" min="0" value="${it.price}" data-price="${i}" aria-label="السعر">
      <button type="button" class="icon-btn plain" data-rm="${i}" aria-label="حذف"><i class="ti ti-trash"></i></button></div></div>`).join('')
      || '<p class="lbl" style="margin:0 0 4px">لم تُضف أي منتج بعد</p>';
    drawTot();
  };
  el('#of_items').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.inc) { const it = o.items[+t.dataset.inc]; if (it.qty + 1 > avail(it.productId)) return toast(`المتوفر من "${it.name}" ${avail(it.productId)} فقط`, 'err'); it.qty++; drawItems(); }
    if (t.dataset.dec) { const it = o.items[+t.dataset.dec]; if (it.qty > 1) { it.qty--; drawItems(); } }
    if (t.dataset.rm) { o.items.splice(+t.dataset.rm, 1); drawItems(); }
  });
  el('#of_items').addEventListener('input', e => { const i = e.target.dataset.price; if (i != null) { o.items[+i].price = round2(parseFloat(e.target.value) || 0); drawTot(); } });
  el('#of_add').onclick = () => pickProduct(p => {
    const ex = o.items.find(i => i.productId === p.id);
    if (ex) { if (ex.qty + 1 > avail(p.id)) return toast(`المتوفر من "${p.name}" ${avail(p.id)} فقط`, 'err'); ex.qty++; }
    else o.items.push({ productId: p.id, name: p.name, qty: 1, price: p.price, cost: p.cost, img: p.images[0] || null });
    drawItems();
  });

  const totalNow = () => round2(sum(o.items, i => i.qty * i.price) - numVal(w, '#of_disc') + numVal(w, '#of_dch'));
  const drawTot = () => {
    const sub = sum(o.items, i => i.qty * i.price), disc = numVal(w, '#of_disc'), dch = numVal(w, '#of_dch'), dco = el('#of_cour').value ? numVal(w, '#of_dco') : 0;
    const tot = totalNow(); const pm = chipVal(w, 'of_pay');
    if (!touchedPaid) el('#of_paid').value = pm === 'cod' ? '' : Math.max(0, round2(tot - prevPaid)) || '';
    el('#of_plbl').textContent = pm === 'cod' ? 'عربون (اختياري)' : 'المدفوع الآن';
    if (pm === 'bank' && !touchedPaid) el('#of_acc').value = 'bank'; else if (pm === 'cash' && !touchedPaid) el('#of_acc').value = 'cash';
    const paid = prevPaid + numVal(w, '#of_paid'); const rem = round2(tot - paid);
    const cost = sum(o.items, i => i.qty * (+i.cost || 0)); const profit = sub - disc - cost + dch - dco;
    el('#of_tot').innerHTML = `<div class="t-row"><span>المنتجات</span>${money(sub)}</div>${disc ? `<div class="t-row"><span>التخفيض</span><span>− ${money(disc)}</span></div>` : ''}
      <div class="t-row"><span>التوصيل</span>${money(dch)}</div><div class="t-row big"><span>الإجمالي على الزبون</span>${money(tot)}</div>
      ${paid ? `<div class="t-row ok"><span>المدفوع</span>${money(paid)}</div>` : ''}
      <div class="t-row ${rem > 0 ? 'due' : 'ok'}"><span>${pm === 'cod' && rem > 0 ? 'تحصّله شركة التوصيل' : 'الباقي'}</span>${money(Math.max(0, rem))}</div>
      ${o.items.length ? `<div class="t-row"><span>ربحك المتوقع</span><span class="${profit >= 0 ? 'gold' : 'neg'}">${money(profit)}</span></div>` : ''}`;
  };
  ['#of_disc', '#of_dch', '#of_dco'].forEach(s => el(s).addEventListener('input', drawTot));
  el('#of_paid').addEventListener('input', () => { touchedPaid = true; drawTot(); });
  w.addEventListener('pick', e => { if (e.target.id === 'of_pay') { touchedPaid = false; drawTot(); } });
  drawTag(); drawItems();

  el('#of_save').onclick = () => {
    const name = el('#of_name').value.trim(), phone = el('#of_phone').value.trim();
    if (!name) return fieldErr(w, '#of_name', 'اكتب اسم الزبون');
    if (!o.items.length) return toast('أضف منتجاً واحداً على الأقل', 'err');
    for (const it of o.items) if (it.qty > avail(it.productId)) return toast(`المتوفر من "${it.name}" ${avail(it.productId)} فقط`, 'err');
    const paidNow = numVal(w, '#of_paid');
    const tot = totalNow();
    if (tot < 0) return toast('التخفيض أكبر من قيمة الطلب', 'err');
    if (round2(prevPaid + paidNow) > tot + 0.001) return toast('المدفوع أكبر من إجمالي الطلب', 'err');
    // الزبون
    let c = custId ? cust(custId) : null;
    if (!c && normPhone(phone)) c = DB.customers.find(x => normPhone(x.phone) === normPhone(phone));
    if (!c) { c = { id: uid(), name, phone, city: '', address: '', notes: '', createdAt: new Date().toISOString() }; DB.customers.push(c); }
    const city = el('#of_city').value, addr = el('#of_addr').value.trim();
    c.name = name; if (phone) c.phone = phone; if (city) c.city = city; if (addr) c.address = addr;
    Object.assign(o, {
      customerId: c.id, city, address: addr, source: chipVal(w, 'of_src'), courierId: el('#of_cour').value,
      deliveryCharge: numVal(w, '#of_dch'), discount: numVal(w, '#of_disc'), payMethod: chipVal(w, 'of_pay') || 'cod',
      date: el('#of_date').value || todayStr(), notes: el('#of_notes').value.trim(),
    });
    o.deliveryCost = o.courierId ? numVal(w, '#of_dco') : 0;
    if (paidNow > 0) o.payments.push({ id: uid(), date: todayStr(), acc: el('#of_acc').value, amount: paidNow });
    if (!editing) { o.no = ++DB.seq.order; o.createdAt = new Date().toISOString(); o.log = [{ s: 'new', at: o.createdAt }]; DB.orders.push(o); }
    else Object.assign(orig, o);
    save(); closeModal(w); refresh();
    toast(editing ? 'تم حفظ التعديل' : `تم تسجيل الطلب #${o.no}`);
    if (editing) orderDetail(o.id, true); else setTimeout(() => orderDetail(o.id), 260);
  };
  if (!editing) setTimeout(() => el('#of_name').focus(), 300);
}

/* ================= تفاصيل الطلب ================= */
function orderDetail(id, update = false) {
  const o = DB.orders.find(x => x.id === id); if (!o) return;
  const c = cust(o.customerId); const due = oDue(o); const act = ACTIVE(o.status);
  const html = `${mHead(`طلب <span class="gold">#${o.no}</span>`, pill(o.status))}<div class="m-body">
    <div class="ostep ${act ? '' : 'off'}">${FLOW.map((s, i) => `<button onclick="changeStatus('${o.id}','${s}')" class="${o.status === s ? 'on' : ''} ${act && FLOW.indexOf(o.status) > i ? 'done' : ''}"><span class="d"><i class="ti ${FLOW.indexOf(o.status) > i && act ? 'ti-check' : ST[s].i}"></i></span>${ST[s].n}</button>`).join('')}</div>
    ${!act ? `<div class="warn-box"><i class="ti ti-info-circle"></i><div>هذا الطلب ${ST[o.status].n}، ولا يدخل في المبيعات والمخزون.</div></div>` : ''}
    <div class="person"><div class="avatar">${esc(initials(c?.name))}</div><div><div style="font-weight:500">${esc(c?.name || 'زبون')}</div><div class="lbl num">${esc(c?.phone || 'بدون رقم')}</div></div>
      <div class="acts">${c?.phone ? `<a class="icon-btn" href="tel:${esc(c.phone)}" aria-label="اتصال"><i class="ti ti-phone"></i></a><button class="icon-btn" onclick="sendWhats('${o.id}')" aria-label="واتساب"><i class="ti ti-brand-whatsapp"></i></button>` : ''}<button class="icon-btn" onclick="closeModal();customerDetail('${o.customerId}')" aria-label="ملف الزبون"><i class="ti ti-user"></i></button></div></div>
    <div class="lines">${o.items.map(i => `<div class="line">${thumb(productImg(i.productId) || i.img, 'sm')}<div class="grow"><div class="nm">${esc(i.name)}</div><div class="st">${i.qty} × ${money(i.price)}</div></div><b>${money(i.qty * i.price)}</b></div>`).join('')}</div>
    <div class="totals"><div class="t-row"><span>المنتجات</span>${money(oSub(o))}</div>${+o.discount ? `<div class="t-row"><span>التخفيض</span><span>− ${money(o.discount)}</span></div>` : ''}<div class="t-row"><span>التوصيل</span>${money(o.deliveryCharge || 0)}</div>
      <div class="t-row big"><span>الإجمالي</span>${money(oTotal(o))}</div><div class="t-row ok"><span>المدفوع</span>${money(oPaid(o))}</div>
      ${act ? `<div class="t-row ${due > 0 ? 'due' : 'ok'}"><span>${due > 0 ? (o.payMethod === 'cod' && o.status !== 'delivered' ? 'تحصّله شركة التوصيل' : 'الباقي على الزبون') : 'خالص'}</span>${due > 0 ? money(due) : '<i class="ti ti-circle-check"></i>'}</div>` : ''}</div>
    ${o.payments.length ? `<div class="pay-list"><div class="lbl">الدفعات</div>${o.payments.map(p => `<div class="mini-row"><i class="ti ${p.amount < 0 ? 'ti-arrow-up-right neg' : 'ti-arrow-down-left pos'}"></i><span class="grow">${fmtDate(p.date)} · ${esc(accName(p.acc))}${p.auto ? ' <small>(تلقائي)</small>' : ''}</span><b class="num ${p.amount < 0 ? 'neg' : ''}">${nfmt(p.amount)}</b>${!p.auto ? `<button class="icon-btn plain" onclick="deletePayment('${o.id}','${p.id}')" aria-label="حذف الدفعة"><i class="ti ti-trash"></i></button>` : ''}</div>`).join('')}</div>` : ''}
    <div class="kv"><div><span>التاريخ</span>${fmtDate(o.date)}</div><div><span>المصدر</span>${esc(o.source || '—')}</div><div><span>طريقة الدفع</span>${PAY[o.payMethod]?.n || '—'}</div><div><span>التوصيل</span>${o.courierId ? esc(accName(o.courierId)) : 'استلام من المحل'}</div>
      ${o.city || o.address ? `<div style="grid-column:1/-1"><span>العنوان</span>${esc([o.city, o.address].filter(Boolean).join(' — '))}</div>` : ''}${o.notes ? `<div style="grid-column:1/-1"><span>ملاحظات</span>${esc(o.notes)}</div>` : ''}</div>
    <div class="sub-actions">${act ? `<button class="btn sm ghost" onclick="cancelOrReturn('${o.id}','cancelled')"><i class="ti ti-x"></i> إلغاء الطلب</button><button class="btn sm ghost" onclick="cancelOrReturn('${o.id}','returned')"><i class="ti ti-arrow-back-up"></i> إرجاع</button>` : `<button class="btn sm ghost" onclick="reopenOrder('${o.id}')"><i class="ti ti-refresh"></i> إرجاعه لطلب جديد</button>`}<button class="btn sm ghost" onclick="deleteOrder('${o.id}')"><i class="ti ti-trash"></i> حذف</button></div>
  </div><div class="m-foot"><button class="btn" onclick="printInvoice('${o.id}')"><i class="ti ti-printer"></i> الفاتورة</button><button class="btn" onclick="sendWhats('${o.id}')"><i class="ti ti-brand-whatsapp"></i> واتساب</button>${due > 0 ? `<button class="btn" onclick="addPayment('${o.id}')"><i class="ti ti-cash"></i> تحصيل</button>` : ''}<button class="btn" onclick="closeModal();orderForm('${o.id}')"><i class="ti ti-edit"></i> تعديل</button></div>`;
  if (update || $(`.modal-wrap[data-key="od"]`)) { if (setModal('od', html)) return; }
  openModal(html, { size: 'lg', key: 'od' });
}
function stockOkForReopen(o) {
  for (const it of o.items) if (it.qty > stock(it.productId)) { toast(`لا يوجد مخزون كافٍ من "${it.name}" (المتوفر ${stock(it.productId)})`, 'err'); return false; }
  return true;
}
function changeStatus(id, s) {
  const o = DB.orders.find(x => x.id === id); if (!o || o.status === s) return;
  if (!ACTIVE(o.status)) return toast('هذا الطلب ملغي أو مرتجع — أعده إلى طلب جديد أولاً', 'err');
  const r = setStatus(o, s); save(); refresh(); orderDetail(id, true);
  toast(r === 'cod' ? `${ST[s].n} — سُجّل المبلغ لدى ${accName(o.courierId || 'cash')}` : ST[s].n);
}
function cancelOrReturn(id, type) {
  const o = DB.orders.find(x => x.id === id); const paid = oPaid(o);
  const w = openModal(`${mHead(type === 'returned' ? 'إرجاع الطلب #' + o.no : 'إلغاء الطلب #' + o.no)}<div class="m-body">
    <p class="ask-msg" style="margin-bottom:12px">${type === 'returned' ? 'ستعود القطع إلى المخزون، ولن يُحتسب الطلب في المبيعات.' : 'ستعود القطع إلى المخزون، ولن يُحتسب الطلب في المبيعات.'}</p>
    ${paid > 0 ? `<div class="grid2"><label class="field"><span>المبلغ المُعاد للزبون</span><input id="cr_amt" type="number" inputmode="decimal" min="0" value="${paid}"></label><label class="field"><span>من</span><select id="cr_acc">${accOptions(o.payments.find(p => p.amount > 0)?.acc || 'cash')}</select></label></div><div class="hint">دفع الزبون ${money(paid)}. إذا لم تُعد له شيئاً فاتركه صفراً.</div>` : ''}
    ${type === 'returned' && courierCostApplies({ ...o, status: 'returned' }) && +o.deliveryCost ? `<div class="hint">أجرة التوصيل (${money(o.deliveryCost)}) تُحتسب خسارة.</div>` : ''}
  </div><div class="m-foot"><button class="btn danger" id="cr_ok">${type === 'returned' ? 'تأكيد الإرجاع' : 'تأكيد الإلغاء'}</button><button class="btn ghost" data-close>رجوع</button></div>`, { size: 'sm', sticky: true });
  $('#cr_ok', w).onclick = () => {
    const amt = paid > 0 ? numVal(w, '#cr_amt') : 0;
    if (amt > paid) return toast('المبلغ أكبر مما دفعه الزبون', 'err');
    if (type === 'cancelled') o.payments = o.payments.filter(p => !p.auto);
    setStatus(o, type);
    if (amt > 0) o.payments.push({ id: uid(), date: todayStr(), acc: $('#cr_acc', w).value, amount: -amt });
    save(); closeModal(w); refresh(); orderDetail(id, true); toast(type === 'returned' ? 'تم الإرجاع' : 'تم الإلغاء');
  };
}
function reopenOrder(id) {
  const o = DB.orders.find(x => x.id === id); _cache = null;
  if (!stockOkForReopen(o)) return;
  setStatus(o, 'new'); save(); refresh(); orderDetail(id, true); toast('أُعيد إلى طلب جديد');
}
function addPayment(id) {
  const o = DB.orders.find(x => x.id === id); const due = oDue(o);
  const w = openModal(`${mHead('تحصيل دفعة — طلب #' + o.no)}<div class="m-body"><div class="grid2">
    <label class="field"><span>المبلغ</span><input id="ap_amt" type="number" inputmode="decimal" min="0" value="${due}"></label>
    <label class="field"><span>استُلم في</span><select id="ap_acc">${accOptions(o.payMethod === 'bank' ? 'bank' : 'cash')}</select></label></div>
    <label class="field"><span>التاريخ</span><input id="ap_date" type="date" value="${todayStr()}"></label></div>
    <div class="m-foot"><button class="btn primary" id="ap_ok"><i class="ti ti-check"></i> تسجيل</button><button class="btn ghost" data-close>رجوع</button></div>`, { size: 'sm' });
  $('#ap_ok', w).onclick = () => {
    const a = numVal(w, '#ap_amt'); if (a <= 0) return fieldErr(w, '#ap_amt', 'اكتب المبلغ');
    if (a > due + 0.001) return toast('المبلغ أكبر من المتبقي', 'err');
    o.payments.push({ id: uid(), date: $('#ap_date', w).value || todayStr(), acc: $('#ap_acc', w).value, amount: a });
    save(); closeModal(w); refresh(); orderDetail(id, true); toast('تم تسجيل الدفعة');
  };
}
async function deletePayment(oid, pid) {
  if (!await ask('هل تريد حذف هذه الدفعة؟', { danger: true, ok: 'حذف' })) return;
  const o = DB.orders.find(x => x.id === oid); o.payments = o.payments.filter(p => p.id !== pid);
  save(); refresh(); orderDetail(oid, true);
}
async function deleteOrder(id) {
  const o = DB.orders.find(x => x.id === id);
  if (!await ask(`هل تريد حذف الطلب <b>#${o.no}</b> نهائياً؟<br><span class="muted">إذا أرجع الزبون الطلب أو ألغاه، فالأفضل استخدام "إرجاع" أو "إلغاء" ليبقى في السجل.</span>`, { danger: true, ok: 'حذف نهائي', title: 'حذف طلب' })) return;
  DB.orders = DB.orders.filter(x => x.id !== id); save(); closeModal($('.modal-wrap[data-key="od"]')); refresh(); toast('تم الحذف');
}

/* ---------- واتساب والفاتورة ---------- */
function sendWhats(id) {
  const o = DB.orders.find(x => x.id === id); const c = cust(o.customerId);
  if (!c?.phone) return toast('لا يوجد رقم هاتف لهذا الزبون', 'err');
  const intro = { new: 'تم استلام طلبك ✨', preparing: 'طلبك قيد التجهيز الآن 💎', shipped: 'طلبك في الطريق إليك 🚚', delivered: 'تم تسليم طلبك، نتمنى أن ينال إعجابك 🤍', cancelled: 'تم إلغاء طلبك', returned: 'تم استلام المرتجع' }[o.status];
  const s = DB.settings; const due = oDue(o);
  const lines = [`مرحباً ${c.name} 🌿`, `${intro}`, '', `🧾 رقم الطلب: #${o.no}`,
    ...o.items.map(i => `• ${i.name} × ${i.qty} = ${moneyT(i.qty * i.price)}`),
    +o.discount ? `التخفيض: ${moneyT(o.discount)}` : '', +o.deliveryCharge ? `التوصيل: ${moneyT(o.deliveryCharge)}` : '',
    `الإجمالي: ${moneyT(oTotal(o))}`, oPaid(o) > 0 ? `المدفوع: ${moneyT(oPaid(o))}` : '', due > 0 && ACTIVE(o.status) ? `الباقي: ${moneyT(due)}` : '',
    '', `شكراً لاختيارك ${s.storeName} | ${s.storeNameEn}`].filter((l, i, a) => l !== '' || (a[i - 1] !== '' && i > 0));
  window.open(`https://wa.me/${waPhone(c.phone)}?text=${encodeURIComponent(lines.join('\n'))}`, '_blank');
}
async function printInvoice(id) {
  const o = DB.orders.find(x => x.id === id); const c = cust(o.customerId); const s = DB.settings;
  const logo = s.logo ? await getImg(s.logo) : 'icons/logo.png';
  const imgs = await Promise.all(o.items.map(i => getImg(productImg(i.productId) || i.img)));
  $('#print').innerHTML = `<div class="inv"><div class="inv-head"><div class="inv-brand"><img src="${logo}" alt=""><div><div class="inv-en">${esc(s.storeNameEn)}</div><div>${esc(s.storeName)}</div><div class="inv-tag">${esc(s.tagline)}</div></div></div>
    <div class="inv-meta"><div class="inv-title">فاتورة</div><div>رقم: <b>#${o.no}</b></div><div>التاريخ: ${fmtDate(o.date)}</div></div></div>
    <div class="inv-cust"><div><b>الزبون:</b> ${esc(c?.name || '')}</div><div><b>الهاتف:</b> <span class="num">${esc(c?.phone || '—')}</span></div><div><b>العنوان:</b> ${esc([o.city, o.address].filter(Boolean).join(' — ') || '—')}</div><div><b>طريقة الدفع:</b> ${PAY[o.payMethod]?.n || ''}</div></div>
    <table class="inv-t"><thead><tr><th>#</th><th>المنتج</th><th>الكمية</th><th>السعر</th><th>المجموع</th></tr></thead><tbody>
    ${o.items.map((i, k) => `<tr><td>${k + 1}</td><td>${imgs[k] ? `<img src="${imgs[k]}" alt="">` : ''}${esc(i.name)}</td><td>${i.qty}</td><td>${moneyT(i.price)}</td><td>${moneyT(i.qty * i.price)}</td></tr>`).join('')}</tbody></table>
    <div class="inv-tot"><div><span>المجموع</span><span>${moneyT(oSub(o))}</span></div>${+o.discount ? `<div><span>التخفيض</span><span>− ${moneyT(o.discount)}</span></div>` : ''}<div><span>التوصيل</span><span>${moneyT(o.deliveryCharge || 0)}</span></div>
    <div class="g"><span>الإجمالي</span><span>${moneyT(oTotal(o))}</span></div>${oPaid(o) ? `<div><span>المدفوع</span><span>${moneyT(oPaid(o))}</span></div><div><span>الباقي</span><span>${moneyT(oDue(o))}</span></div>` : ''}</div>
    <div class="inv-foot">${esc(s.invoiceNote)}<br>${esc(s.phone)} · ${esc(s.city)}</div></div>`;
  await Promise.all($$('#print img').map(i => i.decode ? i.decode().catch(() => { }) : null));
  window.print();
}

/* ================= قص الصورة ================= */
function cropImage(dataUrl) {
  return new Promise(res => {
    const img = new Image();
    img.onload = () => {
      const V = 300; const minS = Math.max(V / img.width, V / img.height);
      let s = minS, x = (V - img.width * s) / 2, y = (V - img.height * s) / 2;
      const w = openModal(`${mHead('قص الصورة')}<div class="m-body"><div class="crop-box"><canvas width="720" height="720"></canvas></div>
        <div style="display:flex;align-items:center;gap:10px" dir="ltr"><i class="ti ti-zoom-out muted"></i><input type="range" min="1" max="3" step="0.01" value="1"><i class="ti ti-zoom-in muted"></i></div>
        <p class="hint" style="text-align:center">حرّك الصورة بإصبعك، وكبّرها باستخدام الشريط</p></div>
        <div class="m-foot"><button class="btn primary" data-r="1"><i class="ti ti-check"></i> تم</button><button class="btn ghost" data-r="0">رجوع</button></div>`, { size: 'sm', sticky: true, onClose: () => res(null) });
      const cv = $('canvas', w), ctx = cv.getContext('2d'), k = 720 / V;
      const clamp = () => { x = Math.min(0, Math.max(V - img.width * s, x)); y = Math.min(0, Math.max(V - img.height * s, y)); };
      const draw = () => { clamp(); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 720, 720); ctx.drawImage(img, x * k, y * k, img.width * s * k, img.height * s * k); };
      draw();
      let drag = null;
      cv.addEventListener('pointerdown', e => { drag = { px: e.clientX, py: e.clientY, x, y }; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (!drag) return; const f = V / cv.getBoundingClientRect().width; x = drag.x + (e.clientX - drag.px) * f; y = drag.y + (e.clientY - drag.py) * f; draw(); });
      cv.addEventListener('pointerup', () => drag = null); cv.addEventListener('pointercancel', () => drag = null);
      $('input[type=range]', w).oninput = e => { const ns = minS * +e.target.value; const c = V / 2; x = c - (c - x) * ns / s; y = c - (c - y) * ns / s; s = ns; draw(); };
      $$('[data-r]', w).forEach(b => b.onclick = () => {
        w._onClose = null; closeModal(w);
        if (b.dataset.r !== '1') return res(null);
        const out = document.createElement('canvas'); out.width = out.height = 1000; const kk = 1000 / V;
        out.getContext('2d').drawImage(img, x * kk, y * kk, img.width * s * kk, img.height * s * kk);
        res(out.toDataURL('image/jpeg', 0.84));
      });
    };
    img.onerror = () => res(null);
    img.src = dataUrl;
  });
}

/* ================= الصنف: إضافة وتعديل ================= */
function productForm(id, { dup = null, purchaseMode = false, onSaved = null } = {}) {
  const editing = !!id; const orig = editing ? prod(id) : null; const base = orig || dup || {};
  const st = DB.settings; const curStock = editing ? stock(id) : 0;
  const f = {
    name: base.name || '', category: base.category || st.categories[0] || '', stone: base.stone || '', color: base.color || '', metal: base.metal || '',
    cost: base.cost ?? '', price: base.price ?? '', unique: !!base.unique, weight: base.weight || '', size: base.size || '', notes: base.notes || '',
  };
  let images = editing ? [...orig.images] : []; const added = []; let saved = false;
  const w = openModal(`${mHead(editing ? 'تعديل الصنف' : dup ? 'نسخة من صنف' : 'صنف جديد')}<div class="m-body">
    <section class="fsec"><h4><i class="ti ti-photo"></i> الصور <span class="lbl" style="font-weight:400">— حتى 4 صور، والأولى هي الرئيسية</span></h4>
      <div class="photos" id="pf_ph"></div>
      <div class="photo-btns"><button type="button" class="btn" id="pf_cam"><i class="ti ti-camera"></i> التقط صورة</button><button type="button" class="btn" id="pf_gal"><i class="ti ti-photo-plus"></i> من الصور</button></div>
      <input type="file" accept="image/*" capture="environment" id="pf_camI" hidden><input type="file" accept="image/*" multiple id="pf_galI" hidden></section>
    <section class="fsec"><label class="field"><span>اسم الصنف</span><input id="pf_name" value="${esc(f.name)}" placeholder="مثلاً: طقم زهرة العقيق الأخضر"></label>
      <label class="field"><span>الصنف</span>${chips('pf_cat', st.categories, f.category, { add: 'categories' })}</label>
      <label class="field"><span>نوع الحجر</span>${chips('pf_stone', st.stones, f.stone, { add: 'stones' })}</label>
      <label class="field"><span>اللون</span>${chips('pf_color', st.colors.map(c => ({ v: c.n, n: c.n, c: c.c })), f.color, { colors: true })}</label>
      <label class="field"><span>المعدن</span>${chips('pf_metal', st.metals, f.metal, { add: 'metals' })}</label></section>
    <section class="fsec"><h4><i class="ti ti-coin"></i> السعر والكمية</h4>
      <div class="grid3 keep"><label class="field"><span>${editing ? 'التكلفة (متوسط)' : 'سعر التكلفة'}</span><input id="pf_cost" type="number" inputmode="decimal" min="0" value="${f.cost}" placeholder="0"></label>
      <label class="field"><span>سعر البيع</span><input id="pf_price" type="number" inputmode="decimal" min="0" value="${f.price}" placeholder="0"></label>
      <label class="field"><span>${purchaseMode ? 'الكمية المشتراة' : 'الكمية في المخزون'}</span><input id="pf_qty" type="number" inputmode="numeric" min="0" value="${editing ? curStock : purchaseMode ? 1 : (f.unique ? 1 : 1)}"></label></div>
      <div class="profit-line" id="pf_profit"></div>
      <label class="switch"><input type="checkbox" id="pf_uni" ${f.unique ? 'checked' : ''}><span class="sw"></span><div><b>قطعة فريدة</b><small>مثل شرائح العقيق والدروزي: قطعة واحدة بصورتها، وعند بيعها تظهر "مباعة"</small></div></label></section>
    <section class="fsec"><div class="grid2 keep"><label class="field"><span>الوزن (اختياري)</span><input id="pf_w" value="${esc(f.weight)}" placeholder="مثلاً 12 قيراط"></label><label class="field"><span>المقاس (اختياري)</span><input id="pf_s" value="${esc(f.size)}" placeholder="مثلاً 45 سم"></label></div>
      <label class="field"><span>ملاحظات</span><input id="pf_n" value="${esc(f.notes)}" placeholder="أي تفاصيل تريد تذكّرها"></label>
      ${editing ? `<div class="hint">الكود: <span class="num">${esc(orig.sku)}</span></div>` : ''}</section>
  </div><div class="m-foot"><button class="btn primary" id="pf_save"><i class="ti ti-check"></i> حفظ</button><button class="btn ghost" data-close>إلغاء</button></div>`,
    { size: 'lg', sticky: true, onClose: () => { if (!saved) added.forEach(delImg); } });
  const el = s => $(s, w);
  const drawPh = () => {
    el('#pf_ph').innerHTML = [0, 1, 2, 3].map(i => images[i] ? `<div class="ph ${i === 0 ? 'main' : ''}"><img data-img="${images[i]}" alt="">${i === 0 ? '<span class="tag">الرئيسية</span>' : ''}
      <div class="acts">${i ? `<button type="button" data-main="${i}" aria-label="اجعلها الرئيسية"><i class="ti ti-star"></i></button>` : ''}<button type="button" data-crop="${i}" aria-label="قص"><i class="ti ti-crop"></i></button><button type="button" data-del="${i}" aria-label="حذف"><i class="ti ti-trash"></i></button></div></div>`
      : `<button type="button" class="ph" data-addph><i class="ti ti-camera-plus" style="font-size:24px"></i></button>`).join('');
  };
  const addFiles = async files => {
    for (const file of [...files].slice(0, 4 - images.length)) {
      try { let d = await fileToDataURL(file, 1200); const sq = await cropImage(d); if (!sq) continue; const iid = await putImg(sq); images.push(iid); added.push(iid); drawPh(); }
      catch (e) { toast(e.message, 'err'); }
    }
    if (files.length > 4 - images.length && images.length >= 4) toast('الحد الأقصى 4 صور للصنف');
  };
  el('#pf_cam').onclick = () => images.length >= 4 ? toast('الحد الأقصى 4 صور', 'err') : el('#pf_camI').click();
  el('#pf_gal').onclick = () => images.length >= 4 ? toast('الحد الأقصى 4 صور', 'err') : el('#pf_galI').click();
  el('#pf_camI').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  el('#pf_galI').onchange = e => { addFiles(e.target.files); e.target.value = ''; };
  el('#pf_ph').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    if ('addph' in b.dataset) return el('#pf_galI').click();
    if (b.dataset.main) { const i = +b.dataset.main; images.unshift(images.splice(i, 1)[0]); drawPh(); }
    if (b.dataset.del) { images.splice(+b.dataset.del, 1); drawPh(); }
    if (b.dataset.crop) { const i = +b.dataset.crop; const d = await cropImage(await getImg(images[i])); if (d) { const iid = await putImg(d); added.push(iid); images[i] = iid; drawPh(); } }
  };
  const drawProfit = () => {
    const c = numVal(w, '#pf_cost'), p = numVal(w, '#pf_price');
    el('#pf_profit').innerHTML = p ? `الربح في القطعة: <b class="${p - c >= 0 ? 'gold' : 'neg'}">${money(p - c)}</b>${c ? ` <span class="muted">(${Math.round((p - c) / p * 100)}% من سعر البيع)</span>` : ''}` : '';
  };
  el('#pf_cost').oninput = drawProfit; el('#pf_price').oninput = drawProfit;
  const uniSync = () => { const u = el('#pf_uni').checked; const q = el('#pf_qty'); if (u) { q.value = editing ? Math.min(1, Math.max(0, curStock)) : 1; q.disabled = true; } else q.disabled = false; };
  el('#pf_uni').onchange = uniSync; uniSync(); drawPh(); drawProfit();
  if (dup && dup.images?.length) (async () => { for (const i of dup.images) { const d = await getImg(i); if (d) { const n = await putImg(d); images.push(n); added.push(n); } } drawPh(); })();

  el('#pf_save').onclick = async () => {
    const name = el('#pf_name').value.trim(); if (!name) return fieldErr(w, '#pf_name', 'اكتب اسم الصنف');
    const price = numVal(w, '#pf_price'); if (!price) return fieldErr(w, '#pf_price', 'اكتب سعر البيع');
    const cost = numVal(w, '#pf_cost'); const unique = el('#pf_uni').checked;
    const qty = Math.max(0, Math.round(numVal(w, '#pf_qty')));
    if (purchaseMode && !qty) return fieldErr(w, '#pf_qty', 'اكتب الكمية المشتراة');
    const data = { name, category: chipVal(w, 'pf_cat'), stone: chipVal(w, 'pf_stone'), color: chipVal(w, 'pf_color'), metal: chipVal(w, 'pf_metal'), price, cost, unique, weight: el('#pf_w').value.trim(), size: el('#pf_s').value.trim(), notes: el('#pf_n').value.trim(), images };
    let p;
    if (editing) {
      const removed = orig.images.filter(i => !images.includes(i));
      Object.assign(orig, data); p = orig;
      const target = unique ? Math.min(1, Math.max(0, curStock)) : qty;
      orig.openingQty = (+orig.openingQty || 0) + (target - curStock);
      const usedElsewhere = new Set(DB.orders.flatMap(o => o.items.map(i => i.img)));
      removed.filter(i => !usedElsewhere.has(i)).forEach(delImg);
    } else {
      p = { id: uid(), sku: 'OL-' + String(++DB.seq.product).padStart(4, '0'), createdAt: new Date().toISOString(), archived: false, ...data, openingQty: purchaseMode ? 0 : (unique ? 1 : qty) };
      DB.products.push(p);
    }
    saved = true; await save(); closeModal(w); refresh();
    toast(editing ? 'تم حفظ الصنف' : `تمت إضافة "${name}"`);
    if (onSaved) onSaved(p, unique ? 1 : qty, cost);
    else if (editing) productDetail(p.id, true);
  };
  if (!editing && !dup) setTimeout(() => el('#pf_name').focus(), 300);
}

/* ================= تفاصيل الصنف ================= */
function productDetail(id, update = false) {
  const p = prod(id); if (!p) return; const s = stock(id); const sold = cache().sold[id] || 0;
  const rev = sum(DB.orders.filter(o => ACTIVE(o.status)), o => sum(o.items.filter(i => i.productId === id), i => i.qty * i.price));
  const margin = p.price ? Math.round((p.price - p.cost) / p.price * 100) : 0;
  const html = `${mHead(esc(p.name), stockBadge(p))}<div class="m-body">
    <div class="gallery-main" id="gm">${p.images[0] ? `<img data-img="${p.images[0]}" alt="">` : '<i class="ti ti-diamond"></i>'}</div>
    ${p.images.length > 1 ? `<div class="g-thumbs">${p.images.map((im, i) => `<button class="${i ? '' : 'on'}" data-g="${im}"><img data-img="${im}" alt=""></button>`).join('')}</div>` : ''}
    <div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="metric"><div class="lbl">سعر البيع</div><div class="v gold" style="font-size:21px">${money(p.price)}</div></div>
      <div class="metric"><div class="lbl">التكلفة</div><div class="v" style="font-size:21px">${money(p.cost)}</div><div class="d">ربح ${margin}%</div></div>
      <div class="metric"><div class="lbl">في المخزون</div><div class="v num ${s <= 0 ? 'neg' : ''}" style="font-size:21px">${s}</div><div class="d">المُباع ${sold}</div></div></div>
    <div class="kv"><div><span>الصنف</span>${esc(p.category || '—')}</div><div><span>الحجر</span>${esc(p.stone || '—')}</div><div><span>اللون</span>${colorDot(p.color)} ${esc(p.color || '—')}</div><div><span>المعدن</span>${esc(p.metal || '—')}</div>
      ${p.weight ? `<div><span>الوزن</span>${esc(p.weight)}</div>` : ''}${p.size ? `<div><span>المقاس</span>${esc(p.size)}</div>` : ''}<div><span>الكود</span><span class="num">${esc(p.sku)}</span></div><div><span>إجمالي مبيعاته</span>${money(rev)}</div>
      ${p.notes ? `<div style="grid-column:1/-1"><span>ملاحظات</span>${esc(p.notes)}</div>` : ''}</div>
    <div class="sub-actions"><button class="btn sm ghost" onclick="adjustForm('${p.id}')"><i class="ti ti-alert-triangle"></i> تالف / مفقود</button><button class="btn sm ghost" onclick="deleteProduct('${p.id}')"><i class="ti ${p.archived ? 'ti-archive-off' : 'ti-trash'}"></i> ${p.archived ? 'إرجاع من الأرشيف' : 'حذف'}</button></div>
  </div><div class="m-foot"><button class="btn" onclick="closeModal();productForm('${p.id}')"><i class="ti ti-edit"></i> تعديل</button><button class="btn" onclick="closeModal();productForm(null,{dup:prod('${p.id}')})"><i class="ti ti-copy"></i> نسخ</button><button class="btn" onclick="shareProduct('${p.id}')"><i class="ti ti-share"></i> مشاركة</button></div>`;
  let w = (update || $('.modal-wrap[data-key="pd"]')) ? setModal('pd', html) : null;
  if (!w) w = openModal(html, { size: 'lg', key: 'pd' });
  w.onclick = e => { const g = e.target.closest('[data-g]'); if (!g) return; $$('[data-g]', w).forEach(x => x.classList.toggle('on', x === g)); $('#gm', w).innerHTML = `<img data-img="${g.dataset.g}" alt="">`; };
}
async function shareProduct(id) {
  const p = prod(id); const text = `${p.name}\n${[p.stone, p.category].filter(Boolean).join(' · ')}\nالسعر: ${moneyT(p.price)}\n${DB.settings.storeName} | ${DB.settings.storeNameEn} — ${DB.settings.phone}`;
  try {
    const files = [];
    for (const [i, im] of p.images.entries()) { const d = await getImg(im); if (d) { const b = await (await fetch(d)).blob(); files.push(new File([b], `olivia-${p.sku}-${i + 1}.jpg`, { type: 'image/jpeg' })); } }
    if (navigator.canShare && files.length && navigator.canShare({ files })) { await navigator.share({ files, text }); return; }
    if (navigator.share) { await navigator.share({ text }); return; }
    await navigator.clipboard.writeText(text); toast('تم نسخ وصف المنتج');
  } catch (e) { if (e.name !== 'AbortError') toast('تعذّرت المشاركة', 'err'); }
}
function adjustForm(id) {
  const p = prod(id); const s = stock(id);
  if (s <= 0) return toast('لا يوجد مخزون من هذا الصنف', 'err');
  const w = openModal(`${mHead('تسجيل تالف أو مفقود')}<div class="m-body"><p class="lbl" style="margin-top:0">${esc(p.name)} — في المخزون ${s}</p>
    <label class="field"><span>السبب</span>${chips('ad_r', DB.settings.adjustReasons, DB.settings.adjustReasons[0])}</label>
    <div class="grid2 keep"><label class="field"><span>الكمية</span><input id="ad_q" type="number" inputmode="numeric" min="1" max="${s}" value="1"></label><label class="field"><span>التاريخ</span><input id="ad_d" type="date" value="${todayStr()}"></label></div>
    <label class="field"><span>ملاحظة</span><input id="ad_n" placeholder="اختياري"></label>
    <div class="hint">تكلفتها (${money(p.cost)} للقطعة) تُحتسب خسارة في التقارير.</div></div>
    <div class="m-foot"><button class="btn primary" id="ad_ok"><i class="ti ti-check"></i> تسجيل</button><button class="btn ghost" data-close>رجوع</button></div>`, { size: 'sm' });
  $('#ad_ok', w).onclick = () => {
    const q = Math.round(numVal(w, '#ad_q')); if (q < 1 || q > s) return fieldErr(w, '#ad_q', `يجب أن تكون الكمية بين 1 و ${s}`);
    DB.adjustments.push({ id: uid(), date: $('#ad_d', w).value || todayStr(), productId: id, qty: q, cost: p.cost, reason: chipVal(w, 'ad_r'), note: $('#ad_n', w).value.trim() });
    save(); closeModal(w); refresh(); productDetail(id, true); toast('تم التسجيل');
  };
}
async function deleteProduct(id) {
  const p = prod(id);
  if (p.archived) { p.archived = false; save(); refresh(); productDetail(id, true); return toast('أُعيد إلى المنتجات'); }
  const used = DB.orders.some(o => o.items.some(i => i.productId === id)) || DB.purchases.some(x => x.items.some(i => i.productId === id)) || DB.adjustments.some(a => a.productId === id);
  if (used) {
    if (!await ask(`هذا الصنف مرتبط بطلبات أو مشتريات، لذا لا يمكن حذفه حفاظاً على صحة الحسابات.<br>هل تريد أرشفته؟ سيختفي من المنتجات، ويمكنك إعادته من تصفية "المؤرشف".`, { ok: 'أرشفة', title: 'أرشفة صنف' })) return;
    p.archived = true; save(); closeModal(); refresh(); return toast('تمت الأرشفة');
  }
  if (!await ask(`هل تريد حذف "<b>${esc(p.name)}</b>" نهائياً مع صوره؟`, { danger: true, ok: 'حذف', title: 'حذف صنف' })) return;
  DB.products = DB.products.filter(x => x.id !== id); p.images.forEach(delImg);
  save(); closeModal(); refresh(); toast('تم الحذف');
}

/* ================= الزبائن ================= */
function customerForm(id) {
  const c = id ? cust(id) : { name: '', phone: '', city: '', address: '', notes: '' };
  const w = openModal(`${mHead(id ? 'تعديل الزبون' : 'زبون جديد')}<div class="m-body"><div class="grid2">
    <label class="field"><span>الاسم</span><input id="cf_n" value="${esc(c.name)}"></label><label class="field"><span>رقم الهاتف</span><input id="cf_p" inputmode="tel" value="${esc(c.phone)}" placeholder="09XXXXXXXX"></label>
    <label class="field"><span>المدينة</span><select id="cf_c">${cityOptions(c.city)}</select></label><label class="field"><span>العنوان</span><input id="cf_a" value="${esc(c.address)}"></label></div>
    <label class="field"><span>ملاحظات</span><input id="cf_x" value="${esc(c.notes)}" placeholder="مثلاً: تفضّل الأحجار الخضراء، مقاس الخاتم 7"></label></div>
    <div class="m-foot"><button class="btn primary" id="cf_ok"><i class="ti ti-check"></i> حفظ</button><button class="btn ghost" data-close>إلغاء</button></div>`);
  $('#cf_ok', w).onclick = () => {
    const name = $('#cf_n', w).value.trim(); if (!name) return fieldErr(w, '#cf_n', 'اكتب الاسم');
    const phone = $('#cf_p', w).value.trim();
    if (normPhone(phone) && DB.customers.some(x => x.id !== id && normPhone(x.phone) === normPhone(phone))) return fieldErr(w, '#cf_p', 'هذا الرقم مسجل لزبون آخر');
    const data = { name, phone, city: $('#cf_c', w).value, address: $('#cf_a', w).value.trim(), notes: $('#cf_x', w).value.trim() };
    if (id) Object.assign(c, data); else DB.customers.push({ id: uid(), createdAt: new Date().toISOString(), ...data });
    save(); closeModal(w); refresh(); toast('تم الحفظ'); if (id) customerDetail(id, true);
  };
}
function customerDetail(id, update = false) {
  const c = cust(id); if (!c) return; const s = custStats(id);
  const os = [...s.orders].sort((a, b) => b.date.localeCompare(a.date));
  const html = `${mHead(esc(c.name))}<div class="m-body">
    <div class="person"><div class="avatar" style="width:54px;height:54px;font-size:19px">${esc(initials(c.name))}</div><div><div class="num" style="font-weight:500">${esc(c.phone || 'بدون رقم')}</div><div class="lbl">${esc([c.city, c.address].filter(Boolean).join(' — ') || '')}</div></div>
      <div class="acts">${c.phone ? `<a class="icon-btn" href="tel:${esc(c.phone)}" aria-label="اتصال"><i class="ti ti-phone"></i></a><a class="icon-btn" href="https://wa.me/${waPhone(c.phone)}" target="_blank" aria-label="واتساب"><i class="ti ti-brand-whatsapp"></i></a>` : ''}</div></div>
    ${c.notes ? `<div class="info-box">${esc(c.notes)}</div>` : ''}
    <div class="metrics" style="grid-template-columns:repeat(3,minmax(0,1fr))"><div class="metric"><div class="lbl">الطلبات</div><div class="v num" style="font-size:21px">${s.count}</div></div><div class="metric"><div class="lbl">إجمالي مشترياته</div><div class="v gold" style="font-size:21px">${money(s.spent)}</div></div><div class="metric"><div class="lbl">المتبقي عليه</div><div class="v ${s.due ? 'neg' : ''}" style="font-size:21px">${money(s.due)}</div></div></div>
    <div class="section-title" style="margin-top:18px">طلباته</div>
    <div class="list">${os.length ? os.map(orderRow).join('') : '<p class="lbl">لا توجد طلبات</p>'}</div>
  </div><div class="m-foot">${s.due > 0 ? `<button class="btn primary" onclick="collectFromCustomer('${id}')"><i class="ti ti-cash"></i> تحصيل ${nfmt(s.due)}</button>` : ''}<button class="btn" onclick="closeModal();orderForm(null,{customerId:'${id}'})"><i class="ti ti-plus"></i> طلب جديد له</button><button class="btn" onclick="closeModal();customerForm('${id}')"><i class="ti ti-edit"></i> تعديل</button>${!s.orders.length ? `<button class="icon-btn" onclick="deleteCustomer('${id}')" aria-label="حذف"><i class="ti ti-trash"></i></button>` : ''}</div>`;
  if ((update || $('.modal-wrap[data-key="cd"]')) && setModal('cd', html)) return;
  openModal(html, { size: 'lg', key: 'cd' });
}
function collectFromCustomer(id) {
  const s = custStats(id);
  const w = openModal(`${mHead('تحصيل من ' + esc(cust(id).name))}<div class="m-body"><div class="grid2"><label class="field"><span>المبلغ</span><input id="cc_a" type="number" inputmode="decimal" value="${s.due}"></label><label class="field"><span>استُلم في</span><select id="cc_acc">${accOptions('cash', { couriers: false })}</select></label></div><div class="hint">يُوزَّع المبلغ على طلباته من الأقدم إلى الأحدث.</div></div>
    <div class="m-foot"><button class="btn primary" id="cc_ok"><i class="ti ti-check"></i> تسجيل</button><button class="btn ghost" data-close>رجوع</button></div>`, { size: 'sm' });
  $('#cc_ok', w).onclick = () => {
    let a = numVal(w, '#cc_a'); if (a <= 0) return fieldErr(w, '#cc_a', 'اكتب المبلغ'); if (a > s.due + 0.001) return toast('المبلغ أكبر من المتبقي عليه', 'err');
    const acc = $('#cc_acc', w).value;
    s.orders.filter(o => oReceivable(o) > 0).sort((x, y) => x.date.localeCompare(y.date)).forEach(o => { if (a <= 0) return; const take = Math.min(a, oReceivable(o)); o.payments.push({ id: uid(), date: todayStr(), acc, amount: round2(take) }); a = round2(a - take); });
    save(); closeModal(w); refresh(); customerDetail(id, true); toast('تم تسجيل التحصيل');
  };
}
async function deleteCustomer(id) {
  if (!await ask('هل تريد حذف هذا الزبون؟', { danger: true, ok: 'حذف' })) return;
  DB.customers = DB.customers.filter(c => c.id !== id); save(); closeModal(); refresh();
}

/* ================= المشتريات ================= */
function purchaseForm() {
  const pu = { id: uid(), date: todayStr(), supplier: '', items: [], payments: [], note: '' };
  let touched = false;
  const suppliers = [...new Set(DB.purchases.map(p => p.supplier).filter(Boolean))];
  const w = openModal(`${mHead('شراء بضاعة')}<div class="m-body">
    <div class="grid2"><label class="field"><span>المورد</span><input id="pu_s" list="pu_sl" placeholder="اسم المورد أو المحل"><datalist id="pu_sl">${suppliers.map(s => `<option value="${esc(s)}">`).join('')}</datalist></label>
    <label class="field"><span>التاريخ</span><input id="pu_d" type="date" value="${pu.date}"></label></div>
    <section class="fsec"><h4><i class="ti ti-package"></i> البضاعة</h4><div class="lines" id="pu_items"></div>
      <div style="display:flex;gap:10px"><button type="button" class="btn dashed" style="flex:1" id="pu_new"><i class="ti ti-camera-plus"></i> صنف جديد</button><button type="button" class="btn dashed" style="flex:1" id="pu_ex"><i class="ti ti-plus"></i> صنف موجود</button></div>
      <div class="hint">وصلتك شحنة؟ صوّر القطع واحدة تلو الأخرى بزر "صنف جديد"، وستُسجَّل جميعها في عملية الشراء هذه.</div></section>
    <div class="grid2"><label class="field"><span>المدفوع للمورد</span><input id="pu_p" type="number" inputmode="decimal" min="0"></label><label class="field"><span>من</span><select id="pu_acc">${accOptions('cash', { couriers: false })}</select></label></div>
    <label class="field"><span>ملاحظة</span><input id="pu_n" placeholder="اختياري"></label>
    <div class="totals" id="pu_tot"></div></div>
    <div class="m-foot"><button class="btn primary" id="pu_ok"><i class="ti ti-check"></i> حفظ الشراء</button><button class="btn ghost" data-close>إلغاء</button></div>`, { size: 'lg', sticky: true });
  const el = s => $(s, w);
  const draw = () => {
    el('#pu_items').innerHTML = pu.items.map((it, i) => { const p = prod(it.productId); return `<div class="line">${thumb(p?.images[0], 'sm')}<div class="grow"><div class="nm">${esc(p?.name || '')}</div><div class="st">في المخزون ${stock(it.productId)}</div></div>
      <div class="l-ctrl"><label class="lbl">كمية<input type="number" inputmode="numeric" min="1" value="${it.qty}" data-q="${i}" style="width:70px"></label><label class="lbl">تكلفة القطعة<input type="number" inputmode="decimal" min="0" value="${it.cost}" data-c="${i}"></label><button type="button" class="icon-btn plain" data-rm="${i}" aria-label="حذف"><i class="ti ti-trash"></i></button></div></div>`; }).join('') || '<p class="lbl" style="margin:0 0 4px">أضف البضاعة التي وصلتك</p>';
    drawTot();
  };
  const drawTot = () => {
    const t = puTotal(pu); if (!touched) el('#pu_p').value = t || '';
    const paid = numVal(w, '#pu_p');
    el('#pu_tot').innerHTML = `<div class="t-row big"><span>إجمالي الشراء</span>${money(t)}</div><div class="t-row ${t - paid > 0 ? 'due' : 'ok'}"><span>${t - paid > 0 ? 'المتبقي للمورد' : 'خالص'}</span>${money(Math.max(0, t - paid))}</div>`;
  };
  el('#pu_items').addEventListener('input', e => { const d = e.target.dataset; if (d.q != null) pu.items[+d.q].qty = Math.max(0, Math.round(+e.target.value || 0)); if (d.c != null) pu.items[+d.c].cost = round2(+e.target.value || 0); drawTot(); });
  el('#pu_items').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (b) { pu.items.splice(+b.dataset.rm, 1); draw(); } });
  el('#pu_p').oninput = () => { touched = true; drawTot(); };
  el('#pu_ex').onclick = () => pickProduct(p => { pu.items.push({ productId: p.id, qty: 1, cost: p.cost }); draw(); }, { all: true, title: 'صنف موجود' });
  el('#pu_new').onclick = () => productForm(null, { purchaseMode: true, onSaved: (p, qty, cost) => { pu.items.push({ productId: p.id, qty, cost }); draw(); } });
  draw();
  el('#pu_ok').onclick = () => {
    if (!pu.items.length) return toast('أضف صنفاً واحداً على الأقل', 'err');
    if (pu.items.some(i => i.qty < 1)) return toast('يوجد صنف كميته صفر', 'err');
    const paid = numVal(w, '#pu_p'); const t = puTotal(pu);
    if (paid > t + 0.001) return toast('المدفوع أكبر من الإجمالي', 'err');
    // تحديث متوسط التكلفة
    const merged = {}; pu.items.forEach(i => { const m = merged[i.productId] ||= { q: 0, v: 0 }; m.q += i.qty; m.v += i.qty * i.cost; });
    Object.entries(merged).forEach(([pid, m]) => { const p = prod(pid); const st = Math.max(0, stock(pid)); p.cost = round2((st * p.cost + m.v) / (st + m.q)); });
    pu.no = ++DB.seq.purchase; pu.date = el('#pu_d').value || todayStr(); pu.supplier = el('#pu_s').value.trim(); pu.note = el('#pu_n').value.trim();
    if (paid > 0) pu.payments.push({ id: uid(), date: pu.date, acc: el('#pu_acc').value, amount: paid });
    DB.purchases.push(pu); save(); closeModal(w); refresh(); toast('تم تسجيل الشراء وتحديث المخزون');
  };
}
function purchaseDetail(id, update = false) {
  const pu = DB.purchases.find(x => x.id === id); if (!pu) return; const due = puDue(pu);
  const html = `${mHead(`شراء #${pu.no} — ${esc(pu.supplier || 'مورد')}`)}<div class="m-body"><div class="lbl" style="margin-bottom:10px">${fmtDate(pu.date)}${pu.note ? ' · ' + esc(pu.note) : ''}</div>
    <div class="lines">${pu.items.map(i => { const p = prod(i.productId); return `<div class="line">${thumb(p?.images[0], 'sm')}<div class="grow"><div class="nm">${esc(p?.name || 'صنف محذوف')}</div><div class="st">${i.qty} × ${money(i.cost)}</div></div><b>${money(i.qty * i.cost)}</b></div>`; }).join('')}</div>
    <div class="totals"><div class="t-row big"><span>الإجمالي</span>${money(puTotal(pu))}</div><div class="t-row ok"><span>المدفوع</span>${money(puPaid(pu))}</div>${due ? `<div class="t-row due"><span>المتبقي للمورد</span>${money(due)}</div>` : ''}</div>
    ${pu.payments.length ? `<div class="pay-list">${pu.payments.map(p => `<div class="mini-row"><i class="ti ti-arrow-up-right neg"></i><span class="grow">${fmtDate(p.date)} · ${esc(accName(p.acc))}</span><b>${money(p.amount)}</b></div>`).join('')}</div>` : ''}
    <div class="sub-actions"><button class="btn sm ghost" onclick="deletePurchase('${id}')"><i class="ti ti-trash"></i> حذف</button></div></div>
    <div class="m-foot">${due ? `<button class="btn primary" onclick="payPurchase('${id}')"><i class="ti ti-cash"></i> دفع للمورد</button>` : ''}<button class="btn ghost" data-close>إغلاق</button></div>`;
  if ((update || $('.modal-wrap[data-key="pud"]')) && setModal('pud', html)) return;
  openModal(html, { size: 'lg', key: 'pud' });
}
function payPurchase(id) {
  const pu = DB.purchases.find(x => x.id === id); const due = puDue(pu);
  const w = openModal(`${mHead('دفع للمورد')}<div class="m-body"><div class="grid2"><label class="field"><span>المبلغ</span><input id="pp_a" type="number" inputmode="decimal" value="${due}"></label><label class="field"><span>من</span><select id="pp_acc">${accOptions('cash', { couriers: false })}</select></label></div></div>
    <div class="m-foot"><button class="btn primary" id="pp_ok">تسجيل</button><button class="btn ghost" data-close>رجوع</button></div>`, { size: 'sm' });
  $('#pp_ok', w).onclick = () => { const a = numVal(w, '#pp_a'); if (a <= 0 || a > due + 0.001) return fieldErr(w, '#pp_a', 'المبلغ غير صحيح'); pu.payments.push({ id: uid(), date: todayStr(), acc: $('#pp_acc', w).value, amount: a }); save(); closeModal(w); refresh(); purchaseDetail(id, true); toast('تم تسجيل الدفع'); };
}
async function deletePurchase(id) {
  const pu = DB.purchases.find(x => x.id === id);
  const short = pu.items.filter(i => stock(i.productId) - i.qty < 0);
  if (!await ask(`هل تريد حذف عملية الشراء #${pu.no}؟ ستُخصم الكميات من المخزون.${short.length ? '<div class="warn-box"><i class="ti ti-alert-triangle"></i>بيعت كميات من بعض الأصناف، وسيصبح المخزون بالسالب.</div>' : ''}`, { danger: true, ok: 'حذف' })) return;
  DB.purchases = DB.purchases.filter(x => x.id !== id); save(); closeModal(); refresh(); toast('تم الحذف');
}

/* ================= المصاريف ================= */
function expenseForm() {
  const w = openModal(`${mHead('مصروف جديد')}<div class="m-body">
    <label class="field"><span>النوع</span>${chips('ex_c', DB.settings.expenseCats, DB.settings.expenseCats[0], { add: 'expenseCats' })}</label>
    <div class="grid2 keep"><label class="field"><span>المبلغ</span><input id="ex_a" type="number" inputmode="decimal" min="0" placeholder="0"></label><label class="field"><span>دُفع من</span><select id="ex_acc">${accOptions('cash', { couriers: false })}</select></label></div>
    <div class="grid2"><label class="field"><span>التاريخ</span><input id="ex_d" type="date" value="${todayStr()}"></label><label class="field"><span>ملاحظة</span><input id="ex_n" placeholder="مثلاً: إعلان تيك توك"></label></div></div>
    <div class="m-foot"><button class="btn primary" id="ex_ok"><i class="ti ti-check"></i> حفظ</button><button class="btn ghost" data-close>إلغاء</button></div>`);
  setTimeout(() => $('#ex_a', w).focus(), 300);
  $('#ex_ok', w).onclick = () => {
    const a = numVal(w, '#ex_a'); if (a <= 0) return fieldErr(w, '#ex_a', 'اكتب المبلغ');
    DB.expenses.push({ id: uid(), date: $('#ex_d', w).value || todayStr(), cat: chipVal(w, 'ex_c') || 'أخرى', amount: a, acc: $('#ex_acc', w).value, note: $('#ex_n', w).value.trim() });
    save(); closeModal(w); refresh(); toast('تم تسجيل المصروف');
  };
}
async function deleteExpense(id) { if (!await ask('هل تريد حذف هذا المصروف؟', { danger: true, ok: 'حذف' })) return; DB.expenses = DB.expenses.filter(e => e.id !== id); save(); refresh(); }

/* ================= الخزينة: تحويل، رأس مال، سحوبات ================= */
function moveForm(type, from = null, to = null) {
  const b = balances();
  const titles = { transfer: from && accounts().find(a => a.id === from)?.courier ? 'استلام من شركة التوصيل' : 'تحويل بين الحسابات', capital: 'إدخال رأس مال', withdraw: 'سحوبات صاحب المتجر' };
  const defAmt = type === 'transfer' && from && b[from] > 0 ? b[from] : to && b[to] < 0 ? -b[to] : '';
  const w = openModal(`${mHead(titles[type])}<div class="m-body">
    ${type === 'withdraw' ? '<div class="info-box">المبالغ التي تسحبها لنفسك من المتجر. لا تُحتسب مصروفاً، فيبقى الربح صحيحاً.</div>' : type === 'capital' ? '<div class="info-box">أموال أدخلتها من مالك الخاص إلى المتجر.</div>' : ''}
    <div class="grid2">${type !== 'capital' ? `<label class="field"><span>من</span><select id="mv_f">${accOptions(from || 'cash')}</select></label>` : ''}${type !== 'withdraw' ? `<label class="field"><span>إلى</span><select id="mv_t">${accOptions(to || (type === 'transfer' ? (from === 'cash' ? 'bank' : 'cash') : 'cash'))}</select></label>` : ''}</div>
    <div class="grid2"><label class="field"><span>المبلغ</span><input id="mv_a" type="number" inputmode="decimal" min="0" value="${defAmt}"></label><label class="field"><span>التاريخ</span><input id="mv_d" type="date" value="${todayStr()}"></label></div>
    <label class="field"><span>ملاحظة</span><input id="mv_n" placeholder="اختياري"></label></div>
    <div class="m-foot"><button class="btn primary" id="mv_ok"><i class="ti ti-check"></i> تسجيل</button><button class="btn ghost" data-close>إلغاء</button></div>`, { size: 'sm' });
  $('#mv_ok', w).onclick = () => {
    const a = numVal(w, '#mv_a'); if (a <= 0) return fieldErr(w, '#mv_a', 'اكتب المبلغ');
    const f = $('#mv_f', w)?.value || null, t = $('#mv_t', w)?.value || null;
    if (type === 'transfer' && f === t) return toast('اختر حسابين مختلفين', 'err');
    DB.moves.push({ id: uid(), type, from: f, to: t, amount: a, date: $('#mv_d', w).value || todayStr(), note: $('#mv_n', w).value.trim() });
    save(); closeModal(w); refresh(); toast('تم تسجيل الحركة');
  };
}
async function deleteMove(id) { if (!await ask('هل تريد حذف هذه الحركة؟', { danger: true, ok: 'حذف' })) return; DB.moves = DB.moves.filter(m => m.id !== id); save(); refresh(); }
