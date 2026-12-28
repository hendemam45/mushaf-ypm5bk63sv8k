/* ============================================================
   المصحف — الواجهات: التلاوات، الأذكار، الإعدادات
   ============================================================ */
'use strict';

async function loadTajweed() {
  if (DATA.tajweed) return DATA.tajweed;
  try {
    const r = await fetch('data/tajweed.json', { cache: 'force-cache' });
    DATA.tajweed = await r.json();
    DATA.tajweedMap = {};
    for (const t of DATA.tajweed) DATA.tajweedMap[t.s + ':' + t.a] = t.t;
  } catch (e) {
    DATA.tajweed = [];
    DATA.tajweedMap = {};
    toast('تعذّر تحميل نص التجويد.');
  }
  return DATA.tajweed;
}

/* ---------------- التلاوات ---------------- */
async function renderAudio() {
  const recs = DATA.reciters;
  view().innerHTML = `
    <div class="card">
      <div class="row"><strong>التلاوات</strong><span class="spacer"></span><span class="muted" id="storeInfo"></span></div>
      <div class="muted" style="margin-top:6px">نزّل تلاوة الشيخ مرة واحدة، تُحفظ على الجهاز وتعمل دون إنترنت. التنزيل يكمل من حيث توقّف.</div>
    </div>
    <div class="list" id="recList" style="margin-top:12px"></div>
    <div class="note" style="margin-top:12px" id="missNote"></div>`;

  const list = document.getElementById('recList');
  for (const r of recs) {
    const card = el(`<div class="reciter" id="rc-${r.id}" style="border-bottom:1px solid var(--line)">
      <div class="row">
        <div style="flex:1;min-width:0">
          <div class="rname">${esc(r.name)}</div>
          <div class="stat"><span data-s="size"></span><span data-s="state"></span></div>
        </div>
        <button class="btn sm" data-act="dl">تنزيل</button>
      </div>
      <div class="bar"><i></i></div>
      <div class="row" style="margin-top:10px;gap:8px">
        <button class="btn sm ghost" data-act="pick">اختيار القارئ</button>
        <button class="btn sm danger" data-act="del">مسح الصوت</button>
        <span class="spacer"></span>
        <span class="muted" data-s="pct"></span>
      </div>
    </div>`);
    list.appendChild(card);
    card.querySelector('[data-act="dl"]').onclick = () => startDownload(r.id);
    card.querySelector('[data-act="pick"]').onclick = () => {
      settings.reciter = r.id; saveSettings();
      Player.setReciter(r.id);
      updatePlayerChips();
      toast('تم اختيار ' + r.name + ' للتلاوة.');
      refreshAudioCards();
    };
    card.querySelector('[data-act="del"]').onclick = async () => {
      if (!confirm('مسح كل تلاوات ' + r.name + ' من الجهاز؟')) return;
      await deleteReciterAudio(r.id);
      toast('تم مسح التلاوات.');
      refreshAudioCards();
    };
  }

  const miss = recs.find(r => r.id === 'islam_sobhi');
  document.getElementById('missNote').textContent = miss
    ? 'المصحف ١١٤ سورة. تلاوة إسلام صبحي متاحة لـ١٠٩ منها فقط، والسور الخمس الناقصة (الصافات، الزمر، غافر، الجاثية، الطلاق) غير متاحة لهذا الشيخ في المصدر، وتظهر كذلك داخل التطبيق.'
    : '';

  await refreshAudioCards();
  const est = navigator.storage && navigator.storage.estimate ? await navigator.storage.estimate() : null;
  document.getElementById('storeInfo').textContent = est
    ? 'المستخدم من الجهاز: ' + fmtBytes(est.usage || 0)
    : '';
}

