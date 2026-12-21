/* ============================================================
   المصحف — مشغل الصوت + مدير التحميل
   ============================================================ */
'use strict';

const Player = {
  audio: null,
  reciter: null,
  surah: 1,
  ayah: 1,
  timings: null,
  url: null,
  playing: false,
  repeatsDone: 0,
  gapTimer: null,
  loadedKey: null,
  onTick: null,      // callback من الواجهة

  init() {
    this.audio = new Audio();
    this.audio.preload = 'auto';
    this.audio.addEventListener('timeupdate', () => this._onTime());
    this.audio.addEventListener('ended', () => this._onUnitEnd(true));
    this.audio.addEventListener('play', () => { this.playing = true; this._emit(); });
    this.audio.addEventListener('pause', () => { this.playing = false; this._emit(); });
    this.audio.addEventListener('error', () => {
      if (this.audio.src) toast('تعذّر تشغيل التلاوة. أعد تنزيلها من صفحة التلاوات.');
    });
    this.audio.playbackRate = settings.speed || 1;
  },

  _emit() {
    if (typeof this.onTick === 'function') this.onTick(this);
  },

  async setReciter(id) {
    if (this.reciter === id) return;
    const wasPlaying = this.audio && !this.audio.paused;
    const s = this.surah, a = this.ayah;
    this.reciter = id;
    this.loadedKey = null;
    this.timings = null;
    this.audio.pause();
    this.audio.removeAttribute('src');
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    // لو كان في تلاوة شغالة: نكمل بنفس السورة والآية بالقارئ الجديد
    if (wasPlaying && s) {
      const ok = await this.load(s, a);
      if (ok) this.playAyah(s, a);
    }
  },

  async _loadTimings(s, a) {
    const rec = this.reciter;
    const key = rec + ':' + s;
    if (this._tKey === key && this.timings) return this.timings;
    try {
      const r = await fetch(`data/timings/${rec}/${pad3(s)}.json`, { cache: 'force-cache' });
      if (!r.ok) throw new Error('timings');
      this.timings = await r.json();
    } catch (e) {
      this.timings = null;
    }
    this._tKey = key;
    return this.timings;
  },

  async load(surah, ayah) {
    if (!this.reciter) this.reciter = settings.reciter;
    this.surah = surah;
    this.ayah = ayah || 1;
    const blob = await audioGet(this.reciter, surah);
    const key = this.reciter + ':' + surah;
    if (this.loadedKey !== key) {
      if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
      if (blob) {
        this.url = URL.createObjectURL(blob);
        this.audio.src = this.url;
      } else {
        // لا توجد نسخة منزّلة: نبثّ من المصدر مباشرة
        const rec = (DATA.reciters || []).find(r => r.id === this.reciter);
        if (!rec || !rec.files || !rec.files[surah]) return false;
        const n = String(surah).padStart(rec.pad || 3, '0');
        this.audio.src = rec.server + n + '.mp3';
      }
      this.loadedKey = key;
    }
    await this._loadTimings(surah);
    this._warned = false;
    return true;
  },

  ayahRange(a) {
    const t = this.timings;
    if (!t || !t[a - 1]) return null;
    return [t[a - 1][0] / 1000, t[a - 1][1] / 1000];
  },

  async playAyah(surah, ayah) {
    const ok = await this.load(surah, ayah);
    if (!ok) {
      toast('تلاوة هذه السورة غير متاحة لهذا الشيخ في المصدر.');
      return false;
    }
    const r = this.ayahRange(ayah);
    if (r) this.audio.currentTime = Math.max(0, r[0] - 0.08);
    else if (!this.timings) {
      this.audio.currentTime = 0;
      if (!this._warned) {
        this._warned = true;
        toast('توقيتات الآيات غير متاحة لهذا الشيخ في هذه السورة، فتعمل السورة كاملة.');
      }
    }
    this.repeatsDone = 0;
    try { await this.audio.play(); }
    catch (e) { toast('اضغط زر التشغيل للاستماع.'); this._emit(); return true; }
    this._emit();
    return true;
  },

  toggle() {
    if (!this.audio.src) {
      this.playAyah(this.surah, this.ayah);
      return;
    }
    if (this.audio.paused) this.audio.play().catch(() => {});
    else this.audio.pause();
  },

  stop() {
    this.audio.pause();
    if (this.gapTimer) { clearTimeout(this.gapTimer); this.gapTimer = null; }
    this.audio.removeAttribute('src');
    this.loadedKey = null;
    if (this.url) { URL.revokeObjectURL(this.url); this.url = null; }
    this._emit();
  },

  setSpeed(v) {
    this.speed = v;
    this.audio.playbackRate = v;
  },

  /* ---------- حدود الوحدة المكرّرة ---------- */
  unitRange() {
    const mode = settings.repeatMode;
    if (mode === 'surah' || mode === 'all') {
      const dur = this.audio.duration;
      if (!dur || !isFinite(dur)) return null;
      return [0, dur];
    }
    if (mode === 'ayah') return this.ayahRange(this.ayah);
    if (mode === 'page') {
      const v = DATA.byKey[this.surah + ':' + this.ayah];
      if (!v) return null;
      const page = DATA.byPage[v.p] || [];
      if (!page.length) return null;
      const first = page[0], last = page[page.length - 1];
      if (first.s !== this.surah || last.s !== this.surah) return null;
      const a = this.ayahRange(first.a), b = this.ayahRange(last.a);
      if (!a || !b) return null;
      return [a[0], b[1]];
    }
    return null; // السورة أو المصحف: الملف كامل
  },

  duration() {
    const d = this.audio && this.audio.duration;
    if (isFinite(d) && d > 0) return d;
    const rec = (DATA.reciters || []).find(r => r.id === this.reciter);
    const bytes = rec && rec.files ? rec.files[this.surah] : 0;
    return bytes ? bytes / 16000 : 0; // تقدير ~١٢٨ كيلوبت/ث لما المتصفح ما يعرفش المدة
  },

  _onTime() {
    const t = this.audio.currentTime;
    const dur = this.duration();
    const bar = document.getElementById('plProgress');
    if (bar) bar.style.width = dur ? Math.min(100, (t / dur) * 100) + '%' : '0%';

    // الآية الحالية
    if (this.timings) {
      const ms = t * 1000;
      let idx = this.ayah;
      for (let i = 0; i < this.timings.length; i++) {
        const seg = this.timings[i];
        if (seg && ms >= seg[0] && ms < seg[1]) { idx = i + 1; break; }
      }
      if (idx !== this.ayah) {
        this.ayah = idx;
        this._emit();
      }
    }
    // تحديث العدّاد باستمرار — مستقل تمامًا عن وجود توقيتات الآيات
    const now = Date.now();
    if (!this._lastEmit || now - this._lastEmit > 400) {
      this._lastEmit = now;
      this._emit();
    }

    // نهاية الوحدة (للصفحة والسورة عند التكرار)
    const unit = this.unitRange();
    if (unit && t >= unit[1] - 0.12 && !this.audio.paused) {
      this._onUnitEnd(false);
    }
  },

  _onUnitEnd(natural) {
    this.audio.pause();
    const mode = settings.repeatMode;
    const count = settings.repeatCount === 0 ? Infinity : settings.repeatCount;
    const unit = this.unitRange();

    if (unit && (count === Infinity || this.repeatsDone + 1 < count)) {
      this.repeatsDone++;
      const gap = settings.gapMs || 0;
      this.gapTimer = setTimeout(() => {
        this.audio.currentTime = Math.max(0, unit[0] - 0.05);
        this.audio.play().catch(() => {});
      }, gap);
      this._emit();
      return;
    }
    this.repeatsDone = 0;
    this._advance();
  },

  async _advance() {
    const mode = settings.repeatMode;
    if (mode === 'ayah' || mode === 'page') {
      const v = DATA.byKey[this.surah + ':' + this.ayah];
      const list = mode === 'ayah' ? (DATA.bySurah[this.surah] || []) : (DATA.byPage[(v || {}).p] || []);
      if (!list.length) return;
      const pos = list.findIndex(x => x.a === this.ayah && x.s === this.surah);
      const next = list[pos + 1];
      if (next && next.s === this.surah) {
        await this.playAyah(next.s, next.a);
        return;
      }
      // نهاية السورة/الصفحة
      if (mode === 'page' && next && next.s !== this.surah) {
        const ok = await this.load(next.s, next.a);
        if (ok) { await this.playAyah(next.s, next.a); return; }
        this._emit();
        return;
      }
      this._emit();
      return;
    }
    // سورة أو مصحف كامل
    const nextSurah = this.surah >= 114 ? 1 : this.surah + 1;
    const ok = await this.load(nextSurah, 1);
    if (!ok) {
      toast('السورة التالية غير منزّلة. نزّل باقي التلاوات للمتابعة.');
      this._emit();
      return;
    }
    await this.playAyah(nextSurah, 1);
  },

  async nextAyah() {
    const list = DATA.bySurah[this.surah] || [];
    const pos = list.findIndex(x => x.a === this.ayah);
    const next = list[pos + 1];
    if (next) return this.playAyah(this.surah, next.a);
    if (this.surah < 114) return this.playAyah(this.surah + 1, 1);
  },

  async prevAyah() {
    const list = DATA.bySurah[this.surah] || [];
    const pos = list.findIndex(x => x.a === this.ayah);
    const prev = list[pos - 1];
    if (prev) return this.playAyah(this.surah, prev.a);
    if (this.surah > 1) {
      const pl = DATA.bySurah[this.surah - 1] || [];
      return this.playAyah(this.surah - 1, pl.length ? pl[pl.length - 1].a : 1);
    }
  }
};

