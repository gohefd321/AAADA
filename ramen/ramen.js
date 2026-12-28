'use strict';
const RM_CLOCK=[0,180000,390000,570000,600000];
const RM_FINALE=[0,0.03,0.72,0.80,1];
const RM = (() => {
  const CLOCK = RM_CLOCK;
  const FINALE = RM_FINALE;
  const FIN_PHASES = ['clean','arrive','scream','black'];
  const DONGGYUN = { seat: 1, day: 2, frac: 0.30, order: ['noodle','soup','onion'] };
  const PATIENCE = { 1: 45000, 2: 40000, 3: 34000 };
  function pairTimes(start, pairs, gap, off) { const a = []; for (let i = 0; i < pairs; i++) { a.push(start + i * gap); a.push(start + i * gap + off); } return a; }
  const ARR = { 1: pairTimes(4000, 7, 12000, 1800), 2: pairTimes(183000, 8, 11000, 1500), 3: pairTimes(393000, 8, 10000, 1500) };
  const DAY_FRACS = {};
  for (const d of [1, 2, 3]) { const s = CLOCK[d - 1], e = CLOCK[d]; DAY_FRACS[d] = ARR[d].map(t => (t - s) / (e - s)); }
  const RECIPE = ['noodle', 'soup', 'onion'];
  const WEIRD = ['ph_hand', 'ph_liver', 'ph_brain', 'ph_heart'];
  const ALL_ING = ['noodle', 'soup', 'onion', 'egg'].concat(WEIRD);
  const HORROR = ['icon_flicker','patience_jump','face_warp','wrong_sprite','backdrop_guest','screen_tear','crt_flash','memory_tiles','timer_race','music_warp','steam_hand','all_stare','vanish','censored'];
  const DAY2_POOL = [0, 1, 2, 3, 5, 6, 9, 10, 12];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  function dayAt(t) { if (t < CLOCK[0] || t >= CLOCK[4]) return 0; if (t < CLOCK[1]) return 1; if (t < CLOCK[2]) return 2; if (t < CLOCK[3]) return 3; return 0; }
  function stageAt(t) { if (t < CLOCK[3]) return 'play'; if (t < CLOCK[4]) return 'finale'; return 'done'; }
  function corruptAt(t) {
    if (t <= CLOCK[1]) return 0;
    if (t < CLOCK[2]) return 0.06 + 0.06 * (t - CLOCK[1]) / (CLOCK[2] - CLOCK[1]);
    if (t <= 480000) return 0.55 + 0.25 * (t - CLOCK[2]) / (480000 - CLOCK[2]);
    if (t <= CLOCK[3]) return 0.80 + 0.20 * (t - 480000) / (CLOCK[3] - 480000);
    return 1;
  }
  function patienceMult(t) { return 1 + 0.8 * clamp((t - CLOCK[1]) / (CLOCK[3] - CLOCK[1])); }
  function musicRate(t) { return Math.min(2.4, 1 + 1.4 * corruptAt(t)); }
  function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function makeOrder(seed) { const r = mulberry(seed); const items = RECIPE.slice(); if (r() < 0.5) items.push('egg'); return { items }; }
  function makeWeirdOrder(seed) {
    const r = mulberry((seed ^ 0x9E3779B9) >>> 0);
    const n = r() < 0.45 ? 2 : 3;
    const pool = WEIRD.slice(), items = [];
    for (let i = 0; i < n; i++) { const j = Math.floor(r() * pool.length); items.push(pool[j]); pool.splice(j, 1); }
    return { items };
  }
  function serviceResult(order, pot) {
    const want = new Set(order.items), have = new Set();
    for (const x of ALL_ING) if (pot[x]) have.add(x);
    for (const x of want) if (!have.has(x)) return 'missing';
    for (const x of have) if (!want.has(x)) return 'extra';
    return 'ok';
  }
  function arrivals(day) { const s = CLOCK[day - 1], e = CLOCK[day]; return DAY_FRACS[day].map(f => Math.round(s + (e - s) * f)); }
  function nextEvent(t) {
    const c = corruptAt(t), base = Math.max(CLOCK[1] + 2500, Math.ceil(t / 1000) * 1000);
    const step = 8200 - 6600 * c;
    const k = Math.ceil(base / step);
    let tt = Math.ceil((k * step) / 50) * 50;
    if (tt <= t) tt += Math.ceil(step / 50) * 50;
    const h = Math.floor(mulberry(tt + 7)() * 1e9);
    const pool = dayAt(tt) === 2 ? DAY2_POOL : HORROR.map((_, i) => i);
    return { t: Math.max(t + 1, tt), id: HORROR[pool[h % pool.length]] };
  }
  function donngyunArrival() { return Math.round(CLOCK[1] + DONGGYUN.frac * (CLOCK[2] - CLOCK[1])); }
  function finalePhase(t) {
    const f = (t - CLOCK[3]) / (CLOCK[4] - CLOCK[3]);
    if (f <= 0 || f >= 1) return { id: 'none', f: Math.max(0, Math.min(1, f)), k: 0 };
    let i = 0; while (i < FINALE.length - 2 && f >= FINALE[i + 1]) i++;
    return { id: FIN_PHASES[i], f, k: (f - FINALE[i]) / (FINALE[i + 1] - FINALE[i]) };
  }
  return { CLOCK, FINALE, FIN_PHASES, DONGGYUN, PATIENCE, DAY_FRACS, RECIPE, WEIRD, ALL_ING, HORROR, DAY2_POOL,
           dayAt, stageAt, corruptAt, patienceMult, musicRate, makeOrder, makeWeirdOrder, serviceResult,
           arrivals, nextEvent, donngyunArrival, finalePhase };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = RM;

if (typeof document !== 'undefined') (function () {
  'use strict';
  var EMBED = false;
  try { EMBED = new URLSearchParams(location.search).has('embed'); } catch (e) {}
  var cv = document.getElementById('rmc');
  if (!cv) return;
  var g = cv.getContext('2d');
  var CW = 960, CH = 540, DPR = 1;
  var reduced = false;
  try { reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var ICON_NAMES = ['noodle','soup','onion','egg','kettle','pot','bowl','coin','heart','glyph_eye','glyph_teeth','glyph_hair','glyph_hand'];
  var SFX_NAMES = ['chime','pour','boil','clack','coin','heartbeat','riser','tape_stop','glitch','impact','hiss','scream','scream2','clash','clash2'];
  var ICON_PHOTOS = ['ph_hand','ph_liver','ph_brain','ph_heart'];
  var DAY_TEXT = ['', '1일차', '2일차', '3일차'];
  var TITLE = '동균의 라면가게';
  var NAME_TAG = '동균';
  var WON = '₩';
  var C = { cream:'#fff1dc', pink:'#ffd3c2', wood:'#b46a3c', woodDark:'#7a4426', ink:'#4a2c1a', teal:'#67b8a8',
            red:'#e0553f', green:'#5fae5a', yellow:'#f4c34f', white:'#fffaf0', blue:'#8ecae6' };
  var FACE_PRESETS = [
    { skin:'#f6d2b8', hair:'#3a2a1e', style:0, shirt:'#e57b6a' },
    { skin:'#f1c9a5', hair:'#221a14', style:1, shirt:'#7fb069' },
    { skin:'#e8b98f', hair:'#5b3a24', style:2, shirt:'#6d9dc5' },
    { skin:'#f8dcc4', hair:'#1c1713', style:3, shirt:'#c58fc9' },
    { skin:'#d9a97c', hair:'#2b2118', style:0, shirt:'#f2b84b' },
    { skin:'#f4cfae', hair:'#7a4a2a', style:1, shirt:'#5aa9a3' },
    { skin:'#ecc19c', hair:'#15110e', style:2, shirt:'#d97742' },
    { skin:'#f7d8bd', hair:'#4b3322', style:3, shirt:'#8f7ad1' }
  ];
  var DONGGYUN_FACE = { skin:'#f3c9a6', hair:'#1e1a17', style:0, shirt:'#3aa7a0', glasses:true };
  var W_FACES = [
    { skin:'#d9c7b4', hair:'#17120f', style:0, shirt:'#4c4a54' },
    { skin:'#cfc0b6', hair:'#221a16', style:2, shirt:'#5b3d3d' },
    { skin:'#e0d0bf', hair:'#0f0d0c', style:1, shirt:'#3f4a44' },
    { skin:'#c9b8a8', hair:'#1c1512', style:3, shirt:'#4a4257' }
  ];
  var ALIAS = { egg:'glyph_eye', onion:'glyph_hair', soup:'glyph_teeth', noodle:'glyph_hand' };
  var SEAT_X = [590, 726, 872];
  var SEAT_Y = 244;
  var POT_X = [150, 290, 430];
  var POT_Y = [462, 462, 462];
  var ING = ['noodle', 'soup', 'onion', 'egg'];
  var ING_X = [640, 702, 764, 826];
  var ING_Y = [464, 464, 464, 464];
  var ING2 = RM.WEIRD.slice();
  var ING3_X = [620, 684, 748, 812];
  var ING3_YN = [436, 436, 436, 436];
  var ING3_YW = [492, 492, 492, 492];
  var KETTLE_X = 552, KETTLE_Y = 462;
  var BOWL_X = 898, BOWL_Y = 466;
  var WATER_MS = 1200, COOK_MS = 3200;
  var S = null, A = null, raf = 0, lastNow = 0;

  // ---------------- audio ----------------
  function AudioEngine() {
    this.ctx = null; this.master = null; this.comp = null;
    this.buf = {}; this.img = {}; this.bgImg = null; this.faces = {}; this.kim = null; this.kimFull = null;
    this.bgmSrc = null; this.bgmGain = null; this.bgmFilter = null;
    this.brokenSrc = null; this.brokenGain = null;
    this.hissSrc = null; this.hissGain = null;
    this.hbSrc = null; this.hbGain = null;
    this.boilSrc = null; this.boilGain = null;
    this.riserSrc = null; this.riserGain = null;
    this.ducked = false; this.loaded = false;
  }
  AudioEngine.prototype = {
    init: function () {
      if (this.ctx) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.7;
      this.comp = this.ctx.createDynamicsCompressor();
      this.comp.threshold.value = -14; this.comp.knee.value = 12; this.comp.ratio.value = 6;
      this.comp.attack.value = 0.004; this.comp.release.value = 0.2;
      this.master.connect(this.comp); this.comp.connect(this.ctx.destination);
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(function () {});
    },
    decode: function (ab) {
      var self = this;
      return new Promise(function (res) {
        try { self.ctx.decodeAudioData(ab, function (b) { res(b); }, function () { res(null); }); } catch (e) { res(null); }
      });
    },
    fetchBuf: function (url) {
      var self = this;
      return fetch(url).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.arrayBuffer(); })
        .then(function (ab) { return self.decode(ab); }).catch(function () { return null; });
    },
    trim: function (buf) {
      if (!buf) return null;
      var th = 0.0025, s = 0, e = buf.length - 1, ch = buf.getChannelData(0);
      while (s < e && Math.abs(ch[s]) < th) s++;
      while (e > s && Math.abs(ch[e]) < th) e--;
      var pad = 32; s = Math.max(0, s - pad); e = Math.min(buf.length - 1, e + pad);
      var len = e - s + 1;
      if (len >= buf.length) return buf;
      var out = this.ctx.createBuffer(buf.numberOfChannels, len, buf.sampleRate);
      for (var c = 0; c < buf.numberOfChannels; c++) {
        out.getChannelData(c).set(buf.getChannelData(c).subarray(s, s + len));
      }
      return out;
    },
    loadImg: function (url) {
      return new Promise(function (res) {
        var im = new Image();
        im.onload = function () { res(im); };
        im.onerror = function () { res(null); };
        im.src = url;
      });
    },
    loadIcon: function (name) {
      var self = this;
      return fetch('assets/icons/' + name + '.svg').then(function (r) { if (!r.ok) throw new Error('x'); return r.text(); })
        .then(function (svg) {
          return new Promise(function (res) {
            var im = new Image();
            im.onload = function () { self.img[name] = im; res(); };
            im.onerror = function () { res(); };
            im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
          });
        }).catch(function () {});
    },
    load: function () {
      var self = this;
      if (this.loaded) return Promise.resolve();
      var jobs = [];
      ICON_NAMES.forEach(function (n) { jobs.push(self.loadIcon(n)); });
      jobs.push(this.loadImg('assets/bg.webp').then(function (im) { if (im) self.bgImg = im; }));
      [0, 1, 2, 3].forEach(function (i) {
        jobs.push(self.loadImg('assets/faces/donggyun_' + i + '.webp').then(function (im) { if (im) self.faces[i] = im; }));
      });
      SFX_NAMES.forEach(function (n) {
        jobs.push(self.fetchBuf('assets/sfx/' + n + '.mp3').then(function (b) { if (b) self.buf[n] = self.trim(b); }));
      });
      jobs.push(this.fetchBuf('assets/bgm_day.mp3').then(function (b) { if (b) self.buf.bgm_day = self.trim(b); }));
      jobs.push(this.fetchBuf('assets/bgm_broken.mp3').then(function (b) { if (b) self.buf.bgm_broken = self.trim(b); }));
      ICON_PHOTOS.forEach(function (n) {
        jobs.push(self.loadImg('assets/icons/' + n + '.webp').then(function (im) { if (im) self.img[n] = im; }));
      });
      jobs.push(this.loadImg('assets/faces/kim.webp').then(function (im) { if (im) self.kim = im; }));
      jobs.push(this.loadImg('assets/faces/kim_full.webp').then(function (im) { if (im) self.kimFull = im; }));
      return Promise.all(jobs).then(function () { self.loaded = true; });
    },
    loopSrc: function (name, gain, filterFreq) {
      var c = this.ctx, b = this.buf[name];
      if (!c || !b) return null;
      var s = c.createBufferSource(); s.buffer = b; s.loop = true;
      var gn = c.createGain(); gn.gain.value = gain;
      var f = null;
      if (filterFreq) { f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filterFreq; s.connect(f); f.connect(gn); }
      else s.connect(gn);
      gn.connect(this.master);
      s.start();
      return { src: s, gain: gn, filter: f };
    },
    playSfx: function (name, o) {
      o = o || {};
      var c = this.ctx; if (!c || !this.buf[name]) return;
      var s = c.createBufferSource(); s.buffer = this.buf[name];
      s.playbackRate.value = o.rate == null ? 1 : o.rate;
      var gn = c.createGain(); gn.gain.value = o.vol == null ? 1 : o.vol;
      var tail = gn;
      if (o.pan && c.createStereoPanner) { var p = c.createStereoPanner(); p.pan.value = o.pan; gn.connect(p); tail = p; }
      s.connect(gn); tail.connect(this.master); s.start();
    },
    startBgm: function () {
      if (this.bgmSrc) return;
      var r = this.loopSrc('bgm_day', 0.0, 20000);
      if (!r) return;
      this.bgmSrc = r.src; this.bgmGain = r.gain; this.bgmFilter = r.filter;
      r.gain.gain.setValueAtTime(0, this.ctx.currentTime);
      r.gain.gain.linearRampToValueAtTime(0.42, this.ctx.currentTime + 0.6);
    },
    startBroken: function () {
      if (this.brokenSrc) return;
      var r = this.loopSrc('bgm_broken', 0.0, 6000);
      if (!r) return;
      this.brokenSrc = r.src; this.brokenGain = r.gain;
    },
    startScreamMix: function () {
      var c = this.ctx; if (!c) return;
      this.stopLoop('bgm');
      try { if (this.master) this.master.gain.setValueAtTime(1.28, c.currentTime); } catch (e) {}
      var mix = [['scream', 1.0, 1.0], ['scream2', 0.85, 0.93], ['clash', 1.0, 1.0], ['clash2', 0.8, 1.08],
                 ['impact', 0.85, 0.9], ['glitch', 0.55, 0.8], ['riser', 0.45, 1.5], ['tape_stop', 0.7, 1.25]];
      for (var i = 0; i < mix.length; i++) this.playSfx(mix[i][0], { vol: mix[i][1], rate: mix[i][2], pan: i % 2 ? 0.35 : -0.35 });
    },
    startHiss: function (g0) {
      if (this.hissSrc) return;
      var r = this.loopSrc('hiss', g0 || 0.0, 0);
      if (!r) return;
      this.hissSrc = r.src; this.hissGain = r.gain;
    },
    startBoil: function () {
      if (this.boilSrc) return;
      var r = this.loopSrc('boil', 0.0, 0);
      if (!r) return;
      this.boilSrc = r.src; this.boilGain = r.gain;
    },
    stopLoop: function (which) {
      var s = this[which + 'Src'], gn = this[which + 'Gain'];
      this[which + 'Src'] = null; this[which + 'Gain'] = null;
      if (!s) return;
      try { gn.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08); } catch (e) {}
      setTimeout(function () { try { s.stop(); } catch (e) {} }, 500);
    },
    startHeartbeat: function () {
      if (this.hbSrc) return;
      var r = this.loopSrc('heartbeat', 0.0, 0);
      if (!r) return;
      this.hbSrc = r.src; this.hbGain = r.gain;
      r.gain.gain.linearRampToValueAtTime(0.55, this.ctx.currentTime + 0.4);
    },
    setHeartbeatBpm: function (bpm) {
      if (!this.hbSrc || !this.buf.heartbeat) return;
      var d = this.buf.heartbeat.duration || 1.8;
      var rate = Math.max(0.35, Math.min(3.2, d * bpm / 60));
      this.hbSrc.playbackRate.value = rate;
    },
    startRiser: function () {
      if (this.riserSrc) return;
      var r = this.loopSrc('riser', 0.0, 0);
      if (!r) return;
      this.riserSrc = r.src; this.riserGain = r.gain;
      r.gain.gain.linearRampToValueAtTime(0.32, this.ctx.currentTime + 0.5);
    },
    setRiserRate: function (rate) { if (this.riserSrc) this.riserSrc.playbackRate.value = rate; },
    setWarp: function (rate, cents, cutoff, brokenGain, hissGain) {
      var c = this.ctx; if (!c) return;
      if (this.bgmSrc) {
        this.bgmSrc.playbackRate.value = rate;
        if (this.bgmSrc.detune) this.bgmSrc.detune.value = cents;
        if (this.bgmFilter) this.bgmFilter.frequency.value = cutoff;
      }
      if (this.brokenGain) this.brokenGain.gain.value = brokenGain;
      if (this.hissGain) this.hissGain.gain.value = hissGain;
    },
    duck: function (on) {
      if (!this.ctx || this.ducked === on) return;
      this.ducked = on;
      try { this.master.gain.setTargetAtTime(on ? 0.45 : 0.7, this.ctx.currentTime, 0.04); } catch (e) {}
    },
    stopAllLoops: function () {
      var self = this;
      ['bgm', 'broken', 'hiss', 'hb', 'boil', 'riser'].forEach(function (k) { self.stopLoop(k); });
    },
    hardStop: function () {
      var self = this;
      ['bgm', 'broken', 'hiss', 'hb', 'boil', 'riser'].forEach(function (k) {
        var s = self[k + 'Src']; self[k + 'Src'] = null; self[k + 'Gain'] = null;
        if (s) { try { s.stop(); } catch (e) {} }
      });
    },
    close: function () {
      this.hardStop();
      try { if (this.ctx) this.ctx.close(); } catch (e) {}
      this.ctx = null; this.loaded = false;
    }
  };

  // ---------------- helpers ----------------
  function rr(g2, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    g2.beginPath();
    g2.moveTo(x + r, y);
    g2.arcTo(x + w, y, x + w, y + h, r);
    g2.arcTo(x + w, y + h, x, y + h, r);
    g2.arcTo(x, y + h, x, y, r);
    g2.arcTo(x, y, x + w, y, r);
    g2.closePath();
  }
  function ell(g2, x, y, rx, ry) { g2.beginPath(); g2.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); }
  function shade(hex, d) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, (n >> 16) + d));
    var gg = Math.max(0, Math.min(255, ((n >> 8) & 255) + d));
    var b = Math.max(0, Math.min(255, (n & 255) + d));
    return 'rgb(' + r + ',' + gg + ',' + b + ')';
  }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
  function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function rnd(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  // ---------------- state ----------------
  function newPot() { return { state: 'EMPTY', noodle: false, soup: false, onion: false, egg: false, boilAt: 0, cookStart: 0, doneAt: 0 }; }
  function newState() {
    return {
      mode: 'intro', t0: 0, t: 0, lastNow: 0, hiddenAt: 0,
      day: 0, bannerUntil: 0, money: 0,
      seats: [null, null, null], queue: [], arrivalIdx: { 1: 0, 2: 0, 3: 0 }, donggyun: false,
      pots: [newPot(), newPot(), newPot()],
      cursor: null, pointer: { x: 480, y: 300 },
      particles: [], c: 0, ev: null, pre: null, pendingEv: null, nextEvT: 0,
      animT: 0, animFreeze: 0,
      finalePhase: '', cleanFinale: false, kim: null, kimX: 1120, screamStarted: false,
      bubblesBlack: 0, tilt: 0, introT: 0, loadArc: 0, rngSeed: 1
    };
  }
  function seatFree(seat) { return !S.seats[seat]; }
  function activeCount() { var n = 0; for (var i = 0; i < 3; i++) if (S.seats[i] && S.seats[i].state === 'active') n++; return n; }
  function makeCustomer(seat, day, idx, special, weird) {
    var r = rnd(day * 131 + idx * 7 + 3);
    var order = special ? { items: RM.DONGGYUN.order.slice() } : (weird ? RM.makeWeirdOrder(day * 1000 + idx + 11) : RM.makeOrder(day * 1000 + idx + 7));
    return {
      seat: seat, day: day, idx: idx, special: !!special, weird: !!weird, seed: day * 1000 + idx,
      preset: special ? DONGGYUN_FACE : (weird ? W_FACES[(idx + day) % W_FACES.length] : FACE_PRESETS[(day * 3 + idx * 5 + 1) % FACE_PRESETS.length]),
      order: order, patience: special ? Infinity : RM.PATIENCE[day], patienceMax: special ? 1 : RM.PATIENCE[day],
      state: 'active', happyUntil: 0, leaveAt: 0, mood: 'idle', bob: rnd(day * 77 + idx)() * 6.28,
      stretch: weird ? 1.3 + 0.3 * r() : 1, warp: weird ? 0.45 + 0.3 * r() : 0
    };
  }
  function cleanCustomer(seat, idx) {
    var c = makeCustomer(seat, 1, idx, false, false);
    c.patience = 999999; c.patienceMax = 999999; c.mood = 'happy';
    return c;
  }
  function rackDef() {
    if (S.cleanFinale || S.day !== 3) return { items: ING, xs: ING_X, ys: ING_Y, size: 52 };
    return { items: ING.concat(ING2), xs: ING3_X.concat(ING3_X), ys: ING3_YN.concat(ING3_YW), size: 44 };
  }

  // ---------------- drawing: icons/faces ----------------
  function heartBeat(t) {
    var ph = ((t % 860) + 860) % 860 / 860;
    var a = Math.exp(-Math.pow((ph - 0.10) / 0.055, 2));
    var b = 0.62 * Math.exp(-Math.pow((ph - 0.30) / 0.07, 2));
    return Math.min(1, a + b);
  }
  function drawIcon(g2, name, cx, cy, size, alpha) {
    var im = A.img[name];
    g2.save();
    if (alpha != null) g2.globalAlpha = alpha;
    if (name === 'ph_heart') {
      var tm = (S && S.animT != null) ? S.animT : performance.now();
      var beat = heartBeat(tm);
      var sc = 1 + 0.15 * beat;
      var gr = g2.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.8);
      gr.addColorStop(0, 'rgba(255,64,52,' + (0.3 + 0.45 * beat).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,64,52,0)');
      g2.fillStyle = gr; g2.beginPath(); g2.arc(cx, cy, size * 0.8, 0, Math.PI * 2); g2.fill();
      if (im) g2.drawImage(im, cx - size * sc / 2, cy - size * sc / 2, size * sc, size * sc);
      g2.restore();
      return;
    }
    if (im) g2.drawImage(im, cx - size / 2, cy - size / 2, size, size);
    else {
      g2.fillStyle = '#d9b38c'; ell(g2, cx, cy, size * 0.4, size * 0.4); g2.fill();
      g2.strokeStyle = C.ink; g2.lineWidth = 3; g2.stroke();
    }
    g2.restore();
  }
  function hairPath(g2, style, s, hair) {
    g2.fillStyle = hair;
    if (style === 0) {
      g2.beginPath(); g2.ellipse(0, -s * 0.28, s * 1.02, s * 0.82, 0, Math.PI, 0); g2.fill();
      g2.beginPath(); g2.moveTo(-s * 1.0, -s * 0.28); g2.quadraticCurveTo(-s * 0.5, -s * 0.9, 0, -s * 1.06);
      g2.quadraticCurveTo(s * 0.6, -s * 0.9, s * 1.0, -s * 0.28); g2.closePath(); g2.fill();
    } else if (style === 1) {
      g2.beginPath(); g2.ellipse(0, -s * 0.22, s * 1.08, s * 0.95, 0, Math.PI, 0); g2.fill();
      g2.beginPath(); g2.ellipse(-s * 0.92, s * 0.1, s * 0.24, s * 0.5, 0, 0, Math.PI * 2); g2.fill();
      g2.beginPath(); g2.ellipse(s * 0.92, s * 0.1, s * 0.24, s * 0.5, 0, 0, Math.PI * 2); g2.fill();
    } else if (style === 2) {
      g2.beginPath();
      g2.moveTo(-s * 1.02, -s * 0.2);
      g2.lineTo(-s * 0.72, -s * 0.95); g2.lineTo(-s * 0.42, -s * 0.52);
      g2.lineTo(-s * 0.12, -s * 1.12); g2.lineTo(s * 0.18, -s * 0.56);
      g2.lineTo(s * 0.5, -s * 1.04); g2.lineTo(s * 0.78, -s * 0.5);
      g2.lineTo(s * 1.02, -s * 0.2);
      g2.quadraticCurveTo(0, -s * 0.72, -s * 1.02, -s * 0.2);
      g2.closePath(); g2.fill();
    } else {
      g2.beginPath(); g2.ellipse(0, -s * 0.25, s * 1.02, s * 0.86, 0, Math.PI, 0); g2.fill();
      g2.beginPath(); g2.ellipse(0, -s * 1.12, s * 0.34, s * 0.32, 0, 0, Math.PI * 2); g2.fill();
    }
  }
  function drawFace(g2, preset, cx, cy, s, o) {
    o = o || {};
    var k = o.warp || 0;
    g2.save();
    g2.translate(cx, cy);
    if (o.tilt) g2.rotate(o.tilt);
    // body
    g2.fillStyle = preset.shirt;
    rr(g2, -s * 1.35, s * 0.62, s * 2.7, s * 2.2, s * 0.7); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 3; g2.stroke();
    // neck
    g2.fillStyle = shade(preset.skin, -14); g2.fillRect(-s * 0.26, s * 0.45, s * 0.52, s * 0.34);
    var st = o.stretch || 1;
    if (st !== 1) { g2.save(); g2.scale(1, st); }
    // head
    g2.fillStyle = preset.skin;
    ell(g2, 0, 0, s * 1.02, s * 1.06); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 3; g2.stroke();
    hairPath(g2, preset.style, s, preset.hair);
    // eyes
    var blink = o.blink || 0;
    var eyeY = -s * 0.08, eyeX = s * 0.4;
    var ex1 = -eyeX + (o.eyeDx || 0) * s * 0.3 * k, ex2 = eyeX - (o.eyeDx || 0) * s * 0.2 * k;
    var ey = eyeY + (o.eyeDy || 0) * s * 0.25 * k;
    var er = s * 0.19 * (1 + 0.4 * k);
    g2.fillStyle = '#ffffff';
    ell(g2, ex1, ey, er, er * (1 - 0.85 * blink)); g2.fill();
    ell(g2, ex2, ey, er, er * (1 - 0.85 * blink)); g2.fill();
    g2.fillStyle = '#2a1c14';
    if (blink < 0.5) {
      ell(g2, ex1 + s * 0.04, ey + s * 0.02, s * 0.09, s * 0.11); g2.fill();
      ell(g2, ex2 + s * 0.04, ey + s * 0.02, s * 0.09, s * 0.11); g2.fill();
    }
    if (o.extraEyes) {
      g2.fillStyle = '#fff'; ell(g2, 0, -s * 0.62, s * 0.16, s * 0.16); g2.fill();
      g2.fillStyle = '#2a1c14'; ell(g2, 0, -s * 0.62, s * 0.07, s * 0.07); g2.fill();
    }
    // mouth
    var mw = s * (0.42 + 0.5 * k);
    var mood = o.mood || 'idle';
    g2.strokeStyle = C.ink; g2.lineWidth = 3.4; g2.lineCap = 'round';
    g2.beginPath();
    if (mood === 'sad') { g2.moveTo(-mw, s * 0.52); g2.quadraticCurveTo(0, s * 0.36, mw, s * 0.52); }
    else if (mood === 'happy') { g2.moveTo(-mw, s * 0.34); g2.quadraticCurveTo(0, s * 0.78, mw, s * 0.34); }
    else { g2.moveTo(-mw, s * 0.42); g2.quadraticCurveTo(0, s * (0.42 + 0.3 + 0.3 * k), mw, s * 0.42); }
    g2.stroke();
    if (k > 0.6) {
      g2.fillStyle = 'rgba(60,20,16,0.5)'; ell(g2, 0, s * 0.56, mw * 0.7, s * 0.12 * k); g2.fill();
    }
    // blush
    g2.fillStyle = 'rgba(230,120,110,0.35)';
    ell(g2, -s * 0.68, s * 0.2, s * 0.16, s * 0.09); g2.fill();
    ell(g2, s * 0.68, s * 0.2, s * 0.16, s * 0.09); g2.fill();
    if (preset.glasses) {
      g2.strokeStyle = C.ink; g2.lineWidth = 3;
      ell(g2, -eyeX, eyeY, s * 0.3, s * 0.28); g2.stroke();
      ell(g2, eyeX, eyeY, s * 0.3, s * 0.28); g2.stroke();
      g2.beginPath(); g2.moveTo(-eyeX + s * 0.3, eyeY); g2.lineTo(eyeX - s * 0.3, eyeY); g2.stroke();
    }
    if (st !== 1) g2.restore();
    g2.restore();
  }
  function drawAltFace(g2, cx, cy, s, k) {
    g2.save();
    g2.translate(cx, cy);
    g2.rotate(-0.11 * k);
    var skin = '#e6d6c6';
    g2.fillStyle = '#1b2226';
    rr(g2, -s * 1.4, s * 0.66, s * 2.8, s * 2.2, s * 0.6); g2.fill();
    g2.fillStyle = shade(skin, -18); g2.fillRect(-s * 0.28, s * 0.42, s * 0.56, s * 0.36);
    g2.fillStyle = skin;
    ell(g2, 0, 0, s * (1.0 + 0.04 * k), s * 1.07); g2.fill();
    g2.strokeStyle = '#3a2c22'; g2.lineWidth = 3; g2.stroke();
    hairPath(g2, 0, s, '#17130f');
    // cheek hollows
    g2.fillStyle = 'rgba(30,22,18,' + (0.25 * k) + ')';
    ell(g2, -s * 0.66, s * 0.34, s * 0.2, s * 0.34); g2.fill();
    ell(g2, s * 0.66, s * 0.34, s * 0.2, s * 0.34); g2.fill();
    // eyes
    if (k > 0.4) {
      g2.fillStyle = '#070505';
      ell(g2, -s * 0.4, -s * 0.08, s * (0.22 + 0.05 * k), s * (0.3 + 0.1 * k)); g2.fill();
      ell(g2, s * 0.4, -s * 0.08, s * (0.22 + 0.05 * k), s * (0.3 + 0.1 * k)); g2.fill();
      if (k < 0.92) {
        g2.fillStyle = '#f4efe2';
        ell(g2, -s * 0.4 + s * 0.04, -s * 0.08, s * 0.03, s * 0.04); g2.fill();
        ell(g2, s * 0.4 + s * 0.04, -s * 0.08, s * 0.03, s * 0.04); g2.fill();
      }
    } else {
      g2.fillStyle = '#fff'; ell(g2, -s * 0.4, -s * 0.08, s * 0.2, s * 0.2); g2.fill(); ell(g2, s * 0.4, -s * 0.08, s * 0.2, s * 0.2); g2.fill();
      g2.fillStyle = '#0b0806'; ell(g2, -s * 0.4, -s * 0.08, s * 0.14, s * 0.17); g2.fill(); ell(g2, s * 0.4, -s * 0.08, s * 0.14, s * 0.17); g2.fill();
    }
    // mouth: stretched grin
    var mw = s * (0.55 + 0.75 * k), mh = s * (0.16 + 0.34 * k);
    g2.fillStyle = '#120b0a';
    g2.beginPath();
    g2.moveTo(-mw, s * 0.32);
    g2.quadraticCurveTo(0, s * 0.32 + mh * 1.5, mw, s * 0.32);
    g2.quadraticCurveTo(0, s * 0.32 - mh * 0.3, -mw, s * 0.32);
    g2.closePath(); g2.fill();
    // teeth
    g2.strokeStyle = '#efe6d2'; g2.lineWidth = Math.max(1, s * 0.035);
    var n = 12;
    for (var i = 1; i < n; i++) {
      var fx = -mw + (2 * mw) * i / n;
      var fy = s * 0.32 + mh * 0.72 * (1 - Math.pow(Math.abs(fx) / mw, 2));
      g2.beginPath(); g2.moveTo(fx, s * 0.33); g2.lineTo(fx, fy); g2.stroke();
    }
    g2.beginPath(); g2.moveTo(-mw, s * 0.32); g2.quadraticCurveTo(0, s * 0.32 + mh * 1.5, mw, s * 0.32); g2.stroke();
    g2.restore();
  }
  function drawDonggyunFace(g2, cx, cy, size, stage, fallbackK) {
    var im = A.faces && A.faces[stage];
    if (im) {
      g2.save();
      g2.beginPath(); g2.arc(cx, cy, size * 0.5, 0, Math.PI * 2); g2.clip();
      g2.drawImage(im, cx - size / 2, cy - size / 2, size, size);
      g2.restore();
      return true;
    }
    drawAltFace(g2, cx, cy, size * 0.33, fallbackK);
    return false;
  }

  // ---------------- drawing: scene ----------------
  function drawKimCustomer(g2, cx, s, animT) {
    var w = 250 * s, h = 250 * s;
    var bob = Math.sin(animT / 520) * 2.2;
    var dx = cx - 0.524 * w, dy = 246 - 0.244 * h + bob;
    if (A.kim) g2.drawImage(A.kim, dx, dy, w, h);
    else { g2.fillStyle = '#1c1614'; ell(g2, cx, 250, 44 * s, 54 * s); g2.fill(); rr(g2, cx - 58 * s, 296, 116 * s, 70, 30 * s); g2.fill(); }
  }
  function drawCensored(g2, x0, animT) {
    var y0 = 150, cols = 7, rows = 9, bs = 22;
    var tick = Math.floor(animT / 80);
    var r = rnd(tick * 977 + 13);
    var jx = (tick % 5 === 0) ? 8 : (tick % 3 === 0 ? -6 : 0);
    g2.save();
    g2.translate(jx, 0);
    for (var i = 0; i < cols; i++) for (var j = 0; j < rows; j++) {
      var v = Math.floor(30 + 150 * r());
      var pink = r() < 0.28;
      g2.fillStyle = pink ? 'rgb(' + (v + 20) + ',' + Math.floor(v * 0.6) + ',' + Math.floor(v * 0.55) + ')' : 'rgb(' + v + ',' + v + ',' + v + ')';
      g2.fillRect(x0 + i * bs, y0 + j * bs, bs + 0.5, bs + 0.5);
    }
    g2.fillStyle = '#050505'; g2.fillRect(x0 - 10, y0 + 66, cols * bs + 20, 44);
    g2.strokeStyle = '#1c1614'; g2.lineWidth = 3; g2.strokeRect(x0, y0, cols * bs, rows * bs);
    g2.restore();
  }
  function bubbleBlackCount() { return S.bubblesBlack; }
  function drawScene(g2, o) {
    o = o || {};
    var animT = o.animT == null ? S.animT : o.animT;
    // background
    if (A.bgImg) {
      g2.drawImage(A.bgImg, 0, 0, CW, CH);
      g2.fillStyle = 'rgba(255,240,220,0.10)'; g2.fillRect(0, 0, CW, CH);
    } else {
      var gr = g2.createLinearGradient(0, 0, 0, CH);
      gr.addColorStop(0, '#ffe9d2'); gr.addColorStop(1, '#f7c9ae');
      g2.fillStyle = gr; g2.fillRect(0, 0, CW, CH);
    }
    // backdrop guest silhouette
    if (!o.emptyShop && S.c > 0.45) {
      var gh = 120 + S.c * 260;
      g2.save(); g2.globalAlpha = 0.28 + 0.4 * S.c;
      g2.fillStyle = '#0c0b0a';
      g2.beginPath(); g2.ellipse(512, 330 - gh * 0.86, 34, 40, 0, 0, Math.PI * 2); g2.fill();
      rr(g2, 512 - 52, 330 - gh * 0.74, 104, gh * 0.74, 34); g2.fill();
      g2.restore();
    }
    // customers behind counter
    if (!o.emptyShop) {
      for (var i = 0; i < 3; i++) {
        var cu = S.seats[i];
        if (!cu) continue;
        if (cu.kim) { drawKimCustomer(g2, S.kimX, cu.kimS || 1, animT); continue; }
        if (S.ev && S.ev.id === 'vanish' && S.ev.seat === i) continue;
        var x = SEAT_X[i], y = SEAT_Y + Math.sin(animT / 420 + cu.bob) * 2.2;
        var warpK = cu.warp || 0, tilt = o.tilt || 0;
        if (S.ev && S.ev.id === 'face_warp' && S.ev.seat === i) warpK = Math.max(warpK, S.ev.k);
        if (cu.state === 'leave') { g2.save(); g2.globalAlpha = Math.max(0, (cu.leaveAt - S.t) / 600); }
        drawFace(g2, cu.preset, x, y, 40, { warp: warpK, mood: cu.mood, tilt: tilt, stretch: cu.stretch || 1,
          blink: (Math.floor(animT / 1400 + cu.seed) % 5 === 0) ? 0.9 : 0,
          extraEyes: warpK > 0.7 || (cu.weird && (cu.warp || 0) > 0.66), eyeDx: (i % 2 ? 1 : -1), eyeDy: (i % 2 ? -0.5 : 0.6) });
        if (cu.state === 'leave') g2.restore();
      }
    }
    if (!o.emptyShop && S.ev && S.ev.id === 'censored') drawCensored(g2, S.ev.x, animT);
    // counter front band
    g2.fillStyle = C.wood; g2.fillRect(0, 316, CW, 86);
    g2.fillStyle = 'rgba(255,255,255,0.16)'; g2.fillRect(0, 316, CW, 7);
    g2.fillStyle = C.woodDark; g2.fillRect(0, 388, CW, 14);
    g2.strokeStyle = C.ink; g2.lineWidth = 4;
    g2.beginPath(); g2.moveTo(0, 316); g2.lineTo(CW, 316); g2.stroke();
    // wood grain
    g2.strokeStyle = 'rgba(60,30,12,0.14)'; g2.lineWidth = 2;
    for (var gx = 40; gx < CW; gx += 120) { g2.beginPath(); g2.moveTo(gx, 330); g2.lineTo(gx + 40, 384); g2.stroke(); }
    // name plate for Donggyun
    for (var s2 = 0; s2 < 3; s2++) {
      var c2 = S.seats[s2];
      if (c2 && c2.special && !o.emptyShop) {
        g2.fillStyle = C.woodDark; rr(g2, SEAT_X[s2] - 34, 350, 68, 26, 6); g2.fill();
        g2.strokeStyle = C.ink; g2.lineWidth = 2.5; g2.stroke();
        g2.fillStyle = '#ffe9c9'; g2.font = '700 16px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
        g2.textAlign = 'center'; g2.textBaseline = 'middle';
        g2.fillText(NAME_TAG, SEAT_X[s2], 364);
      }
    }
    // order bubbles + patience
    if (!o.emptyShop) {
      var bb = bubbleBlackCount();
      var idxB = 0;
      for (var b = 0; b < 3; b++) {
        var cb = S.seats[b];
        if (!cb || cb.state !== 'active') continue;
        if (cb.kim) continue;
        if (S.ev && S.ev.id === 'vanish' && S.ev.seat === b) continue;
        var bx = SEAT_X[b], by = 98 + Math.sin(animT / 500 + cb.bob) * 2.5;
        var items = cb.order.items;
        var bw = 14 + items.length * 30, bh = 56;
        var black = idxB < bb;
        idxB++;
        g2.save();
        if (black) {
          g2.fillStyle = '#0a0908';
          ell(g2, bx, by + 28, bw * 0.62, 30); g2.fill();
        } else {
          g2.fillStyle = '#fffdf6'; g2.strokeStyle = C.ink; g2.lineWidth = 3.5;
          rr(g2, bx - bw / 2, by, bw, bh, 18); g2.fill(); g2.stroke();
          g2.beginPath(); g2.moveTo(bx - 12, by + bh - 2); g2.lineTo(bx, by + bh + 16); g2.lineTo(bx + 12, by + bh - 2);
          g2.closePath(); g2.fillStyle = '#fffdf6'; g2.fill();
          g2.strokeStyle = C.ink; g2.lineWidth = 3;
          g2.beginPath(); g2.moveTo(bx - 12, by + bh); g2.lineTo(bx, by + bh + 16); g2.lineTo(bx + 12, by + bh); g2.stroke();
          for (var ii = 0; ii < items.length; ii++) {
            var nm = items[ii];
            if (S.ev && S.ev.id === 'icon_flicker' && S.ev.seat === b && ii === S.ev.item) nm = S.ev.glyph;
            drawIcon(g2, nm, bx - bw / 2 + 15 + ii * 30, by + bh / 2, 28);
          }
        }
        // patience bar
        if (!cb.special) {
          var ratio = clamp(cb.patience / cb.patienceMax, 0, 1);
          var pw = 96;
          g2.fillStyle = 'rgba(40,22,12,0.55)'; rr(g2, bx - pw / 2 - 2, by + bh + 22, pw + 4, 14, 7); g2.fill();
          g2.fillStyle = ratio > 0.55 ? C.green : ratio > 0.28 ? C.yellow : C.red;
          rr(g2, bx - pw / 2, by + bh + 24, Math.max(4, pw * ratio), 10, 5); g2.fill();
        }
        g2.restore();
      }
    }
    // kitchen panel
    g2.fillStyle = 'rgba(255,244,226,0.9)';
    rr(g2, 14, 404, 932, 126, 26); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 4; g2.stroke();
    // pots
    for (var pi = 0; pi < 3; pi++) drawPot(g2, pi, o, animT);
    // kettle
    var ksel = S.cursor === 'kettle' && !o.emptyShop;
    drawIcon(g2, 'kettle', KETTLE_X, KETTLE_Y, 86, 1);
    if (ksel) { g2.strokeStyle = C.red; g2.lineWidth = 4; rr(g2, KETTLE_X - 44, KETTLE_Y - 44, 88, 88, 16); g2.stroke(); }
    // ingredients (day 3 adds a second row of strange ingredients)
    var rk = rackDef();
    for (var gi = 0; gi < rk.items.length; gi++) {
      var nm2 = rk.items[gi];
      if (S.ev && S.ev.id === 'wrong_sprite' && !o.emptyShop) nm2 = ALIAS[nm2] || nm2;
      drawIcon(g2, nm2, rk.xs[gi], rk.ys[gi], rk.size, 1);
      if (S.cursor === rk.items[gi] && !o.emptyShop) {
        g2.strokeStyle = C.red; g2.lineWidth = 4;
        rr(g2, rk.xs[gi] - rk.size / 2 - 3, rk.ys[gi] - rk.size / 2 - 3, rk.size + 6, rk.size + 6, 12); g2.stroke();
      }
    }
    // bowl stack
    drawIcon(g2, 'bowl', BOWL_X, BOWL_Y, 54, 1);
    // particles (coins)
    if (!o.emptyShop) drawParticles(g2);
    // HUD
    if (!o.noHud) drawHud(g2, o);
    // cursor
    if (!o.noCursor && S.cursor) drawCursor(g2);
  }
  function drawPot(g2, i, o, animT) {
    var p = S.pots[i], x = POT_X[i], y = POT_Y[i];
    var sel = S.cursor && typeof S.cursor === 'string' && S.cursor !== 'kettle' && !o.emptyShop;
    // burner
    g2.fillStyle = 'rgba(40,24,14,0.18)'; ell(g2, x, y + 44, 64, 16); g2.fill();
    // pot body
    g2.fillStyle = '#4a4642'; rr(g2, x - 56, y - 22, 112, 60, 16); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 3.5; g2.stroke();
    g2.fillStyle = '#6b655f'; rr(g2, x - 62, y - 30, 124, 18, 9); g2.fill(); g2.stroke();
    // contents
    if (p.state !== 'EMPTY') {
      var liquid = p.state === 'BOIL' || p.state === 'WATER' ? '#cfe8f2' : '#f0c987';
      g2.fillStyle = liquid; ell(g2, x, y - 18, 48, 10); g2.fill();
      var present = [];
      for (var ai = 0; ai < RM.ALL_ING.length; ai++) { var pkey = RM.ALL_ING[ai]; if (p[pkey]) present.push(pkey); }
      var spots = [-30, -10, 10, 30, -20, 0, 20, -40];
      for (var q = 0; q < present.length; q++) {
        if (present[q] === 'noodle') { g2.strokeStyle = '#f3d77a'; g2.lineWidth = 4; g2.beginPath(); g2.moveTo(x - 26, y - 20); g2.quadraticCurveTo(x - 8, y - 26, x + 6, y - 18); g2.quadraticCurveTo(x + 18, y - 12, x + 28, y - 20); g2.stroke(); }
        else drawIcon(g2, present[q], x + spots[q % spots.length], y - 26, 20, 1);
      }
      // progress ring
      var prog = 0, ringCol = '#ffe08a';
      if (p.state === 'WATER') { prog = clamp(1 - (p.boilAt - S.t) / WATER_MS, 0, 1); }
      else if (p.state === 'COOK') { prog = clamp((S.t - p.cookStart) / COOK_MS, 0, 1); }
      else if (p.state === 'DONE') { prog = 1; ringCol = C.green; }
      if (prog > 0) {
        var start = -Math.PI / 2 + (S.ev && S.ev.id === 'timer_race' ? -S.t * S.c * 0.02 : 0);
        g2.strokeStyle = 'rgba(60,36,20,0.25)'; g2.lineWidth = 6;
        g2.beginPath(); g2.arc(x, y - 8, 64, 0, Math.PI * 2); g2.stroke();
        g2.strokeStyle = ringCol; g2.lineWidth = 6;
        g2.beginPath(); g2.arc(x, y - 8, 64, start, start + Math.PI * 2 * prog); g2.stroke();
      }
      // steam
      if (p.state === 'BOIL' || p.state === 'COOK' || p.state === 'DONE') {
        var hand = S.ev && S.ev.id === 'steam_hand';
        drawSteam(g2, x, y - 40, animT, hand);
      }
    }
    if (sel) {
      var pulse = 0.5 + 0.5 * Math.sin(animT / 160);
      g2.strokeStyle = 'rgba(224,85,63,' + (0.45 + 0.5 * pulse) + ')'; g2.lineWidth = 4;
      rr(g2, x - 68, y - 38, 136, 92, 22); g2.stroke();
    }
  }
  function drawSteam(g2, x, y, animT, hand) {
    g2.save();
    g2.strokeStyle = 'rgba(255,255,255,0.65)'; g2.lineWidth = 5; g2.lineCap = 'round';
    for (var i = -1; i <= 1; i++) {
      var ph = animT / 380 + i * 1.7;
      g2.beginPath();
      var bx = x + i * 16, by = y;
      g2.moveTo(bx, by);
      if (hand) {
        g2.bezierCurveTo(bx + 22, by - 20, bx - 26, by - 36, bx + 8, by - 58);
        g2.bezierCurveTo(bx + 30, by - 70, bx + 2, by - 78, bx + 14, by - 92);
      } else {
        g2.bezierCurveTo(bx + Math.sin(ph) * 14, by - 16, bx - Math.sin(ph) * 14, by - 30, bx + Math.sin(ph * 0.7) * 8, by - 46);
      }
      g2.stroke();
    }
    g2.restore();
  }
  function drawHud(g2, o) {
    // logo board
    g2.fillStyle = C.woodDark; rr(g2, 18, 12, 338, 58, 14); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 4; g2.stroke();
    g2.fillStyle = '#ffe9c9'; g2.font = '700 30px "Black Han Sans", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
    g2.textAlign = 'left'; g2.textBaseline = 'middle';
    g2.fillText(TITLE, 36, 43);
    // money pill
    g2.fillStyle = '#fffdf6'; rr(g2, 742, 14, 200, 50, 25); g2.fill();
    g2.strokeStyle = C.ink; g2.lineWidth = 4; g2.stroke();
    drawIcon(g2, 'coin', 772, 39, 36, 1);
    g2.fillStyle = C.ink; g2.font = '700 26px "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
    g2.textAlign = 'right'; g2.fillText(WON + S.money, 928, 41);
    // hearts (reputation display)
    for (var h = 0; h < 3; h++) drawIcon(g2, 'heart', 704 - h * 28, 39, 22, 0.9);
    // day banner
    if (S.t < S.bannerUntil && S.day >= 1) {
      var left = S.bannerUntil - S.t, a = clamp(left / 400, 0, 1), sc = 1 + 0.12 * Math.sin((1500 - left) / 1500 * Math.PI);
      g2.save(); g2.globalAlpha = a; g2.translate(318, 196); g2.scale(sc, sc);
      g2.fillStyle = 'rgba(255,244,226,0.94)'; rr(g2, -120, -46, 240, 92, 28); g2.fill();
      g2.strokeStyle = C.ink; g2.lineWidth = 5; g2.stroke();
      g2.fillStyle = C.red; g2.font = '700 46px "Black Han Sans", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
      g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText(DAY_TEXT[S.day], 0, 2);
      g2.restore();
    }
  }
  function drawParticles(g2) {
    for (var i = 0; i < S.particles.length; i++) {
      var p = S.particles[i];
      drawIcon(g2, 'coin', p.x, p.y, 24, p.a);
    }
  }
  function drawCursor(g2) {
    if (!S.cursor) return;
    var x = S.pointer.x, y = S.pointer.y - 8 + Math.sin(S.animT / 200) * 3;
    if (S.cursor && typeof S.cursor === 'object') {
      drawIcon(g2, 'bowl', x, y, 56, 0.95);
      drawSteam(g2, x, y - 24, S.animT, false);
    } else drawIcon(g2, S.cursor, x, y, 54, 0.95);
  }

  // ---------------- gameplay ----------------
  function enqueue(day, idx, special) { S.queue.push({ day: day, idx: idx, special: !!special, weird: day === 3 && !special }); }
  function seatOrder() { return [0, 2, 1]; }
  function placeQueue() {
    for (var qi = 0; qi < S.queue.length;) {
      var q = S.queue[qi], placed = -1;
      if (q.special) {
        if (S.seats[1]) { if (S.seats[1].special) { qi++; continue; } S.seats[1] = null; }
        placed = 1;
      } else {
        var ord = seatOrder();
        for (var k = 0; k < 3; k++) { if (!S.seats[ord[k]] && !(q.day >= 2 && ord[k] === 1 && !S.donggyun && S.t < RM.donngyunArrival())) { placed = ord[k]; break; } }
        if (placed < 0) { qi++; continue; }
      }
      S.seats[placed] = makeCustomer(placed, q.day, q.idx, q.special, q.weird);
      S.queue.splice(qi, 1);
      if (S.mode === 'play') A.playSfx('chime', { vol: 0.5, rate: 1 + Math.random() * 0.05 });
    }
  }
  function potOf(i) { return S.pots[i]; }
  function isIngredient(n) { return RM.ALL_ING.indexOf(n) >= 0; }
  function addIngredient(pot, name) {
    if (pot.state !== 'BOIL' && pot.state !== 'COOK') return false;
    if (pot[name]) return false;
    pot[name] = true;
    var hasWeird = false, count = 0;
    for (var i = 0; i < RM.ALL_ING.length; i++) { if (pot[RM.ALL_ING[i]]) { count++; if (RM.WEIRD.indexOf(RM.ALL_ING[i]) >= 0) hasWeird = true; } }
    if (pot.state === 'BOIL' && count >= (hasWeird ? 2 : 3)) { pot.state = 'COOK'; pot.cookStart = S.t; }
    return true;
  }
  function servePotToSeat(pot, seat) {
    var cu = S.seats[seat];
    if (!cu || cu.state !== 'active') return false;
    if (!pot) return false;
    var res = RM.serviceResult(cu.order, pot);
    if (res === 'ok') {
      var tip = cu.patienceMax > 0 && (cu.patience / cu.patienceMax) > 0.6;
      var pay = tip ? 2500 : 2000;
      S.money += pay;
      cu.state = 'happy'; cu.mood = 'happy'; cu.happyUntil = S.t + 800;
      spawnCoins(SEAT_X[seat], 240, pay);
      A.playSfx('coin', { vol: 0.7 });
      S.cursor = null;
      return true;
    }
    cu.mood = res === 'missing' ? 'idle' : 'sad';
    cu.shakeUntil = S.t + 420;
    A.playSfx('clack', { vol: 0.3, rate: 0.8 });
    return false;
  }
  function spawnCoins(x, y, amount) {
    var n = amount >= 2500 ? 6 : 5;
    for (var i = 0; i < n; i++) {
      S.particles.push({ x: x, y: y, tx: 772, ty: 39, t0: S.t, dur: 620 + i * 40, a: 1, d: i });
    }
  }
  function hitTest(x, y) {
    for (var i = 0; i < 3; i++) {
      var dx = x - POT_X[i], dy = y - POT_Y[i];
      if (dx * dx + dy * dy < 66 * 66) return { type: 'pot', i: i };
    }
    if (x > KETTLE_X - 48 && x < KETTLE_X + 48 && y > KETTLE_Y - 48 && y < KETTLE_Y + 48) return { type: 'kettle' };
    var rk = rackDef();
    for (var j = 0; j < rk.items.length; j++) {
      if (Math.abs(x - rk.xs[j]) < rk.size / 2 + 4 && Math.abs(y - rk.ys[j]) < rk.size / 2 + 4) return { type: 'ing', name: rk.items[j] };
    }
    for (var s = 0; s < 3; s++) {
      var cu = S.seats[s];
      if (cu && cu.state === 'active' && Math.abs(x - SEAT_X[s]) < 62 && y > 190 && y < 360) return { type: 'customer', seat: s };
    }
    return null;
  }
  function handlePointerDown(x, y) {
    if (!S || S.mode !== 'play') return;
    S.pointer.x = x; S.pointer.y = y;
    var hit = hitTest(x, y);
    if (S.cursor === 'kettle') {
      if (hit && hit.type === 'pot') {
        var p = potOf(hit.i);
        if (p.state === 'EMPTY') { p.state = 'WATER'; p.boilAt = S.t + WATER_MS; A.playSfx('pour', { vol: 0.7 }); S.cursor = null; }
        else S.cursor = null;
      } else if (!hit || hit.type !== 'kettle') S.cursor = null;
      return;
    }
    if (S.cursor && typeof S.cursor === 'string' && S.cursor !== 'kettle' && isIngredient(S.cursor)) {
      if (hit && hit.type === 'pot') {
        var p2 = potOf(hit.i);
        if (addIngredient(p2, S.cursor)) { A.playSfx('clack', { vol: 0.25, rate: 1.2 }); S.cursor = null; }
        else S.cursor = null;
      } else S.cursor = null;
      return;
    }
    if (S.cursor && typeof S.cursor === 'object') {
      if (hit && hit.type === 'customer') {
        if (!servePotToSeat(S.cursor.flags, hit.seat)) { /* keep bowl */ }
      } else if (hit && hit.type === 'pot') {
        S.cursor = null;
      } else S.cursor = null;
      return;
    }
    // no cursor: select / interact
    if (hit && hit.type === 'kettle') { S.cursor = 'kettle'; return; }
    if (hit && hit.type === 'ing') { S.cursor = hit.name; return; }
    if (hit && hit.type === 'pot') {
      var p3 = potOf(hit.i);
      if (p3.state === 'DONE') {
        var fl = {}; for (var fi = 0; fi < RM.ALL_ING.length; fi++) { var fk = RM.ALL_ING[fi]; if (p3[fk]) fl[fk] = true; }
        S.cursor = { bowl: hit.i, flags: fl };
        S.pots[hit.i] = newPot();
        A.playSfx('clack', { vol: 0.5 });
      } else if (p3.state !== 'EMPTY') {
        S.pots[hit.i] = newPot();
      }
    }
  }
  function fireEvent(id) {
    var t = S.t, c = S.c, dur = 0.9;
    S.rngSeed = (S.rngSeed * 1103515245 + 12345) & 0x7fffffff;
    var r = rnd(S.rngSeed);
    var activeSeats = [];
    for (var i = 0; i < 3; i++) if (S.seats[i] && S.seats[i].state === 'active') activeSeats.push(i);
    switch (id) {
      case 'icon_flicker':
        if (activeSeats.length) {
          var st = activeSeats[Math.floor(r() * activeSeats.length)];
          var items = S.seats[st].order.items;
          S.ev = { id: id, until: t + 260, seat: st, item: Math.floor(r() * items.length),
            glyph: ['glyph_eye', 'glyph_teeth', 'glyph_hair', 'glyph_hand'][Math.floor(r() * 4)] };
        }
        break;
      case 'patience_jump':
        if (activeSeats.length) {
          var st2 = activeSeats[Math.floor(r() * activeSeats.length)];
          var cu = S.seats[st2];
          if (!cu.special) cu.patience *= (0.6 + 0.25 * r());
          S.ev = { id: id, until: t + 200 };
        }
        break;
      case 'face_warp':
        if (activeSeats.length) S.ev = { id: id, until: t + (S.day >= 3 ? 700 + 700 * r() : 380 + 420 * r()), seat: activeSeats[Math.floor(r() * activeSeats.length)], k: 0.5 + 0.5 * r() };
        break;
      case 'wrong_sprite':
        S.ev = { id: id, until: t + 140 }; A.playSfx('glitch', { vol: 0.22, rate: 1.3 });
        break;
      case 'screen_tear': S.ev = { id: id, until: t + 90 }; break;
      case 'crt_flash': S.ev = { id: id, until: t + 60 }; break;
      case 'memory_tiles': S.ev = { id: id, until: t + 70 }; break;
      case 'timer_race': S.ev = { id: id, until: t + 1200 }; break;
      case 'music_warp': S.ev = { id: id, until: t + 1100 }; break;
      case 'steam_hand': S.ev = { id: id, until: t + (S.day >= 3 ? 1600 : 800) }; break;
      case 'backdrop_guest': S.ev = { id: id, until: t + 1200 }; break;
      case 'vanish':
        if (activeSeats.length) S.ev = { id: id, until: t + 520, seat: activeSeats[Math.floor(r() * activeSeats.length)] };
        break;
      case 'censored': S.ev = { id: id, until: t + 1500, x: 300 + Math.floor(r() * 140) }; break;
      default: S.ev = { id: id, until: t + dur };
    }
  }

  // ---------------- update ----------------
  function updatePlay(dt) {
    var t = S.t;
    // day change
    var day = RM.dayAt(t);
    if (day && day !== S.day) { S.day = day; S.bannerUntil = t + 1500; }
    // arrivals
    if (day) {
      var arr = RM.arrivals(day);
      while (S.arrivalIdx[day] < arr.length && t >= arr[S.arrivalIdx[day]]) {
        enqueue(day, S.arrivalIdx[day], false);
        S.arrivalIdx[day]++;
      }
    }
    if (!S.donggyun && t >= RM.donngyunArrival()) { S.donggyun = true; enqueue(2, 99, true); }
    placeQueue();
    // customers
    for (var i = 0; i < 3; i++) {
      var cu = S.seats[i]; if (!cu) continue;
      if (cu.state === 'active' && !cu.special) {
        cu.patience -= dt * RM.patienceMult(t);
        if (cu.patience <= 0) { cu.state = 'leave'; cu.mood = 'sad'; cu.leaveAt = t + 600; A.playSfx('clack', { vol: 0.2, rate: 0.6 }); }
      } else if (cu.state === 'happy' && t >= cu.happyUntil) { S.seats[i] = null; }
      else if (cu.state === 'leave' && t >= cu.leaveAt) { S.seats[i] = null; }
      if (cu.shakeUntil && t > cu.shakeUntil) { cu.shakeUntil = 0; cu.mood = 'idle'; }
    }
    // pots
    for (var p = 0; p < 3; p++) {
      var pot = S.pots[p];
      if (pot.state === 'WATER' && t >= pot.boilAt) pot.state = 'BOIL';
      if (pot.state === 'COOK' && t >= pot.cookStart + COOK_MS) pot.state = 'DONE';
    }
    // boiling loop
    var anyBoil = false;
    for (var b = 0; b < 3; b++) if (S.pots[b].state === 'BOIL' || S.pots[b].state === 'COOK') anyBoil = true;
    if (anyBoil && !A.boilSrc) { A.startBoil(); if (A.boilGain) A.boilGain.gain.setTargetAtTime(0.25, A.ctx.currentTime, 0.2); }
    else if (!anyBoil && A.boilSrc) A.stopLoop('boil');
    // corruption
    S.c = RM.corruptAt(t);
    if (S.ev && t >= S.ev.until) S.ev = null;
    if (!S.pendingEv && t >= S.nextEvT) { var e = RM.nextEvent(t); S.pendingEv = e; S.nextEvT = e.t; }
    if (S.pendingEv && !S.pre && t >= S.pendingEv.t - 260) {
      S.pre = { id: S.pendingEv.id, until: S.pendingEv.t };
      S.animFreeze = t; A.duck(true);
    }
    if (S.pendingEv && t >= S.pendingEv.t) {
      fireEvent(S.pendingEv.id); S.pendingEv = null; S.pre = null; A.duck(false);
      S.nextEvT = RM.nextEvent(t).t;
    }
    // audio warp (day 3 floor + momentary music_warp events on top)
    var mw = S.ev && S.ev.id === 'music_warp';
    var rate = Math.min(2.4, RM.musicRate(t) + (mw ? 0.35 : 0));
    var cents = Math.min(80, 80 * S.c + (mw ? 45 : 0));
    var cutoff = 20000 - 18800 * Math.min(1, S.c);
    var broken = smooth(0.3, 0.75, S.c) * 0.9;
    var hissG = S.c > 0.35 ? (S.c - 0.35) * 0.38 : 0;
    A.setWarp(rate, cents, cutoff, broken, hissG);
    // particles
    for (var k = S.particles.length - 1; k >= 0; k--) {
      var pt = S.particles[k];
      var f = clamp((t - pt.t0) / pt.dur, 0, 1);
      pt.x = pt.x + (pt.tx - pt.x) * 0.08 + Math.sin(f * 6 + pt.d) * 1.5;
      pt.y = pt.y + (pt.ty - pt.y) * 0.08 - Math.sin(f * Math.PI) * 14;
      pt.a = 1 - f * 0.5;
      if (f >= 1) S.particles.splice(k, 1);
    }
    // anim time (frozen during pre-tension)
    S.animT = S.pre ? S.animFreeze : t;
    // phase switch
    if (t >= RM.CLOCK[3]) enterFinale();
  }
  function enterFinale() {
    S.mode = 'finale'; cv.dataset.mode = 'finale';
    S.finalePhase = ''; S.cleanFinale = true; S.blackDone = false;
    S.ev = null; S.pre = null; S.pendingEv = null; S.cursor = null; S.c = 0;
    S.particles.length = 0;
    A.duck(false); A.stopLoop('boil'); A.hardStop();
    try { if (A.master) A.master.gain.setValueAtTime(0.7, A.ctx.currentTime); } catch (e) {}
    // spotless reset: no pots, no queue, two clean regular guests, middle seat reserved for the photo
    S.pots = [newPot(), newPot(), newPot()];
    S.queue.length = 0;
    S.seats = [cleanCustomer(0, 0), { kim: true, state: 'active', kimS: 0.78, bob: 0, seed: 5 }, cleanCustomer(2, 2)];
    S.kimX = 1120; S.kimS = 0.78;
    A.startBgm();
    A.setWarp(1, 0, 20000, 0, 0);
  }
  function updateFinale() {
    var ph = RM.finalePhase(S.t);
    if (ph.id === S.finalePhase) return;
    S.finalePhase = ph.id;
    if (ph.id === 'scream') {
      S.screamStarted = true;
      A.startScreamMix();
    } else if (ph.id === 'black') {
      A.hardStop(); S.blackDone = true;
      try { if (A.master) A.master.gain.setValueAtTime(0.7, A.ctx.currentTime); } catch (e) {}
    }
  }

  // ---------------- render ----------------
  function scanlines(g2, alpha) {
    g2.save(); g2.fillStyle = 'rgba(0,0,0,' + alpha + ')';
    for (var y = 0; y < CH; y += 4) g2.fillRect(0, y, CW, 2);
    g2.restore();
  }
  function iris(g2, r, strength) {
    var grad = g2.createRadialGradient(CW / 2, CH / 2, Math.max(1, r * 0.55), CW / 2, CH / 2, Math.max(2, r));
    grad.addColorStop(0, 'rgba(0,0,0,0)');
    grad.addColorStop(1, 'rgba(0,0,0,' + strength + ')');
    g2.fillStyle = grad; g2.fillRect(0, 0, CW, CH);
  }
  function glitchShift(str) {
    if (reduced) { g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(0, 0, CW, CH); return; }
    var tmp = S.tearCanvas || (S.tearCanvas = document.createElement('canvas'));
    if (tmp.width !== CW) { tmp.width = CW; tmp.height = CH; }
    var tg = tmp.getContext('2d');
    tg.drawImage(cv, 0, 0, CW, CH);
    for (var sl = 0; sl < 6; sl++) {
      var sy = sl * 90, dx = (sl % 2 ? 1 : -1) * Math.round((5 + sl * 4) * str);
      g.drawImage(tmp, 0, sy, CW, 90, dx, sy, CW, 90);
    }
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(0.3, 0.18 * str);
    g.drawImage(tmp, 9 * str, 0); g.restore();
  }
  function renderFinale() {
    var t = S.t, ph = RM.finalePhase(t), id = ph.id, k = ph.k;
    if (id === 'clean' || id === 'arrive') {
      if (id === 'arrive') {
        var e = k * k * (3 - 2 * k);
        S.kimX = 1120 + (726 - 1120) * e;
        S.kimS = 0.78 + 0.22 * e;
        if (S.seats[1] && S.seats[1].kim) S.seats[1].kimS = S.kimS;
      }
      drawScene(g, { animT: S.t, noCursor: true });
      return;
    }
    if (id === 'scream') {
      var frame = Math.floor(k * 42);
      var r = rnd(Math.floor(t / 40) * 31 + 5);
      var jx = Math.round((r() - 0.5) * (reduced ? 6 : 26)), jy = Math.round((r() - 0.5) * (reduced ? 6 : 20));
      var zoom = 1.04 + 0.3 * k + (frame % 2 ? 0.05 : 0);
      g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
      if (A.kimFull) {
        var im = A.kimFull, iw = 720, ih = 960;
        var sc = Math.max(CW / iw, CH / ih) * zoom;
        var dw = iw * sc, dh = ih * sc;
        g.save();
        g.translate(CW / 2 + jx, CH / 2 + jy);
        g.scale(frame % 3 === 0 ? -1 : 1, 1);
        g.drawImage(im, -dw / 2, -dh / 2 - 40 * zoom, dw, dh);
        g.globalCompositeOperation = 'lighter';
        g.globalAlpha = 0.32; g.drawImage(im, -dw / 2 + 16, -dh / 2 - 40 * zoom, dw, dh);
        g.globalAlpha = 0.22; g.drawImage(im, -dw / 2 - 16, -dh / 2 - 40 * zoom, dw, dh);
        g.restore();
        if (!reduced && (frame % 4 === 0 || frame % 7 === 0)) {
          var tmp = S.burstCanvas || (S.burstCanvas = document.createElement('canvas'));
          if (tmp.width !== CW) { tmp.width = CW; tmp.height = CH; }
          var tg = tmp.getContext('2d');
          tg.drawImage(cv, 0, 0, CW, CH);
          for (var sl = 0; sl < 4; sl++) { var sy = sl * 135, sh = (frame % 2 ? 1 : -1) * (10 + frame * 2 % 26); g.drawImage(tmp, 0, sy, CW, 135, sh, sy, CW, 135); }
        }
      } else { g.fillStyle = '#2a0d0b'; g.fillRect(0, 0, CW, CH); }
      // chromatic split: red and cyan ghost copies
      var tc = S.screamCanvas || (S.screamCanvas = document.createElement('canvas'));
      if (tc.width !== CW) { tc.width = CW; tc.height = CH; }
      var tcg = tc.getContext('2d');
      tcg.globalCompositeOperation = 'source-over'; tcg.drawImage(cv, 0, 0, CW, CH);
      tcg.globalCompositeOperation = 'multiply'; tcg.fillStyle = 'rgb(255,70,60)'; tcg.fillRect(0, 0, CW, CH);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(tc, 14, 0); g.restore();
      tcg.globalCompositeOperation = 'source-over'; tcg.drawImage(cv, 0, 0, CW, CH);
      tcg.globalCompositeOperation = 'multiply'; tcg.fillStyle = 'rgb(60,225,255)'; tcg.fillRect(0, 0, CW, CH);
      g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.6; g.drawImage(tc, -14, 0); g.restore();
      scanlines(g, 0.42);
      if (frame < 3) { g.fillStyle = 'rgba(255,255,255,' + (frame === 0 ? 0.85 : frame === 1 ? 0.5 : 0.25) + ')'; g.fillRect(0, 0, CW, CH); }
      if (frame % 9 === 4) { g.save(); g.globalCompositeOperation = 'difference'; g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH); g.restore(); }
      if (k > 0.9) { g.fillStyle = 'rgba(0,0,0,' + ((k - 0.9) / 0.1).toFixed(3) + ')'; g.fillRect(0, 0, CW, CH); }
      return;
    }
    g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
    if (!S.blackDone) { A.hardStop(); S.blackDone = true; }
  }
  function renderPlay() {
    drawScene(g, { animT: S.animT });
    if (S.c > 0.35) {
      scanlines(g, 0.04 + 0.12 * (S.c - 0.35) / 0.65);
      var vg = g.createRadialGradient(480, 270, 220, 480, 270, 620);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,' + (0.35 * (S.c - 0.35) / 0.65).toFixed(3) + ')');
      g.fillStyle = vg; g.fillRect(0, 0, CW, CH);
    }
    // pre-tension vignette
    if (S.pre) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, 0, CW, CH); }
    // post fx events
    if (S.ev) {
      var id = S.ev.id;
      if (id === 'screen_tear') glitchShift(1.5);
      else if (id === 'crt_flash') {
        g.save(); g.globalCompositeOperation = 'difference'; g.globalAlpha = reduced ? 0.15 : 0.55; g.fillStyle = '#fff'; g.fillRect(0, 0, CW, CH); g.restore();
      } else if (id === 'memory_tiles') {
        var cols = ['#ff2a6d', '#2de2e6', '#1a1a1a'];
        g.save(); g.globalAlpha = reduced ? 0.15 : 0.75;
        for (var ty = 0; ty < 320; ty += 16) for (var tx = 0; tx < CW; tx += 16) {
          if (((tx + ty) / 16) % 3 === 0) { g.fillStyle = cols[(((tx + ty) / 16) | 0) % 3]; g.fillRect(tx, ty, 16, 16); }
        }
        g.restore();
      }
    }
    // day 3 automatic micro-glitches
    if (RM.dayAt(S.t) === 3) {
      var mp = S.t % 2900;
      if (mp < 65) glitchShift(0.8 + 0.4 * Math.sin(S.t * 0.7));
      else if (mp > 1300 && mp < 1326) { g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 80 + (mp - 1300) * 12, CW, 30); }
    }
  }
  function renderIntro() {
    var t = S.introT;
    g.fillStyle = '#1a110b'; g.fillRect(0, 0, CW, CH);
    var gr = g.createRadialGradient(480, 240, 60, 480, 270, 520);
    gr.addColorStop(0, 'rgba(255,214,170,0.18)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
    g.fillStyle = '#ffe9c9'; g.font = '700 64px "Black Han Sans", "Noto Sans KR", "Noto Sans CJK KR", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(TITLE, 480, 200);
    // pulsing play triangle
    var pulse = 1 + 0.08 * Math.sin(t / 300);
    g.save(); g.translate(480, 340); g.scale(pulse, pulse);
    g.fillStyle = '#ffd08a';
    g.beginPath(); g.moveTo(-26, -34); g.lineTo(40, 0); g.lineTo(-26, 34); g.closePath(); g.fill();
    g.restore();
    if (S.mode === 'loading') {
      g.strokeStyle = 'rgba(255,233,201,0.8)'; g.lineWidth = 5;
      g.beginPath(); g.arc(480, 440, 22, S.loadArc, S.loadArc + 4.2); g.stroke();
    }
  }
  function render() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (S.mode === 'intro' || S.mode === 'loading') { renderIntro(); return; }
    if (S.mode === 'play') { renderPlay(); return; }
    if (S.mode === 'finale') { renderFinale(); return; }
    g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  }

  // ---------------- loop ----------------
  function setDataset() {
    cv.dataset.mode = S.mode;
    cv.dataset.rmt = String(Math.round(S.t));
    cv.dataset.day = String(RM.dayAt(S.t) || 0);
    cv.dataset.money = String(S.money);
    cv.dataset.corrupt = String(Math.round((S.mode === 'finale' ? 1 : S.c) * 100));
  }
  function frame(now) {
    if (!S || S.mode === 'off' || S.mode === 'done') return;
    raf = requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
    lastNow = now;
    if (S.mode === 'intro' || S.mode === 'loading') {
      S.introT += dt * 1000;
      if (S.mode === 'loading') S.loadArc += dt * 6;
      render(); setDataset();
      return;
    }
    S.t = now - S.t0;
    if (S.mode === 'play') updatePlay(dt);
    if (S.mode === 'finale') updateFinale();
    if (S.mode === 'finale' && S.t >= RM.CLOCK[4]) { finish(); return; }
    render();
    setDataset();
  }
  function startPlay() {
    S.mode = 'play';
    S.t0 = performance.now(); lastNow = S.t0; S.t = 0;
    S.nextEvT = RM.nextEvent(0).t;
    S.bannerUntil = 1500;
    S.animT = 0;
    A.startBgm();
    cv.dataset.mode = 'play';
  }
  function beginAfterLoad() {
    if (S.mode !== 'loading') return;
    startPlay();
  }
  function finish() {
    if (S.mode === 'done' || S.mode === 'off') return;
    S.mode = 'done'; cv.dataset.mode = 'done';
    if (raf) cancelAnimationFrame(raf); raf = 0;
    A.close();
    renderDone();
    try { if (EMBED && window.parent && window.parent !== window) window.parent.postMessage({ type: 'ryRamen:done' }, location.origin); } catch (e) {}
  }
  function renderDone() {
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = '#000'; g.fillRect(0, 0, CW, CH);
  }
  function closeAll() {
    if (!S) return;
    S.mode = 'off'; cv.dataset.mode = 'off';
    if (raf) cancelAnimationFrame(raf); raf = 0;
    if (A) A.close();
    renderDone();
    try { if (EMBED && window.parent && window.parent !== window) window.parent.postMessage({ type: 'ryRamen:close' }, location.origin); } catch (e) {}
  }

  // ---------------- setup / events ----------------
  function fit() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    var vw = window.innerWidth, vh = window.innerHeight;
    var sc = Math.min(vw / CW, vh / CH);
    cv.style.width = Math.max(1, Math.round(CW * sc)) + 'px';
    cv.style.height = Math.max(1, Math.round(CH * sc)) + 'px';
    cv.width = Math.round(CW * DPR); cv.height = Math.round(CH * DPR);
  }
  function toLogical(e) {
    var r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width * CW, y: (e.clientY - r.top) / r.height * CH };
  }
  function startFromIntro() {
    if (!S || S.mode !== 'intro') return;
    S.mode = 'loading'; S.loadArc = 0;
    cv.dataset.mode = 'loading';
    A.init();
    A.load().then(function () {
      if (S.mode !== 'loading') return;
      startPlay();
    });
  }
  cv.addEventListener('pointerdown', function (e) {
    if (!S) return;
    e.preventDefault();
    var p = toLogical(e);
    if (S.mode === 'intro' || S.mode === 'loading') { startFromIntro(); return; }
    if ((S.mode === 'play' || S.mode === 'finale') && p.x > 900 && p.y < 60) {
      var nowMs = performance.now();
      if (nowMs - (S.cornerAt || 0) < 700) { S.cornerAt = 0; closeAll(); return; }
      S.cornerAt = nowMs; return;
    }
    handlePointerDown(p.x, p.y);
  });
  cv.addEventListener('pointermove', function (e) {
    if (!S) return;
    var p = toLogical(e);
    S.pointer.x = p.x; S.pointer.y = p.y;
  });
  window.addEventListener('keydown', function (e) {
    if (!S) return;
    if (e.key === 'Escape') {
      if (S.mode !== 'done' && S.mode !== 'off') closeAll();
      return;
    }
    if (S.mode === 'intro') { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); startFromIntro(); } }
  });
  window.addEventListener('message', function (e) {
    if (e.origin !== location.origin) return;
    if (e.data && e.data.type === 'ryRamen:close') closeAll();
  });
  document.addEventListener('visibilitychange', function () {
    if (!S || (S.mode !== 'play' && S.mode !== 'finale')) return;
    if (document.hidden) { S.hiddenAt = performance.now(); }
    else if (S.hiddenAt) { S.t0 += performance.now() - S.hiddenAt; S.hiddenAt = 0; lastNow = performance.now(); }
  });
  window.addEventListener('resize', function () { fit(); });

  function boot() {
    A = new AudioEngine();
    S = newState();
    fit();
    lastNow = performance.now();
    cv.dataset.mode = 'intro';
    raf = requestAnimationFrame(frame);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
