/* ============================================================
   المصحف — التشغيل والتوجيه
   ============================================================ */
'use strict';

async function loadJSON(p) {
  const r = await fetch(p, { cache: 'force-cache' });
  if (!r.ok) throw new Error(p);
  return r.json();
}

let adhkarLoading = null;
/* الأذكار ملف ٢٣ كيلو مضغوط — مش لازم يتنزّل قبل ما التطبيق يفتح */
function loadAdhkar() {
  if (DATA.adhkar.length) return Promise.resolve(DATA.adhkar);
  if (adhkarLoading) return adhkarLoading;
  adhkarLoading = loadJSON('data/adhkar.json').then(a => { DATA.adhkar = a; return a; })
    .catch(() => { adhkarLoading = null; return null; });
  return adhkarLoading;
}

let quranLoading = null;
/* نص القرآن ملف كبير (١٫٥ ميجا): نبدأ تحميله في الخلفية بدل ما نحبس الشاشة */
function loadQuran() {
  if (DATA.ayahs.length) return Promise.resolve(DATA.ayahs);
  if (quranLoading) return quranLoading;
  quranLoading = loadJSON('data/quran.json').then(ayahs => {
    DATA.ayahs = ayahs;
    indexData();
    window.__quranAt = performance.now();
    document.dispatchEvent(new Event('quran-ready'));
    return ayahs;
  }).catch(() => { quranLoading = null; return null; });
  return quranLoading;
}

