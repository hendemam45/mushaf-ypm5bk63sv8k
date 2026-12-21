/* ============================================================
   المصحف — الواجهات: الرئيسية، السور، القارئ، التفسير
   ============================================================ */
'use strict';

const view = () => document.getElementById('view');

/* ---------- تنسيق نص الآية ---------- */
function tajweedHTML(t) {
  let s = esc(t);
  s = s.replace(/&lt;tajweed class=([a-z_]+)&gt;/g, '<tj class="$1">')
       .replace(/&lt;\/tajweed&gt;/g, '</tj>')
       .replace(/&lt;span class=end&gt;/g, '<span class="ayah-no">')
       .replace(/&lt;\/span&gt;/g, '</span>');
  return s;
}
function ayahInner(v) {
  if (settings.tajweed && DATA.tajweed) {
    const t = DATA.tajweedMap[v.s + ':' + v.a];
    if (t) return tajweedHTML(t);
  }
  return esc(v.t) + ' <span class="ayah-no">﴿' + ar(v.a) + '﴾</span>';
}
function ayahNode(v, mode) {
  const d = document.createElement('span');
  d.className = 'ayah';
  d.dataset.s = v.s;
  d.dataset.a = v.a;
  d.innerHTML = ayahInner(v);
  d.addEventListener('click', () => ayahSheet(v));
  return d;
}

/* ---------- الرئيسية ---------- */
function renderHome() {
  const last = settings.lastRead;
  const cont = last && DATA.byKey[last.s + ':' + last.a]
    ? `<div class="hero">
         <h2>متابعة القراءة</h2>
         <div class="muted" style="color:#dfeee7">سورة ${esc(surahName(last.s))} · الآية ${ar(last.a)}</div>
         <div class="verse">${esc(DATA.byKey[last.s + ':' + last.a].t).slice(0, 120)}…</div>
         <button class="btn" data-go="#/read/${last.s}/${last.a}">اكمل القراءة</button>
       </div>`
    : `<div class="hero">
         <h2>المصحف</h2>
         <div class="muted" style="color:#dfeee7">مصحف المدينة · رواية حفص عن عاصم</div>
         <div class="verse">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>
         <button class="btn" data-go="#/read/1/1">ابدأ من الفاتحة</button>
       </div>`;

  const quickTitles = ['أذكار الصباح والمساء', 'أذكار النوم', 'أذكار الاستيقاظ من النوم', 'أذكار بعد السلام من الصلاة المفروضة'];
  const quick = quickTitles.map(t => {
    const i = DATA.adhkar.findIndex(c => c.title.indexOf(t) === 0);
    return i >= 0 ? `<button class="chip-btn" data-go="#/adhkar/${i}">${esc(DATA.adhkar[i].title)}</button>` : '';
  }).join('');
  const quickBlock = quick
    ? `<div class="section-title">أذكار سريعة</div><div class="row" style="flex-wrap:wrap;gap:8px">${quick}</div>`
    : '';

  const bm = (settings.bookmarks || []).length
    ? `<div class="section-title">العلامات</div>
       <div class="list">${settings.bookmarks.map(b => `
         <button class="list-item" data-go="#/read/${b.s}/${b.a}">
           <span class="num-badge">${ar(b.s)}</span>
           <span class="li-main"><span class="li-title">سورة ${esc(surahName(b.s))}</span>
           <span class="li-sub">الآية ${ar(b.a)}</span></span>
           <svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
         </button>`).join('')}</div>`
    : '';

  view().innerHTML = `
    ${cont}
    <div class="tiles">
      <button class="tile" data-go="#/surahs">
        <span class="ico"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v16H6.5A2.5 2.5 0 004 21.5z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8 8h7M8 12h7" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></span>
        <span class="t">فهرس السور</span>
        <span class="d">١١٤ سورة بالترتيب</span>
      </button>
      <button class="tile" data-go="#/audio">
        <span class="ico"><svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0116 0v2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><rect x="3" y="13" width="4" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/><rect x="17" y="13" width="4" height="7" rx="1.6" fill="none" stroke="currentColor" stroke-width="1.7"/></svg></span>
        <span class="t">التلاوات</span>
        <span class="d">تنزيل صوت الشيخ للاستماع دون إنترنت</span>
      </button>
      <button class="tile" data-go="#/adhkar">
        <span class="ico"><svg viewBox="0 0 24 24"><circle cx="7" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="17" cy="8" r="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><circle cx="12" cy="17" r="2.6" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.6 9.6l1.9 4.4M14.4 9.6l-1.9 4.4" stroke="currentColor" stroke-width="1.5"/></svg></span>
        <span class="t">الأذكار</span>
        <span class="d">الصباح والمساء وأذكار اليوم</span>
      </button>
      <button class="tile" data-go="#/settings">
        <span class="ico"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg></span>
        <span class="t">الإعدادات</span>
        <span class="d">حجم الخط والتجويد والتخزين</span>
      </button>
    </div>
    ${quickBlock}
    ${bm}`;
}

