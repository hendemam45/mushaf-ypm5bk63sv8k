/* ============================================================
   المصحف — أدوات عامة، تخزين، حالة
   ============================================================ */
'use strict';

const APP_VERSION = '١٫٠';

const AR_DIGITS = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
function ar(n) {
  return String(n).replace(/[0-9]/g, d => AR_DIGITS[+d]);
}
function pad3(n) { return String(n).padStart(3, '0'); }
function fmtBytes(b) {
  if (!b) return '٠ ميجا';
  const mb = b / 1048576;
  if (mb >= 1024) return ar((mb / 1024).toFixed(2).replace('.', '٫')) + ' جيجا';
  if (mb >= 100) return ar(Math.round(mb)) + ' ميجا';
  return ar(mb.toFixed(1).replace('.', '٫')) + ' ميجا';
}
function fmtTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60), s = Math.floor(sec % 60);
  return ar(m) + ':' + ar(String(s).padStart(2, '0'));
}
function esc(s) {
  return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function normAr(s) {
  return String(s)
    .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}
function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/* ---------------- التخزين: إعدادات + تقدّم ---------------- */
const LS_KEY = 'mushaf.settings.v1';
const defaultSettings = {
  fontSize: 24,
  tajweed: false,
  readerMode: 'page',
  tafsirMode: 'ayah',
  reciter: 'abdullah_kamel',
  repeatMode: 'ayah',
  repeatCount: 3,
  gapMs: 1200,
  speed: 1,
  lastRead: null,          // {s,a,p}
  bookmarks: [],           // [{s,a}]
  adhkarProgress: {},      // {"27:0": 3}
  downloadedReciter: null
};
let settings = Object.assign({}, defaultSettings);

function loadSettings() {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) settings = Object.assign({}, defaultSettings, JSON.parse(raw));
  } catch (e) { /* تجاهل */ }
  return settings;
}
function saveSettings() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) { /* تجاهل */ }
}

/* ---------------- IndexedDB للصوت ---------------- */
const DB_NAME = 'mushaf-audio';
const DB_STORE = 'files';
let _db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (_db) return resolve(_db);
    if (!('indexedDB' in window)) return reject(new Error('no-idb'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
    };
    req.onsuccess = () => { _db = req.result; resolve(_db); };
    req.onerror = () => reject(req.error);
  });
}
function idbReq(mode, fn) {
  return openDB().then(db => new Promise((resolve, reject) => {
    const tx = db.transaction(DB_STORE, mode);
    const store = tx.objectStore(DB_STORE);
    let out;
    const r = fn(store);
    if (r) r.onsuccess = () => { out = r.result; };
    tx.oncomplete = () => resolve(out);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}
const audioKey = (rec, n) => rec + ':' + pad3(n);
const audioGet = (rec, n) => idbReq('readonly', s => s.get(audioKey(rec, n)));
const audioPut = (rec, n, blob) => idbReq('readwrite', s => s.put(blob, audioKey(rec, n)));
const audioDel = (rec, n) => idbReq('readwrite', s => s.delete(audioKey(rec, n)));
const audioKeys = () => idbReq('readonly', s => s.getAllKeys());

async function audioStatus(reciter) {
  let keys = [];
  try { keys = await audioKeys(); } catch (e) { keys = []; }
  const set = new Set(keys.filter(k => k.startsWith(reciter + ':')).map(k => +k.split(':')[1]));
  let bytes = 0;
  const files = (DATA.reciters.find(r => r.id === reciter) || { files: {} }).files || {};
  set.forEach(n => { bytes += files[n] || 0; });
  return { count: set.size, bytes, set };
}

/* ---------------- الحالة العامة ---------------- */
const DATA = {
  surahs: [],
  ayahs: [],
  bySurah: {},
  byPage: {},
  byKey: {},
  reciters: [],
  adhkar: [],
  tajweed: null
};

function indexData() {
  DATA.bySurah = {};
  DATA.byPage = {};
  DATA.byKey = {};
  for (const v of DATA.ayahs) {
    (DATA.bySurah[v.s] = DATA.bySurah[v.s] || []).push(v);
    (DATA.byPage[v.p] = DATA.byPage[v.p] || []).push(v);
    DATA.byKey[v.s + ':' + v.a] = v;
  }
}

function surahName(n) {
  const s = DATA.surahs.find(x => x.n === n);
  return s ? s.name : '';
}

/* ---------------- واجهة مساعدة ---------------- */
let toastTimer = null;
function toast(msg, ms) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2600);
}
function busy(on, text) {
  const l = document.getElementById('loading');
  document.getElementById('loadingText').textContent = text || 'جارٍ التحميل…';
  l.hidden = !on;
}
function openSheet(html) {
  const w = document.getElementById('sheetWrap');
  document.getElementById('sheetBody').innerHTML = html;
  w.hidden = false;
}
function closeSheet() {
  document.getElementById('sheetWrap').hidden = true;
}