async function boot() {
  loadSettings();
  document.documentElement.style.setProperty('--qsize', settings.fontSize + 'px');
  const t0 = performance.now();
  busy(true, 'جارٍ تجهيز المصحف…');

  loadQuran();   // يبدأ فورًا بالتوازي، والشاشة مش مستنياه

  let surahs, reciters;
  try {
    [surahs, reciters] = await Promise.all([
      loadJSON('data/surahs.json'),
      loadJSON('data/reciters.json')
    ]);
  } catch (e) {
    busy(false);
    document.getElementById('view').innerHTML =
      `<div class="card"><strong>تعذّر تحميل بيانات المصحف.</strong>
       <div class="muted" style="margin-top:8px">أعد فتح التطبيق. إذا استمرت المشكلة فأعد تثبيته.</div></div>`;
    return;
  }
  DATA.surahs = surahs;
  DATA.reciters = reciters;
  if (!reciters.some(r => r.id === settings.reciter)) {
    settings.reciter = reciters[0].id;
    saveSettings();
  }

  busy(false);
  window.__shellAt = performance.now() - t0;

  Player.init();
  Player.setReciter(settings.reciter);
  Player.onTick = onPlayerTick;

  wireShell();
  navRestore();
  window.addEventListener('hashchange', router);
  if (!location.hash) location.hash = '#/home';
  else router();
  window.__readyAt = performance.now();   // لحظة ظهور أول شاشة حقيقية

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  // لما النص يوصل: نكمّل الشاشة اللي محتاجاه
  loadQuran().then(ayahs => {
    if (!ayahs) return;
    const h = location.hash || '#/home';
    if (/^#\/(read|tafsir)\//.test(h)) router();
    else if (/^#\/(home)?$/.test(h)) renderHome();
  });

  // الأذكار في الخلفية بعد ما الشاشة تظهر
  setTimeout(() => { loadAdhkar().catch(() => {}); }, 1200);

  // تسخين ملف التجويد في وقت الفراغ (مفعّل افتراضيًا)
  if (settings.tajweed) {
    const warm = () => { loadTajweed().catch(() => {}); };
    if ('requestIdleCallback' in window) requestIdleCallback(warm, { timeout: 5000 });
    else setTimeout(warm, 2500);
  }
}

/* ---------------- التوجيه ---------------- */

/* زر الرجوع يروح للمكان الأب الطبيعي للشاشة، لا لتاريخ التنقّل */
function backTarget() {
  const h = location.hash || '#/';
  if (h.indexOf('#/read/') === 0) return '#/';
  if (h.indexOf('#/tafsir/') === 0) {
    const p = h.split('/');
    return `#/read/${p[2] || 1}/${p[3] || 1}`;
  }
  if (h.indexOf('#/adhkar/') === 0) return '#/adhkar';
  if (h.indexOf('#/surah') === 0) return '#/';
  return '#/';
}

/* سجل تنقّل داخلي: نمنع تكرار المدخلات في تاريخ المتصفّح، فيتبع زر الرجوع
   في المتصفّح أو في أندرويد نفس مسار زر الرجوع داخل التطبيق. */
let navStack = [];
let navPopping = false;

function navSave() {
  try { sessionStorage.setItem('mushaf.nav', JSON.stringify(navStack)); } catch (e) {}
}

function navPush(h) {
  if (navStack[navStack.length - 1] === h) return;
  navStack.push(h);
  if (navStack.length > 40) navStack.shift();
  navSave();
}

function navRestore() {
  try {
    const v = JSON.parse(sessionStorage.getItem('mushaf.nav') || '[]');
    if (Array.isArray(v)) navStack = v.filter(x => typeof x === 'string');
  } catch (e) { navStack = []; }
}

/* الرجوع: نستخدم history.back فقط لو المدخل السابق هو المكان الأب فعلًا،
   وإلا نستبدل المدخل الحالي بدل ما نضيف واحدًا جديدًا. */
function goBack() {
  const t = backTarget();
  if ((location.hash || '#/home') === t) return;
  const prev = navStack.length > 1 ? navStack[navStack.length - 2] : null;
  if (prev === t && history.length > 1) {
    navPopping = true;
    history.back();
    return;
  }
  navStack.pop();
  navPush(t);
  history.replaceState(null, '', t);
  router();
}

function setTitle(t, back) {
  document.getElementById('appTitle').textContent = t;
  document.getElementById('btnBack').hidden = !back;
}

function markTab(name) {
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
}

function router() {
  const cur = location.hash || '#/home';
  if (navPopping) {
    navPopping = false;
    if (navStack[navStack.length - 1] !== cur) { navStack.pop(); navPush(cur); }
  } else {
    navPush(cur);
  }
  const h = location.hash.replace(/^#\/?/, '');
  const parts = h.split('/').filter(Boolean);
  const name = parts[0] || 'home';
  closeSheet();
  window.scrollTo(0, 0);

  if (name === 'home') { setTitle('المصحف', false); markTab('home'); renderHome(); }
  else if (name === 'surahs') { setTitle('فهرس السور', true); markTab('home'); renderSurahs(); }
  else if (name === 'read') { setTitle('سورة ' + surahName(+parts[1]), true); markTab('home'); renderReader(parts[1], parts[2]); }
  else if (name === 'tafsir') { setTitle('التفسير', true); markTab('home'); renderTafsir(parts[1], parts[2]); }
  else if (name === 'audio') { setTitle('التلاوات', false); markTab('audio'); renderAudio(); }
  else if (name === 'adhkar' && parts[1] === undefined) { setTitle('الأذكار', false); markTab('adhkar'); renderAdhkar(); }
  else if (name === 'adhkar') { setTitle('الأذكار', true); markTab('adhkar'); renderAdhkarDetail(parts[1]); }
  else if (name === 'settings') { setTitle('الإعدادات', false); markTab('settings'); renderSettings(); }
  else if (name === 'sources') { setTitle('المصادر', true); markTab('settings'); renderSources(); }
  else { location.hash = '#/home'; }
}

/* ---------------- ربط الواجهة ---------------- */
function wireShell() {
  document.querySelectorAll('.tab').forEach(b => {
    b.onclick = () => {
      const t = b.dataset.tab;
      location.hash = t === 'home' ? '#/home' : '#/' + t;
    };
  });
  document.getElementById('btnBack').onclick = goBack;
  document.getElementById('sheetWrap').addEventListener('click', (e) => {
    if (e.target.dataset.close) closeSheet();
  });

  // أزرار التنقل العامة
  document.addEventListener('click', (e) => {
    const g = e.target.closest('[data-go]');
    if (g) { location.hash = g.dataset.go; }
  });

  const pl = document.getElementById('player');
  document.getElementById('plPlay').onclick = () => Player.toggle();
  document.getElementById('plPrev').onclick = () => Player.prevAyah();
  document.getElementById('plNext').onclick = () => Player.nextAyah();
  document.getElementById('plClose').onclick = () => { Player.stop(); pl.hidden = true; document.getElementById('view').classList.remove('has-player'); };
  document.getElementById('plRepeat').onclick = repeatSheet;
  document.getElementById('plSpeed').onclick = speedSheet;
  updatePlayerChips();
}

function showPlayer() {
  document.getElementById('player').hidden = false;
  document.getElementById('view').classList.add('has-player');
}

function updatePlayerChips() {
  const modes = { ayah: 'آية', page: 'صفحة', surah: 'سورة', all: 'المصحف' };
  document.getElementById('plRepeat').textContent = 'تكرار: ' + (modes[settings.repeatMode] || 'آية');
  document.getElementById('plSpeed').textContent = ar(String(settings.speed).replace('.', '٫')) + '×';
}

function onPlayerTick(p) {
  if (!p.audio || !p.audio.src) return;
  showPlayer();
  const sName = surahName(p.surah);
  document.getElementById('plTitle').textContent = 'سورة ' + sName + ' · الآية ' + ar(p.ayah);
  const rec = DATA.reciters.find(r => r.id === p.reciter);
  const dur = typeof p.duration === 'function' ? p.duration() : (p.audio.duration || 0);
  document.getElementById('plSub').textContent =
    (rec ? rec.name : '') + (dur ? ' · ' + fmtTime(p.audio.currentTime) + ' / ' + fmtTime(dur) : '');
  const pb = document.getElementById('plPlay');
  if (pb) {
    pb.setAttribute('aria-label', p.playing ? 'إيقاف مؤقت' : 'تشغيل');
    pb.setAttribute('aria-pressed', p.playing ? 'true' : 'false');
  }
  document.getElementById('plPlayIcon').innerHTML = p.playing
    ? '<rect x="7" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'
    : '<path d="M8 5l11 7-11 7z" fill="currentColor"/>';
  highlightCurrent();
}

/* ---------------- التكرار ---------------- */
function repeatSheet() {
  const modes = [['ayah', 'آية'], ['page', 'صفحة'], ['surah', 'سورة'], ['all', 'المصحف كله']];
  const counts = [[1, 'مرة'], [2, '٢'], [3, '٣'], [5, '٥'], [10, '١٠'], [0, 'بلا حد']];
  const gaps = [[0, 'بدون'], [800, '١ ث'], [1500, '٢ ث'], [2500, '٣ ث']];
  const label = (arr, v) => (arr.find(x => x[0] === v) || arr[0])[1];
  openSheet(`
    <h3>التكرار</h3>
    <div class="rep-now" id="repNow">الحالي: ${label(modes, settings.repeatMode)} · ${label(counts, settings.repeatCount)}${settings.gapMs ? ' · وقفة ' + label(gaps, settings.gapMs) : ''}</div>
    <div class="muted" style="margin-bottom:8px">ما يُكرَّر</div>
    <div class="seg" style="width:100%">
      ${modes.map(([k, l]) => `<button data-mode="${k}" class="${settings.repeatMode === k ? 'on' : ''}" style="flex:1">${l}</button>`).join('')}
    </div>
    <div class="muted" style="margin:14px 0 8px">عدد المرات</div>
    <div class="seg" style="width:100%;flex-wrap:wrap">
      ${counts.map(([k, l]) => `<button data-count="${k}" class="${settings.repeatCount === k ? 'on' : ''}" style="flex:1">${l}</button>`).join('')}
    </div>
    <div class="muted" style="margin:14px 0 8px">وقفة بين التكرارات</div>
    <div class="seg" style="width:100%">
      ${gaps.map(([k, l]) => `<button data-gap="${k}" class="${settings.gapMs === k ? 'on' : ''}" style="flex:1">${l}</button>`).join('')}
    </div>
    <div class="pager"><button class="btn block" id="repDone">تم</button></div>`);
  document.querySelectorAll('#sheetBody [data-mode]').forEach(b => {
    b.onclick = () => { settings.repeatMode = b.dataset.mode; saveSettings(); Player.repeatsDone = 0; repeatSheet(); updatePlayerChips(); };
  });
  document.querySelectorAll('#sheetBody [data-count]').forEach(b => {
    b.onclick = () => { settings.repeatCount = +b.dataset.count; saveSettings(); Player.repeatsDone = 0; repeatSheet(); updatePlayerChips(); };
  });
  document.querySelectorAll('#sheetBody [data-gap]').forEach(b => {
    b.onclick = () => { settings.gapMs = +b.dataset.gap; saveSettings(); repeatSheet(); };
  });
  document.getElementById('repDone').onclick = closeSheet;
}

function speedSheet() {
  const speeds = [0.75, 1, 1.25, 1.5];
  openSheet(`
    <h3>سرعة التلاوة</h3>
    <div class="seg" style="width:100%">
      ${speeds.map(v => `<button data-sp="${v}" class="${settings.speed === v ? 'on' : ''}" style="flex:1">${ar(String(v).replace('.', '٫'))}×</button>`).join('')}
    </div>`);
  document.querySelectorAll('#sheetBody [data-sp]').forEach(b => {
    b.onclick = () => {
      settings.speed = +b.dataset.sp; saveSettings();
      Player.setSpeed(settings.speed);
      updatePlayerChips();
      closeSheet();
    };
  });
}

document.addEventListener('DOMContentLoaded', boot);
