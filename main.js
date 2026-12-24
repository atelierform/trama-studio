/* Trama Studio: interactions
   No dependencies. Everything degrades to readable content without JS. */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hero3d = null, cfg3d = null;
  var shot = /(\?|&)shot=1/.test(location.search);
  if (shot) {
    document.documentElement.classList.add('shot');
    [].slice.call(document.querySelectorAll('img[loading="lazy"]')).forEach(function (im) { im.loading = 'eager'; });
  }

  /* ---------- intro ---------- */
  function ready() {
    requestAnimationFrame(function () {
      document.body.classList.add('is-ready');
    });
  }
  if (document.readyState === 'complete') ready();
  else window.addEventListener('load', ready, { once: true });
  // fallback so the hero never stays hidden
  setTimeout(function () { document.body.classList.add('is-ready'); }, 1200);

  /* ---------- header + rail ---------- */
  var head = document.getElementById('head');
  var hero = document.querySelector('.hero');
  var railFill = document.querySelector('.rail__fill');
  var railCap = document.querySelector('.rail__cap');
  var heroMedia = document.querySelector('.hero__media');

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var y = window.pageYOffset || document.documentElement.scrollTop;
      if (head) {
        head.classList.toggle('is-scrolled', y > 40);
        var hh = hero ? hero.offsetHeight : 600;
        head.classList.toggle('is-over', y < hh - 90);
      }
      var doc = document.documentElement;
      var max = (doc.scrollHeight - window.innerHeight) || 1;
      var p = Math.min(1, Math.max(0, y / max));
      if (railFill) railFill.style.height = (p * 100) + '%';
      if (railCap) railCap.style.top = 'calc(' + (p * 100) + '% - 3px)';
      if (heroMedia && !reduce && !(heroEl && heroEl.classList.contains('gl-on')) && y < (hero ? hero.offsetHeight : 900)) {
        heroMedia.style.transform = 'translate3d(0,' + (y * 0.16).toFixed(1) + 'px,0)';
      }
      driveReel();
      driveParallax();
      if (hero3d && heroPin) {
        var pinH = heroPin.offsetHeight - window.innerHeight;
        hero3d.setProgress(pinH > 0 ? y / pinH : 0);
      }
      ticking = false;
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- reveal on scroll ---------- */
  var reveals = [].slice.call(document.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) {
          e.target.classList.add('is-in');
          io.unobserve(e.target);
        }
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- the wall sizing tool ---------- */
  var svgScene = document.getElementById('scene');
  var wallW = document.getElementById('wallW');
  var wallH = document.getElementById('wallH');
  var vW = document.getElementById('vW');
  var vH = document.getElementById('vH');
  var outW = document.getElementById('outW');
  var outH = document.getElementById('outH');
  var outNote = document.getElementById('outNote');
  var copyBtn = document.getElementById('copyBtn');
  var chips = [].slice.call(document.querySelectorAll('.chip'));

  var state = { place: 'sofa', shape: 'landscape', tone: 'cream', light: 0.4 };
  var SHAPE = { portrait: 1.25, square: 1, landscape: 0.62 }; // height = width * k
  var PLACE = {
    sofa: { label: 'فوق كنبة', ratio: 0.62, note: 'فوق الكنبة' },
    bed:  { label: 'فوق سرير', ratio: 0.52, note: 'فوق السرير' },
    alone:{ label: 'على الحيطة لوحدها', ratio: 0.5, note: 'على الحيطة' }
  };

  // plot box inside the svg viewBox
  var P = { x: 74, y: 34, w: 528, h: 366, floor: 400 };
  var INK = '#1C1611', SOFT = '#6E5F4C', RUST = '#B04A25', PAPER = '#FBF6EC';

  function n(v) { return Math.round(v); }
  function num(v) { return String(v); }

  function compute(W, H) {
    var place = PLACE[state.place];
    var furnW = state.place === 'bed' ? Math.min(160, W * 0.6) : W * 0.75;
    if (state.place === 'alone') furnW = 0;
    var pieceW = W * place.ratio;
    var pieceH = pieceW * SHAPE[state.shape];
    var furnH = state.place === 'bed' ? 50 : 85;
    var zoneBottom = state.place === 'alone' ? 20 : furnH + 18; // cm from floor
    var zoneTop = H - 18;
    var zone = zoneTop - zoneBottom;
    var scaled = false;
    if (pieceH > zone) { scaled = true; var k = zone / pieceH; pieceH = pieceH * k; pieceW = pieceW * k; }
    // round to nearest 5 cm
    pieceW = Math.max(30, Math.round(pieceW / 5) * 5);
    pieceH = Math.max(30, Math.round(pieceH / 5) * 5);
    var bottom = zoneBottom + Math.max(0, (zone - pieceH) / 2);
    if (state.place !== 'alone') bottom = Math.max(zoneBottom, furnH + 20);
    if (bottom + pieceH > zoneTop) bottom = zoneTop - pieceH;
    return { W: W, H: H, furnW: furnW, furnH: furnH, pw: pieceW, ph: pieceH, bottom: bottom, scaled: scaled, zone: zone };
  }

  function render() {
    var W = +wallW.value, H = +wallH.value;
    var d = compute(W, H);
    var s = Math.min(P.w / W, P.h / H);
    var wallWpx = W * s, wallHpx = H * s;
    var wx = P.x + (P.w - wallWpx) / 2;
    var wy = P.floor - wallHpx;
    var cx = wx + wallWpx / 2;
    function px(cm) { return wy + wallHpx - cm * s; }   // cm from floor -> svg y

    var el = [];
    // wall
    el.push('<rect x="' + n(wx) + '" y="' + n(wy) + '" width="' + n(wallWpx) + '" height="' + n(wallHpx) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.2"/>');
    // corner registration marks
    [[wx, wy, 1, 1], [wx + wallWpx, wy, -1, 1], [wx, wy + wallHpx, 1, -1], [wx + wallWpx, wy + wallHpx, -1, -1]].forEach(function (c) {
      el.push('<path d="M' + n(c[0] + c[2] * 14) + ' ' + n(c[1]) + 'H' + n(c[0]) + 'V' + n(c[1] + c[3] * 14) + '" fill="none" stroke="' + SOFT + '" stroke-width="1"/>');
    });
    // floor + hatching
    el.push('<line x1="' + n(wx - 26) + '" y1="' + P.floor + '" x2="' + n(wx + wallWpx + 26) + '" y2="' + P.floor + '" stroke="' + INK + '" stroke-width="1.4"/>');
    for (var i = 0; i < 9; i++) {
      var hx = wx - 20 + i * ((wallWpx + 40) / 8);
      el.push('<line x1="' + n(hx) + '" y1="' + P.floor + '" x2="' + n(hx - 9) + '" y2="' + (P.floor + 9) + '" stroke="' + SOFT + '" stroke-width=".8" opacity=".55"/>');
    }

    // furniture
    if (state.place === 'sofa' || state.place === 'bed') {
      var fw = Math.min(d.furnW, W * 0.92) * s;
      var fx = cx - fw / 2;
      var fy = P.floor - d.furnH * s;
      if (state.place === 'sofa') {
        el.push('<path d="M' + n(fx) + ' ' + P.floor + ' V' + n(fy + 26 * s) + ' q0 -10 ' + n(12 * s) + ' -10 H' + n(fx + fw - 12 * s) + ' q' + n(12 * s) + ' 0 ' + n(12 * s) + ' 10 V' + P.floor + '" fill="none" stroke="' + SOFT + '" stroke-width="1.2"/>');
        el.push('<line x1="' + n(fx + 8 * s) + '" y1="' + n(fy + 40 * s) + '" x2="' + n(fx + fw - 8 * s) + '" y2="' + n(fy + 40 * s) + '" stroke="' + SOFT + '" stroke-width=".9" opacity=".7"/>');
      } else {
        el.push('<rect x="' + n(fx) + '" y="' + n(fy) + '" width="' + n(fw) + '" height="' + n(d.furnH * s) + '" fill="none" stroke="' + SOFT + '" stroke-width="1.2"/>');
        el.push('<line x1="' + n(fx + fw * 0.5) + '" y1="' + n(fy) + '" x2="' + n(fx + fw * 0.5) + '" y2="' + n(fy + d.furnH * s) + '" stroke="' + SOFT + '" stroke-width=".9" opacity=".6"/>');
        el.push('<rect x="' + n(fx + fw * 0.08) + '" y="' + n(fy + 6 * s) + '" width="' + n(fw * 0.34) + '" height="' + n(12 * s) + '" fill="none" stroke="' + SOFT + '" stroke-width=".8" opacity=".7"/>');
        el.push('<rect x="' + n(fx + fw * 0.58) + '" y="' + n(fy + 6 * s) + '" width="' + n(fw * 0.34) + '" height="' + n(12 * s) + '" fill="none" stroke="' + SOFT + '" stroke-width=".8" opacity=".7"/>');
      }
    }

    // piece
    var pwPx = d.pw * s, phPx = d.ph * s;
    var px0 = cx - pwPx / 2;
    var py0 = px(d.bottom + d.ph);
    var rodOver = Math.min(14, pwPx * 0.06);
    el.push('<line x1="' + n(px0 - rodOver) + '" y1="' + n(py0 - 9) + '" x2="' + n(px0 + pwPx + rodOver) + '" y2="' + n(py0 - 9) + '" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>');
    el.push('<rect x="' + n(px0) + '" y="' + n(py0) + '" width="' + n(pwPx) + '" height="' + n(phPx) + '" fill="' + RUST + '" fill-opacity=".13" stroke="' + RUST + '" stroke-width="1.4"/>');
    var lines = Math.max(3, Math.min(14, Math.floor(phPx / 12)));
    for (var j = 1; j < lines; j++) {
      var ly = py0 + (phPx / lines) * j;
      el.push('<line x1="' + n(px0 + 2) + '" y1="' + n(ly) + '" x2="' + n(px0 + pwPx - 2) + '" y2="' + n(ly) + '" stroke="' + RUST + '" stroke-width=".7" opacity=".28"/>');
    }
    var fr = Math.max(4, Math.min(12, Math.floor(pwPx / 10)));
    for (var k = 0; k < fr; k++) {
      var fx2 = px0 + (pwPx / fr) * (k + 0.5);
      el.push('<line x1="' + n(fx2) + '" y1="' + n(py0 + phPx) + '" x2="' + n(fx2) + '" y2="' + n(py0 + phPx + 11) + '" stroke="' + RUST + '" stroke-width="1" opacity=".6"/>');
    }

    // centre line at the piece's middle
    var midY = py0 + phPx / 2;
    var midCm = Math.round(d.bottom + d.ph / 2);
    el.push('<line x1="' + n(wx) + '" y1="' + n(midY) + '" x2="' + n(wx + wallWpx) + '" y2="' + n(midY) + '" stroke="' + SOFT + '" stroke-width=".8" stroke-dasharray="4 4" opacity=".85"/>');
    el.push('<text x="' + n(wx + wallWpx - 8) + '" y="' + n(midY - 7) + '" font-family="IBM Plex Mono, monospace" font-size="9.5" fill="' + SOFT + '" direction="rtl" text-anchor="start">مركز ' + midCm + ' سم</text>');

    // width dimension (below the floor)
    var dy = P.floor + 34;
    el.push('<line x1="' + n(wx) + '" y1="' + dy + '" x2="' + n(wx + wallWpx) + '" y2="' + dy + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<line x1="' + n(wx) + '" y1="' + (dy - 4) + '" x2="' + n(wx) + '" y2="' + (dy + 4) + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<line x1="' + n(wx + wallWpx) + '" y1="' + (dy - 4) + '" x2="' + n(wx + wallWpx) + '" y2="' + (dy + 4) + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<text x="' + n(cx) + '" y="' + (dy + 16) + '" font-family="IBM Plex Mono, monospace" font-size="10" fill="' + SOFT + '" direction="ltr" text-anchor="middle">' + W + ' cm</text>');

    // height dimension (inline-start of the wall)
    var dx = wx - 30;
    el.push('<line x1="' + dx + '" y1="' + n(wy) + '" x2="' + dx + '" y2="' + n(wy + wallHpx) + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<line x1="' + (dx - 4) + '" y1="' + n(wy) + '" x2="' + (dx + 4) + '" y2="' + n(wy) + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<line x1="' + (dx - 4) + '" y1="' + n(wy + wallHpx) + '" x2="' + (dx + 4) + '" y2="' + n(wy + wallHpx) + '" stroke="' + SOFT + '" stroke-width=".9"/>');
    el.push('<text x="' + (dx - 8) + '" y="' + n(wy + wallHpx / 2) + '" font-family="IBM Plex Mono, monospace" font-size="10" fill="' + SOFT + '" direction="ltr" text-anchor="end">' + H + ' cm</text>');

    svgScene.innerHTML = el.join('');

    // readouts
    vW.textContent = num(W);
    vH.textContent = num(H);
    outW.textContent = num(d.pw);
    outH.textContent = num(d.ph);

    var pct = Math.round(PLACE[state.place].ratio * 100);
    var note;
    if (d.scaled) {
      note = 'المساحة المتاحة ' + PLACE[state.place].note + ' محدودة، فالمقاس اتظبط عشان يفضل مجال حوالين القطعة. لو عايز عرض أكبر، جرّب شكل مربّع أو عرضي.';
    } else if (state.place === 'alone') {
      note = 'القطعة لوحدها على حيطة عرضها ' + W + ' سم: حوالي ' + pct + '٪ من العرض، والمركز على ' + midCm + ' سم من الأرض.';
    } else {
      note = 'القطعة ' + PLACE[state.place].note + ' بعرض حوالي ' + pct + '٪ من عرض الحيطة، وبينها وبين الأرضية ' + Math.round(d.bottom) + ' سم.';
    }
    outNote.textContent = note;

    if (cfg3d) cfg3d.update({ wallW: W, wallH: H, pw: d.pw, ph: d.ph, bottomCm: d.bottom, place: state.place, tone: state.tone, light: state.light });

    copyBtn.dataset.text = 'أهلاً تراما ستوديو، عندي حيطة عرضها ' + W + ' سم وارتفاعها ' + H + ' سم، '
      + 'وعايز قطعة ' + PLACE[state.place].label + '. '
      + 'المقاس المقترح من الموقع حوالي ' + d.pw + ' × ' + d.ph + ' سم. ممكن نراجع المقاس والتصميم مع بعض؟';
  }

  if (svgScene && wallW && wallH) {
    wallW.addEventListener('input', render);
    wallH.addEventListener('input', render);
    chips.forEach(function (c) {
      c.addEventListener('click', function () {
        var group = c.hasAttribute('data-place') ? 'place' : 'shape';
        [].slice.call(document.querySelectorAll('.chip[' + (group === 'place' ? 'data-place' : 'data-shape') + ']')).forEach(function (o) {
          o.setAttribute('aria-pressed', String(o === c));
        });
        state[group] = c.getAttribute(group === 'place' ? 'data-place' : 'data-shape');
        render();
      });
    });
    render();
  }

  /* ---------- copy the brief ---------- */
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var text = copyBtn.dataset.text || '';
      var done = function () {
        var old = copyBtn.textContent;
        copyBtn.textContent = 'اتنسخ';
        setTimeout(function () { copyBtn.textContent = old; }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else { fallback(); }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (e) { copyBtn.textContent = 'انسخ من هنا: ' + text; }
        document.body.removeChild(ta);
      }
    });
  }

  /* ---------- 3D ---------- */
  var heroPin = document.querySelector('.hero-pin');
  var heroEl = document.querySelector('.hero');
  function start3D() {
    if (!window.Trama3D || !window.THREE) {
      if (window.console) console.warn('[trama] 3D unavailable: ' + (window.THREE ? 'scene.js missing' : 'three.js missing'));
      return;
    }
    var hc = document.getElementById('heroGL');
    if (hc) {
      try { hero3d = Trama3D.initHero(hc, {}); } catch (e) { hero3d = null; if (window.console) console.warn('[trama] hero 3D failed', e); }
      if (hero3d) {
        hero3d.resize();
        // the poster holds until the piece is actually textured, so the 3D
        // never appears as a blank card
        var reveal = function () { heroEl.classList.add('gl-on'); };
        if (location.protocol === 'file:') {
          var fb = document.createElement('script');
          fb.src = 'assets/piece-small.js';
          fb.onload = function () { hero3d.setTexture(window.TRAMA_PIECE || 'assets/img/piece-hero.jpg', reveal); };
          fb.onerror = function () { hero3d.setTexture('assets/img/piece-hero.jpg', reveal); };
          document.head.appendChild(fb);
        } else {
          hero3d.setTexture('assets/img/piece-hero.jpg', reveal);
        }
      }
    }
    var cc = document.getElementById('cfgGL');
    if (cc) {
      try { cfg3d = Trama3D.initConfig(cc); } catch (e) { cfg3d = null; if (window.console) console.warn('[trama] configurator 3D failed', e); }
      if (cfg3d) {
        document.querySelector('.tool').classList.add('gl-on');
        cfg3d.resize();
        render();
      }
    }
  }

  // load the 3D layer ourselves if the deferred scripts did not arrive,
  // so a bad path or a blocked script degrades to a warning, never to a
  // half-built hero.
  (function boot3D() {
    function go() {
      if (window.THREE && window.Trama3D) { start3D(); return; }
      var queue = window.THREE ? ['scene.js'] : ['three.min.js', 'scene.js'];
      (function next() {
        if (!queue.length) { start3D(); return; }
        var src = queue.shift();
        var sc = document.createElement('script');
        sc.src = src;
        sc.async = true;
        sc.onload = next;
        sc.onerror = function () {
          if (window.console) console.warn('[trama] could not load ' + src + ' - keeping the poster');
        };
        document.head.appendChild(sc);
      })();
    }
    // let the poster and the type paint first, then pull the 3D layer in.
    // three.js is never render-blocking, so the first screen is never empty.
    requestAnimationFrame(function () { setTimeout(go, 80); });
  })();

  /* ---------- wall tone + light ---------- */
  var swatches = [].slice.call(document.querySelectorAll('.swatch'));
  swatches.forEach(function (b) {
    b.addEventListener('click', function () {
      swatches.forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      state.tone = b.getAttribute('data-tone');
      render();
    });
  });
  var lightDir = document.getElementById('lightDir');
  if (lightDir) lightDir.addEventListener('input', function () {
    state.light = +lightDir.value / 100;
    render();
  });

  /* ---------- v2: staggered word reveal ---------- */
  [].slice.call(document.querySelectorAll('[data-split]')).forEach(function (el) {
    var txt = el.textContent.replace(/\s+/g, ' ').trim();
    if (!txt) return;
    var words = txt.split(' ');
    el.setAttribute('aria-label', txt);
    el.textContent = '';
    words.forEach(function (w, i) {
      var sp = document.createElement('span');
      sp.className = 'w';
      sp.setAttribute('aria-hidden', 'true');
      sp.style.transitionDelay = (i * 55) + 'ms';
      sp.textContent = w;
      el.appendChild(sp);
      if (i < words.length - 1) el.appendChild(document.createTextNode(' '));
    });
  });

  /* ---------- v2: horizontal reel ---------- */
  var reelPin = document.getElementById('reelPin');
  var reelTrack = document.getElementById('reelTrack');
  var reelFill = document.getElementById('reelFill');
  var reelNow = document.getElementById('reelNow');
  var reelShift = 0, reelOn = false;

  function sizeReel() {
    if (!reelPin || !reelTrack) return;
    reelOn = window.innerWidth >= 900;
    if (!reelOn) {
      reelPin.style.height = '';
      reelTrack.style.transform = '';
      reelShift = 0;
      return;
    }
    reelTrack.style.transform = 'translate3d(0,0,0)';
    var vp = reelTrack.parentNode;
    reelShift = Math.max(0, reelTrack.scrollWidth - vp.clientWidth);
    reelPin.style.height = (window.innerHeight + reelShift) + 'px';
  }
  sizeReel();
  window.addEventListener('load', sizeReel);
  window.addEventListener('resize', function () {
    clearTimeout(sizeReel._t);
    sizeReel._t = setTimeout(sizeReel, 140);
  }, { passive: true });
  if ('ResizeObserver' in window && reelTrack) {
    try { new ResizeObserver(function () { sizeReel(); }).observe(reelTrack); } catch (e) {}
  }

  function driveReel() {
    if (!reelOn || !reelPin) return;
    var r = reelPin.getBoundingClientRect();
    var span = reelPin.offsetHeight - window.innerHeight;
    var p = span > 0 ? (-r.top) / span : 0;
    p = Math.max(0, Math.min(1, p));
    reelTrack.style.transform = 'translate3d(' + (p * reelShift).toFixed(1) + 'px,0,0)';
    if (reelFill) reelFill.style.width = (p * 100).toFixed(1) + '%';
    if (reelNow) {
      var n = Math.min(4, 1 + Math.floor(p * 3.999));
      var str = n < 10 ? '0' + n : String(n);
      if (reelNow.textContent !== str) reelNow.textContent = str;
    }
  }

  /* ---------- v2: depth parallax ---------- */
  var pxItems = [].slice.call(document.querySelectorAll('[data-parallax]')).map(function (el) {
    var img = el.tagName === 'IMG' ? el : el.querySelector('img');
    return img && !el.closest('.hero') ? { el: el, img: img, k: parseFloat(el.getAttribute('data-parallax')) || 0.1 } : null;
  }).filter(Boolean);

  function driveParallax() {
    if (reduce || !pxItems) return;
    var vh = window.innerHeight;
    pxItems.forEach(function (it) {
      var r = it.el.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var c = r.top + r.height / 2 - vh / 2;
      var y = -c * it.k;
      it.img.style.transform = 'scale(1.09) translate3d(0,' + y.toFixed(1) + 'px,0)';
    });
  }

  /* ---------- v2: cursor-driven tilt ---------- */
  var fine = window.matchMedia('(hover:hover) and (pointer:fine)').matches && !reduce;
  if (fine) {
    var tiltFrame = null, tx = 0, ty = 0, tcx = 0, tcy = 0, tiltRaf = 0;
    function tiltLoop() {
      tiltRaf = 0;
      if (!tiltFrame) return;
      tcx += (tx - tcx) * 0.14;
      tcy += (ty - tcy) * 0.14;
      tiltFrame.style.transform = 'perspective(1100px) rotateX(' + tcy.toFixed(2) + 'deg) rotateY(' + tcx.toFixed(2) + 'deg)';
      if (Math.abs(tx - tcx) > 0.02 || Math.abs(ty - tcy) > 0.02) tiltRaf = requestAnimationFrame(tiltLoop);
    }
    document.addEventListener('pointermove', function (e) {
      var f = e.target.closest ? e.target.closest('.work__frame') : null;
      if (f !== tiltFrame) {
        if (tiltFrame && tiltFrame !== f) tiltFrame.style.transform = '';
        tiltFrame = f; tx = 0; ty = 0;
      }
      if (!f) return;
      var r = f.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      f.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      f.style.setProperty('--my', (py * 100).toFixed(1) + '%');
      tx = (0.5 - px) * 7; ty = (py - 0.5) * 6;
      if (!tiltRaf) tiltRaf = requestAnimationFrame(tiltLoop);
    }, { passive: true });
    document.addEventListener('pointerleave', function () {
      if (tiltFrame) { tiltFrame.style.transform = ''; tiltFrame = null; }
    });
  }

  /* ---------- v2: magnetic cursor ---------- */
  if (fine) {
    var cur = document.getElementById('cur');
    if (cur) {
      var cx = window.innerWidth / 2, cy = window.innerHeight / 2, rx = cx, ry = cy, curRaf = 0, seen = false;
      var ring = cur.querySelector('.cur__ring'), dot = cur.querySelector('.cur__dot');
      function curLoop() {
        curRaf = 0;
        rx += (cx - rx) * 0.16; ry += (cy - ry) * 0.16;
        ring.style.transform = 'translate3d(' + rx.toFixed(1) + 'px,' + ry.toFixed(1) + 'px,0)';
        dot.style.transform = 'translate3d(' + cx.toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0)';
        if (Math.abs(cx - rx) > 0.4 || Math.abs(cy - ry) > 0.4) curRaf = requestAnimationFrame(curLoop);
      }
      document.addEventListener('pointermove', function (e) {
        if (e.pointerType && e.pointerType !== 'mouse') return;
        cx = e.clientX; cy = e.clientY;
        if (!seen) { seen = true; rx = cx; ry = cy; document.documentElement.classList.add('cur-on'); }
        var hot = e.target.closest && e.target.closest('a,button,input,.work__frame,.chip,.swatch');
        cur.classList.toggle('is-hot', !!hot);
        if (!curRaf) curRaf = requestAnimationFrame(curLoop);
      }, { passive: true });
      document.addEventListener('pointerdown', function () { cur.classList.add('is-down'); });
      document.addEventListener('pointerup', function () { cur.classList.remove('is-down'); });
      window.addEventListener('blur', function () { document.documentElement.classList.remove('cur-on'); seen = false; });
    }
  }

  /* ---------- year ---------- */
  var y = document.getElementById('year');
  if (y) y.textContent = String(new Date().getFullYear());
})();