async function refreshAudioCards() {
  for (const r of DATA.reciters) {
    const card = document.getElementById('rc-' + r.id);
    if (!card) continue;
    const st = await audioStatus(r.id);
    const avail = Object.keys(r.files).filter(n => r.files[n]).length;
    const pct = avail ? Math.round((st.count / avail) * 100) : 0;
    const rTotal = r.total || Object.values(r.files || {}).reduce((x, y) => x + (y || 0), 0);
    card.querySelector('[data-s="size"]').textContent = 'الحجم: ' + fmtBytes(rTotal);
    card.querySelector('[data-s="state"]').textContent = st.count
      ? 'منزّل: ' + ar(st.count) + ' من ' + ar(avail) + ' سورة'
      : 'غير منزّل';
    card.querySelector('[data-s="pct"]').textContent = st.count ? ar(pct) + '٪' : '';
    card.querySelector('.bar > i').style.width = pct + '%';
    const dlBtn = card.querySelector('[data-act="dl"]');
    const isThis = Downloader.running && Downloader.reciter === r.id;
    dlBtn.textContent = isThis ? 'إيقاف مؤقت' : (st.count && st.count < avail ? 'استكمال التنزيل' : (st.count >= avail ? 'مكتمل' : 'تنزيل'));
    dlBtn.disabled = !isThis && st.count >= avail;
    if (Downloader.running && Downloader.reciter === r.id) {
      const done = Downloader.doneBytes + Downloader.currentBytes;
      const p = Downloader.totalBytes ? Math.round((done / Downloader.totalBytes) * 100) : 0;
      card.querySelector('.bar > i').style.width = p + '%';
      card.querySelector('[data-s="state"]').textContent =
        'جارٍ التنزيل: ' + ar(Downloader.doneCount) + ' من ' + ar(Downloader.totalCount) +
        ' · ' + fmtBytes(done) + ' من ' + fmtBytes(Downloader.totalBytes);
      card.querySelector('[data-s="pct"]').textContent = ar(p) + '٪';
    }
  }
}

async function startDownload(reciterId) {
  if (Downloader.running && Downloader.reciter === reciterId) {
    Downloader.pause();
    toast('تم الإيقاف المؤقت. يمكنك الاستكمال في أي وقت.');
    refreshAudioCards();
    return;
  }
  if (Downloader.running) {
    toast('هناك تنزيل آخر جارٍ. أوقفه أولاً.');
    return;
  }
  toast('بدأ التنزيل…');
  Downloader.onTick = () => { refreshAudioCards(); };
  Downloader.start(reciterId).then(() => refreshAudioCards());
  setTimeout(refreshAudioCards, 300);
}