/* ---------- فهرس السور ---------- */
function renderSurahs() {
  view().innerHTML = `
    <div class="searchbar">
      <svg viewBox="0 0 24 24" style="width:18px;height:18px;color:#7d8c86"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
      <input id="surahSearch" type="search" placeholder="ابحث باسم السورة أو رقمها" autocomplete="off">
    </div>
    <div class="list" id="surahList"></div>`;

  const draw = (q) => {
    const nq = normAr(q || '');
    const list = DATA.surahs.filter(s =>
      !nq || normAr(s.name).includes(nq) || String(s.n) === nq || ar(s.n) === q);
    document.getElementById('surahList').innerHTML = list.length
      ? list.map(s => `
        <button class="list-item" data-go="#/read/${s.n}/1">
          <span class="num-badge">${ar(s.n)}</span>
          <span class="li-main">
            <span class="li-title">سورة ${esc(s.name)}</span>
            <span class="li-sub">${esc(s.place)} · ${ar(s.count)} آية</span>
          </span>
          <svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        </button>`).join('')
      : `<div style="padding:26px;text-align:center" class="muted">لا توجد سورة بهذا الاسم.</div>`;
  };
  draw('');
  const inp = document.getElementById('surahSearch');
  inp.addEventListener('input', () => draw(inp.value));
}

/* ---------- القارئ ---------- */
let readerScrollLock = 0;

