/* ============================================================
 * 04_audio.js —— WebAudio 合成音效（零外部音频文件）
 * 首次用户交互后 unlock()，全程 try/catch；
 * 音效有节流，避免 40 只僵尸同时开枪把 AudioContext 打爆。
 * ============================================================ */
(function () {
  var AC = null, master = null, noiseBuf = null;
  var lastPlay = {};   // name -> 时间戳，用于节流
  var enabled = true;
  var volume = 0.55;

  function ensure() {
    if (AC) return AC;
    var C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    try {
      AC = new C();
      master = AC.createGain();
      master.gain.value = volume;
      master.connect(AC.destination);
    } catch (e) { AC = null; }
    return AC;
  }

  function getNoise(ac) {
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ac.sampleRate * 0.7);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    return noiseBuf;
  }

  /* 单音：频率可滑动，抛物线包络 */
  function blip(f0, f1, dur, type, vol, delay) {
    var ac = ensure();
    if (!ac || !enabled) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, f0), t0);
      if (f1 && f1 !== f0) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      }
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0001, vol), t0 + Math.min(0.012, dur * 0.3));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function noise(dur, vol, freq, delay) {
    var ac = ensure();
    if (!ac || !enabled) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var src = ac.createBufferSource();
      src.buffer = getNoise(ac);
      var f = ac.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(freq || 1400, t0);
      var g = ac.createGain();
      g.gain.setValueAtTime(vol || 0.3, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f); f.connect(g); g.connect(master);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  var SFX = {
    click: function () { blip(680, 520, 0.05, 'square', 0.10); },
    plant: function () { blip(200, 92, 0.13, 'sine', 0.26); noise(0.09, 0.14, 900); },
    shovel: function () { blip(320, 120, 0.14, 'triangle', 0.2); },
    sun: function () {
      blip(880, 1320, 0.1, 'triangle', 0.16);
      blip(1320, 1560, 0.1, 'sine', 0.10, 0.06);
    },
    shoot: function () { blip(560, 300, 0.07, 'square', 0.075); },
    shootBig: function () { blip(420, 180, 0.12, 'sawtooth', 0.09); noise(0.1, 0.1, 700); },
    hit: function () { noise(0.06, 0.11, 2200); },
    chomp: function () { blip(150, 70, 0.16, 'square', 0.2); noise(0.12, 0.14, 600); },
    boom: function () {
      noise(0.5, 0.42, 900);
      blip(160, 40, 0.5, 'sine', 0.34);
    },
    freeze: function () {
      blip(1200, 1900, 0.14, 'sine', 0.09);
      blip(900, 1400, 0.18, 'triangle', 0.05, 0.03);
    },
    fuse: function () {
      blip(300, 900, 0.30, 'triangle', 0.16);
      blip(600, 1500, 0.34, 'sine', 0.10, 0.05);
      blip(1500, 2200, 0.22, 'sine', 0.06, 0.16);
    },
    fuseZ: function () {
      blip(700, 120, 0.42, 'sawtooth', 0.16);
      noise(0.3, 0.16, 500);
    },
    cart: function () {
      noise(0.6, 0.22, 1800);
      blip(120, 240, 0.4, 'sawtooth', 0.12);
    },
    groan: function () { blip(150, 110, 0.26, 'sawtooth', 0.045); },
    boss: function () {
      blip(90, 60, 0.9, 'sawtooth', 0.24);
      noise(0.8, 0.2, 300);
    },
    win: function () {
      var n = [523, 659, 784, 1046];
      for (var i = 0; i < n.length; i++) blip(n[i], n[i], 0.22, 'triangle', 0.18, i * 0.11);
    },
    lose: function () {
      var n = [392, 330, 262, 196];
      for (var i = 0; i < n.length; i++) blip(n[i], n[i] * 0.98, 0.3, 'sawtooth', 0.14, i * 0.14);
    },
    flag: function () {
      blip(440, 660, 0.18, 'triangle', 0.14);
      blip(660, 880, 0.2, 'triangle', 0.12, 0.1);
    },
    unlock: function () { blip(520, 1040, 0.3, 'sine', 0.16); }
  };

  PVZ.sfx = {
    unlock: function () {
      var ac = ensure();
      if (ac && ac.state === 'suspended') { try { ac.resume(); } catch (e) {} }
    },
    play: function (name, minGap) {
      if (!enabled) return;
      var now = (window.performance && performance.now()) || Date.now();
      var gap = minGap == null ? 35 : minGap;
      if (lastPlay[name] && now - lastPlay[name] < gap) return;
      lastPlay[name] = now;
      var f = SFX[name];
      if (f) f();
    },
    setEnabled: function (v) {
      enabled = !!v;
      if (!enabled && master) master.gain.value = 0;
      else if (master) master.gain.value = volume;
    },
    isEnabled: function () { return enabled; }
  };
})();