/* ---------------- الأذكار ---------------- */
function renderAdhkar() {
  if (!DATA.adhkar.length) {
    view().innerHTML = '<div class="card"><div class="muted">جارٍ تحميل الأذكار…</div></div>';
    loadAdhkar().then(a => { if (a && /^#\/adhkar\/?$/.test(location.hash || '#/adhkar')) renderAdhkar(); });
    return;
  }
  view().innerHTML = `
    <div class="card">
      <strong>الأذكار</strong>
      <div class="muted" style="margin-top:6px">أذكار الصباح والمساء وأذكار اليوم من حصن المسلم. اضغط الذكر لتسجيل إتمامه.</div>
    </div>
    <div class="list" style="margin-top:12px">
      ${DATA.adhkar.map((c, i) => `
        <button class="list-item" data-go="#/adhkar/${i}">
          <span class="num-badge">${ar(i + 1)}</span>
          <span class="li-main">
            <span class="li-title">${esc(c.title)}</span>
            <span class="li-sub">${ar(c.items.length)} ذكر</span>
          </span>
          <svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
        </button>`).join('')}
    </div>`;
}

function renderAdhkarDetail(idx) {
  if (!DATA.adhkar.length) {
    view().innerHTML = '<div class="card"><div class="muted">جارٍ تحميل الأذكار…</div></div>';
    loadAdhkar().then(a => { if (a && location.hash === `#/adhkar/${idx}`) renderAdhkarDetail(idx); });
    return;
  }
  const c = DATA.adhkar[+idx];
  if (!c) { location.hash = '#/adhkar'; return; }
  const prog = settings.adhkarProgress || {};
  view().innerHTML = `
    <div class="section-title">${esc(c.title)}</div>
    <div class="card" style="padding:0">
      ${c.items.map((it, i) => {
        const key = c.id + ':' + i;
        const done = prog[key] || 0;
        const total = it.r > 1 ? it.r : 1;
        const finished = done >= total;
        return `<div class="dhikr">
          <div class="dhikr-text">${esc(it.t)}</div>
          <div class="dhikr-foot">
            <button class="count-btn ${finished ? 'done' : ''}" data-k="${key}" data-t="${total}">
              ${finished ? 'تم' : (total > 1 ? ar(done) + ' / ' + ar(total) : 'تسبيح')}
            </button>
            ${total > 1 ? `<span class="muted">يُقال ${ar(total)} مرات</span>` : ''}
            <span class="spacer"></span>
            <button class="chip-btn" data-reset="${key}">تصفير</button>
          </div>
        </div>`;
      }).join('')}
    </div>
    <div class="pager"><button class="btn ghost block" id="adBack">رجوع إلى الأذكار</button></div>`;

  document.getElementById('adBack').onclick = () => { location.hash = '#/adhkar'; };
  view().querySelectorAll('.count-btn').forEach(b => {
    b.onclick = () => {
      const k = b.dataset.k, t = +b.dataset.t;
      const p = settings.adhkarProgress || {};
      const cur = p[k] || 0;
      p[k] = cur >= t ? 0 : cur + 1;
      settings.adhkarProgress = p; saveSettings();
      renderAdhkarDetail(idx);
    };
  });
  view().querySelectorAll('[data-reset]').forEach(b => {
    b.onclick = () => {
      const p = settings.adhkarProgress || {};
      delete p[b.dataset.reset];
      settings.adhkarProgress = p; saveSettings();
      renderAdhkarDetail(idx);
    };
  });
}

/* ---------------- تنزيل التفسير للاستخدام دون إنترنت ---------------- */
async function prefetchTafsir(onTick) {
  const total = 114;
  let done = 0;
  for (let n = 1; n <= total; n++) {
    try {
      const r = await fetch(`data/tafsir/${pad3(n)}.json`, { cache: 'force-cache' });
      if (r.ok) await r.json();
    } catch (e) { /* نتخطى ونكمل */ }
    done++;
    if (onTick) onTick(done, total);
  }
  try { localStorage.setItem('mushaf.tafsirCached', '1'); } catch (e) {}
  return done;
}

/* ---------------- الإعدادات ---------------- */
async function renderSettings() {
  const recName = (DATA.reciters.find(r => r.id === settings.reciter) || {}).name || '';
  const used = '—';   // يُحدَّث بعد الرسم حتى لا تتأخر الشاشة

  view().innerHTML = `
    <div class="card" style="padding:0">
      <div class="setting">
        <span class="sname">حجم خط المصحف</span>
        <div class="stepper">
          <button id="sMinus">−</button><span id="sSize">${ar(settings.fontSize)}</span><button id="sPlus">+</button>
        </div>
      </div>
      <div class="setting">
        <span class="sname">ألوان التجويد</span>
        <button class="switch ${settings.tajweed ? 'on' : ''}" id="swTajweed" role="switch" aria-checked="${settings.tajweed ? 'true' : 'false'}" aria-label="ألوان التجويد"><i></i></button>
      </div>
      <div class="setting">
        <span class="sname">عرض الصفحة</span>
        <div class="seg">
          <button id="rmPage" class="${settings.readerMode === 'page' ? 'on' : ''}">صفحة</button>
          <button id="rmAyah" class="${settings.readerMode === 'ayah' ? 'on' : ''}">آية آية</button>
        </div>
      </div>
      <div class="setting">
        <span class="sname">التفسير الافتراضي</span>
        <div class="seg">
          <button id="tmAyah" class="${settings.tafsirMode === 'ayah' ? 'on' : ''}">آية</button>
          <button id="tmPage" class="${settings.tafsirMode === 'page' ? 'on' : ''}">صفحة</button>
        </div>
      </div>
      <div class="setting">
        <span class="sname">القارئ</span>
        <span class="muted">${esc(recName)}</span>
      </div>
      <div class="setting">
        <span class="sname">التفسير دون إنترنت<span class="muted" id="tafsirState" style="display:block;font-weight:400"></span></span>
        <button class="btn sm" id="dlTafsir">تنزيل</button>
      </div>
      <div class="setting">
        <span class="sname">المساحة المستخدمة للصوت</span>
        <span class="muted" id="usedSpace">${used}</span>
      </div>
    </div>

    <div class="section-title">المصادر</div>
    <div class="list">
      <button class="list-item" data-go="#/sources">
        <span class="li-main"><span class="li-title">مصادر النص والتفسير والتلاوات</span>
        <span class="li-sub">تنزيل، تفسير ابن كثير، mp3quran، حصن المسلم</span></span>
        <svg class="chev" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2"/></svg>
      </button>
    </div>

    <div class="section-title">عن التطبيق</div>
    <div class="card">
      <div class="row"><span>الإصدار</span><span class="spacer"></span><span class="muted">${APP_VERSION}</span></div>
      <div class="muted" style="margin-top:8px">النص القرآني والأذكار يعملان دون إنترنت مباشرة. التلاوات الصوتية تحتاج تنزيل السور التي تريد سماعها أوفلاين. التفسير يحتاج تنزيل ملفاته مرة واحدة (نحو ١٥ ميجا) من داخل شاشة التفسير أو من هنا، وبعدها يعمل دون إنترنت.</div>
      <div class="muted" style="margin-top:10px">التلاوات الصوتية من mp3quran.net، وتلاوة عبد الباسط عبد الصمد من quranicaudio.com. تُطلب من المصدر مباشرةً ولا يعيد التطبيق نشرها ولا يبيعها.</div>
    </div>`;

  const setSize = (v) => {
    settings.fontSize = Math.max(18, Math.min(42, v)); saveSettings();
    document.getElementById('sSize').textContent = ar(settings.fontSize);
    document.documentElement.style.setProperty('--qsize', settings.fontSize + 'px');
  };
  audioStatus(settings.reciter).then(st => {
    const el = document.getElementById('usedSpace');
    if (el) el.textContent = fmtBytes(st.bytes) + ' (' + ar(st.count) + ' سورة)';
  }).catch(() => {});

  document.getElementById('sMinus').onclick = () => setSize(settings.fontSize - 2);
  document.getElementById('sPlus').onclick = () => setSize(settings.fontSize + 2);
  document.getElementById('swTajweed').onclick = async () => {
    settings.tajweed = !settings.tajweed; saveSettings();
    const sw = document.getElementById('swTajweed');
    sw.classList.toggle('on', settings.tajweed);
    sw.setAttribute('aria-checked', settings.tajweed ? 'true' : 'false');
    if (settings.tajweed) await loadTajweed();
  };
  document.getElementById('rmPage').onclick = () => { settings.readerMode = 'page'; saveSettings(); renderSettings(); };
  document.getElementById('rmAyah').onclick = () => { settings.readerMode = 'ayah'; saveSettings(); renderSettings(); };
  document.getElementById('tmAyah').onclick = () => { settings.tafsirMode = 'ayah'; saveSettings(); renderSettings(); };
  document.getElementById('tmPage').onclick = () => { settings.tafsirMode = 'page'; saveSettings(); renderSettings(); };

  const tState = document.getElementById('tafsirState');
  const tBtn = document.getElementById('dlTafsir');
  const cached = (() => { try { return localStorage.getItem('mushaf.tafsirCached') === '1'; } catch (e) { return false; } })();
  if (location.protocol === 'file:') {
    tState.textContent = 'محفوظ داخل التطبيق';
    tBtn.hidden = true;
  } else if (cached) {
    tState.textContent = 'محفوظ على الجهاز';
    tBtn.textContent = 'تحديث';
  }
  tBtn.onclick = async () => {
    if (!confirm('تنزيل التفسير كامل للاستخدام دون إنترنت (نحو ١٥ ميجا)؟')) return;
    tBtn.disabled = true;
    const r = await prefetchTafsir((d, t) => { tState.textContent = 'جارٍ التنزيل: ' + ar(d) + ' من ' + ar(t); });
    tState.textContent = 'محفوظ على الجهاز';
    tBtn.disabled = false;
    tBtn.textContent = 'تحديث';
    toast('تم حفظ التفسير على الجهاز.');
  };
}

function renderSources() {
  view().innerHTML = `
    <div class="section-title">المصادر والتراخيص</div>
    <div class="card">
      <strong>نص المصحف</strong>
      <div class="muted" style="margin-top:6px;line-height:1.9">
        النص العثماني لمصحف المدينة النبوية، رواية حفص عن عاصم، من مشروع تنزيل (tanzil.net).
        يُستخدم النص كما هو دون تغيير، مع الإشارة إلى المصدر.
      </div>
    </div>
    <div class="card">
      <strong>علامات التجويد</strong>
      <div class="muted" style="margin-top:6px">تنسيق تجويد النص العثماني كما هو منشور على quran.com.</div>
    </div>
    <div class="card">
      <strong>التفسير</strong>
      <div class="muted" style="margin-top:6px">تفسير ابن كثير، مادةً نصيةً لكل آية، كما هي منشورة على quran.com.</div>
    </div>
    <div class="card">
      <strong>التلاوات</strong>
      <div class="muted" style="margin-top:6px">ملفات التلاوات الصوتية من mp3quran.net، وتوقيتات الآيات من الواجهة نفسها.</div>
    </div>
    <div class="card">
      <strong>الأذكار</strong>
      <div class="muted" style="margin-top:6px">أذكار حصن المسلم كما هي منشورة على hisnmuslim.com.</div>
    </div>
    <div class="card">
      <strong>بيانات التجويد والتفسير</strong>
      <div class="muted" style="margin-top:6px;line-height:1.9">
        Quran data provided by Quran Foundation (quran.com).
        تُعرض هنا داخل التطبيق فقط كما وردت، دون بيع أو إعادة توزيع كبيانات.
      </div>
    </div>
    <div class="card">
      <strong>الخط</strong>
      <div class="muted" style="margin-top:6px">Scheherazade New، برخصة SIL Open Font License 1.1 (نص الرخصة في fonts/OFL.txt).</div>
    </div>
    <div class="card">
      <strong>تنبيه</strong>
      <div class="muted" style="margin-top:6px">التطبيق غير تابع لأي من المصادر المذكورة، ولا يعدّل النص ولا ملفات التلاوة.</div>
    </div>`;
}