async function renderReader(s, a) {
  s = +s; a = +a || 1;
  if (!DATA.ayahs.length) {   // النص لسه بينزل — نعرض انتظار خفيف ونرجع نرسم لما يوصل
    view().innerHTML = '<div class="card"><div class="muted">جارٍ تجهيز نص السورة…</div></div>';
    return;
  }
  if (!DATA.byKey[s + ':' + a]) a = 1;
  /* نص التجويد ملف كبير (٣٫٨ ميجا) — منستناهوش قبل الرسم،
     الشاشة تظهر فورًا بالنص العادي وبعدين تتلوّن لما الملف يوصل. */
  const wantTajweed = settings.tajweed && !DATA.tajweed;

  const v = DATA.byKey[s + ':' + a];
  const page = v.p;
  const rec = DATA.reciters.find(r => r.id === settings.reciter) || {};
  const missing = (rec.missing || []).includes(s);

  view().innerHTML = `
    <div class="reader-tools">
      <div class="seg">
        <button id="mPage" class="${settings.readerMode === 'page' ? 'on' : ''}">صفحة</button>
        <button id="mAyah" class="${settings.readerMode === 'ayah' ? 'on' : ''}">آية آية</button>
      </div>
      <button class="chip-btn" id="btnTajweed">${settings.tajweed ? 'التجويد: ملوّن' : 'التجويد: عادي'}</button>
      <button class="chip-btn" id="btnTafsir">التفسير</button>
      <button class="chip-btn" id="btnDlSurah">تنزيل السورة</button>
      <span class="spacer"></span>
      <div class="stepper">
        <button id="fMinus" aria-label="تصغير الخط">−</button>
        <button id="fPlus" aria-label="تكبير الخط">+</button>
      </div>
    </div>
    ${missing ? `<div class="note" style="margin-bottom:12px">تلاوة سورة ${esc(surahName(s))} غير متاحة لهذا الشيخ. يمكنك اختيار شيخ آخر من صفحة التلاوات، أو القراءة والتفسير بدون صوت.</div>` : ''}
    <div id="readerBody"></div>
    <div class="pager">
      <button class="btn ghost" id="pgPrev">السابق</button>
      <button class="btn" id="pgNext">التالي</button>
    </div>`;

  document.documentElement.style.setProperty('--qsize', settings.fontSize + 'px');

  const body = document.getElementById('readerBody');
  if (settings.readerMode === 'page') body.appendChild(buildPage(page, s, a));
  else body.appendChild(buildAyahList(s));

  // نبدأ التمرير عند الآية المطلوبة نفسها (أو عند ترويسة السورة لو الآية الأولى)
  const target = body.querySelector(`.ayah[data-s="${s}"][data-a="${a}"]`);
  if (target) {
    let anchor = target;
    let prev = target.previousElementSibling;
    while (prev) {
      if (prev.classList && prev.classList.contains('surah-head')) { anchor = prev; break; }
      prev = prev.previousElementSibling;
    }
    const jump = () => {
      anchor.style.scrollMarginTop = '84px';
      anchor.scrollIntoView({ block: 'start', behavior: 'auto' });
    };
    requestAnimationFrame(jump);
    setTimeout(jump, 150);
    setTimeout(jump, 450);
    setTimeout(jump, 900);
    window.addEventListener('load', jump, { once: true });
  }

  document.getElementById('mPage').onclick = () => { settings.readerMode = 'page'; saveSettings(); renderReader(s, a); };
  document.getElementById('mAyah').onclick = () => { settings.readerMode = 'ayah'; saveSettings(); renderReader(s, a); };
  document.getElementById('btnTajweed').onclick = () => {
    settings.tajweed = !settings.tajweed; saveSettings();
    renderReader(s, a);
  };

  if (wantTajweed) {
    loadTajweed().then(() => {
      if (location.hash === `#/read/${s}/${a}`) renderReader(s, a);
    }).catch(() => {});
  }
  document.getElementById('btnTafsir').onclick = () => { location.hash = `#/tafsir/${s}/${a}`; };
  const dlBtn = document.getElementById('btnDlSurah');
  (async () => {
    const avail = !!(rec.files && rec.files[s]);
    let has = false;
    try { const st = await audioStatus(settings.reciter); has = !!(st && st.set && st.set.has(s)); } catch (e) { has = false; }
    if (!avail) { dlBtn.textContent = 'الصوت غير متاح'; dlBtn.disabled = true; return; }
    if (has) { dlBtn.textContent = 'منزّلة ✓'; dlBtn.disabled = true; }
  })();
  dlBtn.onclick = async () => {
    dlBtn.disabled = true;
    dlBtn.textContent = 'جارٍ التنزيل…';
    try {
      await Downloader.one(settings.reciter, s);
      dlBtn.textContent = 'منزّلة ✓';
      toast('تم تنزيل تلاوة السورة.');
    } catch (e) {
      dlBtn.disabled = false;
      dlBtn.textContent = 'تنزيل السورة';
      toast('تعذّر تنزيل السورة. تحقق من الاتصال بالإنترنت.');
    }
  };
  document.getElementById('fPlus').onclick = () => {
    settings.fontSize = Math.min(42, settings.fontSize + 2); saveSettings();
    document.documentElement.style.setProperty('--qsize', settings.fontSize + 'px');
  };
  document.getElementById('fMinus').onclick = () => {
    settings.fontSize = Math.max(18, settings.fontSize - 2); saveSettings();
    document.documentElement.style.setProperty('--qsize', settings.fontSize + 'px');
  };

  const nav = (dir) => {
    if (settings.readerMode === 'page') {
      const p = Math.min(604, Math.max(1, page + dir));
      const first = DATA.byPage[p] && DATA.byPage[p][0];
      if (first) location.hash = `#/read/${first.s}/${first.a}`;
    } else {
      const list = DATA.bySurah[s] || [];
      const pos = list.findIndex(x => x.a === a);
      const nx = list[pos + dir];
      if (nx) location.hash = `#/read/${nx.s}/${nx.a}`;
      else if (dir > 0 && s < 114) location.hash = `#/read/${s + 1}/1`;
      else if (dir < 0 && s > 1) {
        const pl = DATA.bySurah[s - 1] || [];
        location.hash = `#/read/${s - 1}/${pl.length ? pl[pl.length - 1].a : 1}`;
      }
    }
  };
  document.getElementById('pgPrev').onclick = () => nav(-1);
  document.getElementById('pgNext').onclick = () => nav(1);

  settings.lastRead = { s, a, p: page };
  saveSettings();
  highlightCurrent();
}