/* ============================================================
   مدير تنزيل التلاوات
   ============================================================ */
const Downloader = {
  running: false,
  paused: false,
  reciter: null,
  queue: [],
  index: 0,
  currentBytes: 0,
  currentTotal: 0,
  doneBytes: 0,
  totalBytes: 0,
  doneCount: 0,
  totalCount: 0,
  onTick: null,

  _emit() { if (typeof this.onTick === 'function') this.onTick(this); },

  async start(reciterId) {
    if (this.running) { this.paused = false; return; }
    const rec = DATA.reciters.find(r => r.id === reciterId);
    if (!rec) return;
    this.reciter = reciterId;
    let have = new Set();
    try { have = (await audioStatus(reciterId)).set; } catch (e) { have = new Set(); }

    const avail = [];
    for (let n = 1; n <= 114; n++) if (rec.files[n]) avail.push(n);
    this.queue = avail.filter(n => !have.has(n));
    this.totalCount = avail.length;
    this.doneCount = avail.length - this.queue.length;
    this.totalBytes = avail.reduce((s, n) => s + rec.files[n], 0);
    this.doneBytes = avail.filter(n => have.has(n)).reduce((s, n) => s + rec.files[n], 0);
    this.index = 0;
    this.paused = false;
    this.running = true;
    this._emit();
    await this._run();
  },

  pause() { this.paused = true; this._emit(); },

  async one(reciterId, surah) {
    const rec = DATA.reciters.find(r => r.id === reciterId);
    if (!rec || !rec.files || !rec.files[surah]) throw new Error('unavailable');
    this.reciter = reciterId;
    this.running = true;
    this._emit();
    try {
      await this._one(reciterId, surah);
    } finally {
      this.running = false;
      this.currentBytes = this.currentTotal = 0;
      this._emit();
    }
  },

  async _run() {
    while (this.index < this.queue.length) {
      if (this.paused) { this.running = false; this._emit(); return; }
      const n = this.queue[this.index];
      try {
        await this._one(this.reciter, n);
        this.doneCount++;
        this.doneBytes += (DATA.reciters.find(r => r.id === this.reciter).files[n] || 0);
      } catch (e) {
        // نحاول مرة تانية، وبعدها نتخطى مع إبقاء الباقي
        try {
          await this._one(this.reciter, n);
          this.doneCount++;
        } catch (e2) {
          console.warn('download failed', n);
        }
      }
      this.index++;
      this._emit();
    }
    this.running = false;
    this.currentBytes = this.currentTotal = 0;
    this._emit();
    toast('تم تنزيل التلاوات وحفظها على الجهاز.');
  },

  async _one(reciterId, n) {
    const rec = DATA.reciters.find(r => r.id === reciterId);
    const name = rec.pad === 0 ? String(n) : pad3(n);
    const url = rec.server + name + '.mp3';
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) throw new Error('http ' + res.status);
    const total = +(res.headers.get('content-length') || rec.files[n] || 0);
    this.currentTotal = total;
    this.currentBytes = 0;
    this._emit();

    const reader = res.body.getReader();
    const chunks = [];
    let got = 0, lastEmit = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      got += value.length;
      this.currentBytes = got;
      const now = Date.now();
      if (now - lastEmit > 200) { lastEmit = now; this._emit(); }
      if (this.paused) {
        try { reader.cancel(); } catch (e) {}
        throw new Error('paused');
      }
    }
    const blob = new Blob(chunks, { type: 'audio/mpeg' });
    await audioPut(reciterId, n, blob);
  }
};

async function deleteReciterAudio(reciterId) {
  const st = await audioStatus(reciterId);
  for (const n of st.set) await audioDel(reciterId, n);
  return st.set.size;
}