function buildPage(page, s, a) {
  const ayahs = DATA.byPage[page] || [];
  const wrap = el(`<div class="mushaf"><div class="mushaf-frame"><div class="qtext" id="qtext"></div></div>
    <div class="page-foot">صفحة ${ar(page)} · الجزء ${ar((DATA.byKey[s + ':' + a] || {}).j || 1)}</div></div>`);
  const q = wrap.querySelector('#qtext');
  let lastSurah = 0;
  for (const v of ayahs) {
    if (v.s !== lastSurah) {
      lastSurah = v.s;
      const meta = DATA.surahs.find(x => x.n === v.s) || {};
      if (v.a === 1) {
        q.appendChild(el(`<div class="surah-head"><div class="sname">سورة ${esc(meta.name || surahName(v.s))}</div>
          <div class="smeta">${esc(meta.place || '')} · ${ar(meta.count || '')} آية</div></div>`));
        if (meta.bismillah) {
          q.appendChild(el(`<div class="basmalah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`));
        }
      }
    }
    q.appendChild(ayahNode(v));
    q.appendChild(document.createTextNode(' '));
  }
  return wrap;
}

function buildAyahList(s) {
  const list = DATA.bySurah[s] || [];
  const wrap = el(`<div class="mushaf ayah-mode"><div class="mushaf-frame"></div></div>`);
  const fr = wrap.querySelector('.mushaf-frame');
  const meta = DATA.surahs.find(x => x.n === s) || {};
  fr.appendChild(el(`<div class="surah-head"><div class="sname">سورة ${esc(meta.name || '')}</div>
    <div class="smeta">${esc(meta.place || '')} · ${ar(meta.count || '')} آية · تبدأ صفحة ${ar(meta.first_page || '')}</div></div>`));
  if (meta.bismillah) fr.appendChild(el(`<div class="basmalah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>`));
  for (const v of list) {
    const n = ayahNode(v);
    n.classList.add('ayah-line');
    fr.appendChild(n);
  }
  return wrap;
}

function highlightCurrent() {
  document.querySelectorAll('.ayah.cur').forEach(e => e.classList.remove('cur'));
  if (!Player.audio || !Player.audio.src) return;
  const n = document.querySelector(`.ayah[data-s="${Player.surah}"][data-a="${Player.ayah}"]`);
  if (n) {
    n.classList.add('cur');
    if (Player.playing && Date.now() - readerScrollLock > 900) {
      readerScrollLock = Date.now();
      n.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  }
}

/* ---------- لوحة الآية ---------- */
function ayahSheet(v) {
  const marked = (settings.bookmarks || []).some(b => b.s === v.s && b.a === v.a);
  openSheet(`
    <h3>سورة ${esc(surahName(v.s))} · الآية ${ar(v.a)}</h3>
    <div class="sheet-actions">
      <button data-act="play"><svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg> تشغيل من هذه الآية</button>
      <button data-act="repeat"><svg viewBox="0 0 24 24"><path d="M4 9a6 6 0 016-6h6l-2-2m2 2l-2 2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M20 15a6 6 0 01-6 6H8l2 2m-2-2l2-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg> تكرار هذه الآية</button>
      <button data-act="tafsir"><svg viewBox="0 0 24 24"><path d="M4 5.5A2.5 2.5 0 016.5 3H19v16H6.5A2.5 2.5 0 004 21.5z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M8 8h7M8 12h5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg> تفسير ابن كثير</button>
      <button data-act="bookmark"><svg viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z" fill="${marked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg> ${marked ? 'إزالة العلامة' : 'حفظ علامة'}</button>
      <button data-act="copy"><svg viewBox="0 0 24 24"><rect x="9" y="9" width="11" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M15 5H6a1 1 0 00-1 1v9" fill="none" stroke="currentColor" stroke-width="1.7"/></svg> نسخ الآية</button>
    </div>`);
  document.querySelectorAll('#sheetBody [data-act]').forEach(b => {
    b.onclick = async () => {
      const act = b.dataset.act;
      closeSheet();
      if (act === 'play') { Player.setReciter(settings.reciter); await Player.playAyah(v.s, v.a); }
      if (act === 'repeat') {
        settings.repeatMode = 'ayah'; saveSettings(); updatePlayerChips();
        Player.setReciter(settings.reciter);
        await Player.playAyah(v.s, v.a);
      }
      if (act === 'tafsir') location.hash = `#/tafsir/${v.s}/${v.a}`;
      if (act === 'bookmark') {
        const list = settings.bookmarks || [];
        const i = list.findIndex(x => x.s === v.s && x.a === v.a);
        if (i >= 0) list.splice(i, 1); else list.push({ s: v.s, a: v.a });
        settings.bookmarks = list; saveSettings();
        toast(i >= 0 ? 'أُزيلت العلامة.' : 'تم حفظ العلامة.');
      }
      if (act === 'copy') {
        const text = `${v.t} ﴿${v.a}﴾ — سورة ${surahName(v.s)}`;
        try { await navigator.clipboard.writeText(text); toast('تم نسخ الآية.'); }
        catch (e) { toast('تعذّر النسخ على هذا الجهاز.'); }
      }
    };
  });
}

/* ---------- التفسير ---------- */
async function loadTafsir(s) {
  const r = await fetch(`data/tafsir/${pad3(s)}.json`, { cache: 'force-cache' });
  if (!r.ok) throw new Error('tafsir');
  return r.json();
}

async function loadTafsirMany(surahs) {
  const out = {};
  await Promise.all(surahs.map(async (s) => {
    try { out[s] = await loadTafsir(s); } catch (e) { out[s] = null; }
  }));
  return out;
}

async function renderTafsir(s, a) {
  s = +s; a = +a || 1;
  if (!DATA.ayahs.length) {
    view().innerHTML = '<div class="card"><div class="muted">جارٍ تجهيز نص السورة…</div></div>';
    return;
  }
  busy(true, 'جارٍ فتح التفسير…');
  let data = null;
  try { data = await loadTafsir(s); } catch (e) { data = null; }
  busy(false);

  const v = DATA.byKey[s + ':' + a] || {};
  const page = v.p;
  const perPage = settings.tafsirMode === 'page';

  let bodyHTML = '';
  let needDownload = false;
  if (perPage) {
    const ayahs = (DATA.byPage[page] || []);
    const surahsOnPage = [...new Set(ayahs.map(x => x.s))];
    const maps = await loadTafsirMany(surahsOnPage);
    needDownload = surahsOnPage.some(x => !maps[x]);
    bodyHTML = ayahs.map(x => {
      const arr = maps[x.s];
      const t = arr ? ((arr.find(d => d.a === x.a) || {}).t || '') : '';
      return `<div class="card">
        <div class="qtext" style="font-size:calc(var(--qsize) * .8);margin-bottom:10px">${esc(x.t)} <span class="ayah-no">﴿${ar(x.a)}﴾</span></div>
        <div style="white-space:pre-wrap;line-height:1.9;font-size:15.5px">${esc(t)}</div>
      </div>`;
    }).join('');
  } else if (!data) {
    needDownload = true;
    bodyHTML = '';
  } else {
    const t = (data.find(d => d.a === a) || {}).t || '';
    bodyHTML = `<div class="card">
        <div class="qtext" style="font-size:calc(var(--qsize) * .82);margin-bottom:12px">${esc(v.t || '')} <span class="ayah-no">﴿${ar(a)}﴾</span></div>
        <div style="white-space:pre-wrap;line-height:1.95;font-size:15.5px">${esc(t)}</div>
      </div>`;
  }

  view().innerHTML = `
    <div class="reader-tools">
      <div class="seg">
        <button id="tAyah" class="${!perPage ? 'on' : ''}">تفسير آية</button>
        <button id="tPage" class="${perPage ? 'on' : ''}">تفسير صفحة</button>
      </div>
      <span class="spacer"></span>
      <button class="chip-btn" id="tBack">القراءة</button>
    </div>
    <div class="section-title">تفسير ابن كثير · سورة ${esc(surahName(s))}${perPage ? ' · صفحة ' + ar(page) : ' · الآية ' + ar(a)}</div>
    ${needDownload ? `<div class="card">
      <div style="margin-bottom:12px;line-height:1.9">التفسير محتاج تنزيل مرة واحدة (نحو ١٥ ميجا) عشان يشتغل من غير إنترنت. لو إنت متصل بالإنترنت، جرّب تفتح الآية تاني.</div>
      <button class="btn" id="tDl">نزّل التفسير</button>
      <div class="muted" id="tDlState" style="margin-top:10px"></div>
    </div>` : ''}
    ${bodyHTML}
    <div class="pager">
      <button class="btn ghost" id="tPrev">السابق</button>
      <button class="btn" id="tNext">التالي</button>
    </div>`;

  document.getElementById('tAyah').onclick = () => { settings.tafsirMode = 'ayah'; saveSettings(); renderTafsir(s, a); };
  document.getElementById('tPage').onclick = () => { settings.tafsirMode = 'page'; saveSettings(); renderTafsir(s, a); };
  document.getElementById('tBack').onclick = () => { location.hash = `#/read/${s}/${a}`; };
  const go = (dir) => {
    if (perPage) {
      const p = Math.min(604, Math.max(1, page + dir));
      const first = DATA.byPage[p] && DATA.byPage[p][0];
      if (first) location.hash = `#/tafsir/${first.s}/${first.a}`;
      return;
    }
    const list = DATA.bySurah[s] || [];
    const pos = list.findIndex(x => x.a === a);
    const nx = list[pos + dir];
    if (nx) location.hash = `#/tafsir/${s}/${nx.a}`;
    else if (dir > 0 && s < 114) location.hash = `#/tafsir/${s + 1}/1`;
    else if (dir < 0 && s > 1) {
      const pl = DATA.bySurah[s - 1] || [];
      location.hash = `#/tafsir/${s - 1}/${pl.length ? pl[pl.length - 1].a : 1}`;
    }
  };
  const dlBtn = document.getElementById('tDl');
  if (dlBtn) {
    dlBtn.onclick = async () => {
      dlBtn.disabled = true;
      const st = document.getElementById('tDlState');
      if (st) st.textContent = 'جارٍ التنزيل…';
      try {
        await prefetchTafsir((done, total) => {
          if (st) st.textContent = 'جارٍ التنزيل: ' + ar(done) + ' من ' + ar(total);
        });
        toast('تم تنزيل التفسير.');
        renderTafsir(s, a);
      } catch (e) {
        dlBtn.disabled = false;
        if (st) st.textContent = 'تعذّر التنزيل. تحقق من الاتصال بالإنترنت.';
      }
    };
  }
  document.getElementById('tPrev').onclick = () => go(-1);
  document.getElementById('tNext').onclick = () => go(1);
}
