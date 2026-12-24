/* Trama Studio: 3D scenes built on three.js (vendored, no network).
   Two scenes: the hero wall, and the sizing configurator.
   Every entry point returns null when WebGL is unavailable so the
   caller can keep the static fallback. */
(function () {
  'use strict';
  var T = window.THREE;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var small = window.matchMedia('(max-width: 700px)').matches;

  function canGL() {
    if (!T) return false;
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      return !!gl;
    } catch (e) { return false; }
  }

  function noiseCanvas(w, h, base, opts) {
    opts = opts || {};
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = base;
    x.fillRect(0, 0, w, h);
    var i, g, r, px, py;
    for (i = 0; i < (opts.blotches || 90); i++) {
      r = 20 + Math.random() * (w * 0.18);
      px = Math.random() * w; py = Math.random() * h;
      g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,' + (0.02 + Math.random() * 0.05) + ')');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g;
      x.beginPath(); x.arc(px, py, r, 0, 6.2832); x.fill();
    }
    for (i = 0; i < (opts.streaks || 0); i++) {
      px = Math.random() * w;
      x.strokeStyle = 'rgba(0,0,0,' + (0.012 + Math.random() * 0.03) + ')';
      x.lineWidth = 1 + Math.random() * 3;
      x.beginPath();
      x.moveTo(px, 0);
      x.bezierCurveTo(px + 20, h * 0.3, px - 20, h * 0.7, px + 6, h);
      x.stroke();
    }
    if (opts.grain) {
      var img = x.getImageData(0, 0, w, h), d = img.data;
      for (i = 0; i < d.length; i += 4) {
        var n = (Math.random() - 0.5) * opts.grain;
        d[i] += n; d[i + 1] += n; d[i + 2] += n;
      }
      x.putImageData(img, 0, 0);
    }
    return c;
  }

  function canvasTex(c, repeat) {
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (repeat) t.repeat.set(repeat[0], repeat[1]);
    t.anisotropy = 4;
    return t;
  }

  /* ---------------- hero ---------------- */
  function initHero(canvas, opts) {
    if (!canGL()) return null;
    var wrap = canvas.parentNode;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: !small, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return null; }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.8));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.34;
    if (!small) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFSoftShadowMap;
    }

    var scene = new T.Scene();
    scene.background = new T.Color(0x1c1410);
    scene.fog = new T.FogExp2(0x1c1410, 0.028);

    var camera = new T.PerspectiveCamera(40, 1, 0.1, 60);

    // wall
    var wallTex = canvasTex(noiseCanvas(1024, 1024, '#cbbba1', { blotches: 120, streaks: 26, grain: 14 }), [1.6, 1.1]);
    var wall = new T.Mesh(
      new T.PlaneGeometry(16, 10),
      new T.MeshStandardMaterial({ map: wallTex, color: 0xf2e6cd, roughness: 0.97, metalness: 0 })
    );
    wall.position.set(0, 0.4, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    // floor
    var floorTex = canvasTex(noiseCanvas(512, 512, '#3a2a1d', { blotches: 60, streaks: 40, grain: 10 }), [3, 2]);
    var floor = new T.Mesh(
      new T.PlaneGeometry(16, 12),
      new T.MeshStandardMaterial({ map: floorTex, color: 0x6b4c33, roughness: 0.82, metalness: 0 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -1.85, 2.6);
    floor.receiveShadow = true;
    scene.add(floor);

    // the piece
    var ratio = 0.435;
    var pw = 1.46, ph = pw / ratio;
    var geo = new T.PlaneGeometry(pw, ph, 28, 40);
    var pos = geo.attributes.position;
    for (var i = 0; i < pos.count; i++) {
      var vx = pos.getX(i), vy = pos.getY(i);
      var u = (vx / pw) + 0.5, v = (vy / ph) + 0.5;
      var sag = Math.sin(u * Math.PI) * 0.028 + Math.sin(v * 7.0) * 0.006 + Math.sin(u * 5.0 + v * 3.0) * 0.008;
      pos.setZ(i, sag);
    }
    geo.computeVertexNormals();

    var pieceMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, metalness: 0 });
    var piece = new T.Mesh(geo, pieceMat);
    piece.position.set(-1.02, 0.16, 0.055);
    piece.castShadow = !small;
    piece.receiveShadow = true;
    scene.add(piece);

    // soft contact shadow so the piece separates from the wall even when
    // the key light is frontal
    function shadowTex() {
      var c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      var x = c.getContext('2d');
      var g = x.createRadialGradient(128, 128, 20, 128, 128, 126);
      g.addColorStop(0, 'rgba(24,15,9,0.78)');
      g.addColorStop(0.55, 'rgba(24,15,9,0.42)');
      g.addColorStop(1, 'rgba(24,15,9,0)');
      x.fillStyle = g;
      x.fillRect(0, 0, 256, 256);
      var t = new T.CanvasTexture(c);
      return t;
    }
    var castShadowPlane = new T.Mesh(
      new T.PlaneGeometry(pw * 1.9, ph * 1.16),
      new T.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity: 0.85, depthWrite: false })
    );
    castShadowPlane.position.set(piece.position.x + 0.06, piece.position.y - 0.05, 0.012);
    scene.add(castShadowPlane);

    var rod = new T.Mesh(
      new T.CylinderGeometry(0.019, 0.019, pw * 1.22, 14),
      new T.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.62, metalness: 0.05 })
    );
    rod.rotation.z = Math.PI / 2;
    rod.position.set(piece.position.x, piece.position.y + ph / 2 + 0.055, 0.085);
    rod.castShadow = !small;
    scene.add(rod);

    // cords from rod to piece
    var cordMat = new T.LineBasicMaterial({ color: 0xd8c8ac, transparent: true, opacity: 0.55 });
    [-0.22, 0.22].forEach(function (dx) {
      var g2 = new T.BufferGeometry().setFromPoints([
        new T.Vector3(piece.position.x + dx, rod.position.y, 0.085),
        new T.Vector3(piece.position.x + dx * 0.62, piece.position.y + ph / 2 - 0.02, 0.07)
      ]);
      scene.add(new T.Line(g2, cordMat));
    });

    // lights
    var hemi = new T.HemisphereLight(0xfff0d8, 0x2a1c12, 1.05);
    scene.add(hemi);

    var key = new T.DirectionalLight(0xffdcb0, 3.4);
    key.position.set(-2.4, 1.9, 2.6);
    if (!small) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -2.6;
      key.shadow.camera.right = 2.6;
      key.shadow.camera.top = 2.6;
      key.shadow.camera.bottom = -2.6;
      key.shadow.camera.near = 0.5;
      key.shadow.camera.far = 9;
      key.shadow.bias = -0.0012;
      key.shadow.radius = 3;
    }
    scene.add(key);
    scene.add(key.target);
    key.target.position.set(-0.3, 0.1, 0);

    var fill = new T.PointLight(0xffa876, 0.85, 12, 2);
    fill.position.set(2.1, 0.35, 1.9);
    scene.add(fill);

    var glow = new T.PointLight(0xffcf9a, 0.5, 7, 2);
    glow.position.set(-0.34, 0.5, 1.0);
    scene.add(glow);

    var progress = 0, eased = 0, target = 0;
    var basePos = new T.Vector3(0.55, 0.3, 5.6);
    var endPos = new T.Vector3(0.2, 0.14, 3.7);
    var look = new T.Vector3(-0.1, 0.06, 0);

    // frame the piece: fill a share of the viewport height, and on wide
    // screens push it to the left third so the Arabic headline keeps its
    // side of the wall clear.
    function layout() {
      var aspect = camera.aspect;
      var wide = aspect > 1.05;
      var frac = wide ? 0.68 : 0.56;
      var halfTan = Math.tan((camera.fov * Math.PI) / 360);
      var d = ph / frac / (2 * halfTan);
      var maxW = pw / ((wide ? 0.26 : 0.7) * 2 * halfTan * aspect);
      if (d < maxW) d = maxW;
      var focusX = piece.position.x + (wide ? 1.28 : 0);
      var focusY = piece.position.y + (wide ? 0.0 : -0.62);
      look.set(focusX, focusY, 0);
      basePos.set(focusX + (wide ? 0.42 : 0.06), focusY + 0.22, d);
      endPos.set(focusX + (wide ? 0.1 : 0.02), focusY + 0.06, d * 0.56);
    }

    function resize() {
      var r = wrap.getBoundingClientRect();
      var w = Math.round(r.width) || wrap.clientWidth || window.innerWidth;
      var h = Math.round(r.height) || wrap.clientHeight || window.innerHeight;
      if (w < 4 || h < 4) return;
      renderer.setSize(w, h, false);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      layout();
      renderer.render(scene, camera);
    }
    resize();
    requestAnimationFrame(resize);
    window.addEventListener('load', function () { resize(); });
    if ('ResizeObserver' in window) {
      try { new ResizeObserver(function () { resize(); }).observe(wrap); } catch (e) {}
    }

    var t0 = performance.now();
    var running = false, visible = true, raf = 0;

    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      var t = (now - t0) / 1000;
      eased += (target - eased) * 0.09;
      progress = eased;

      camera.position.set(
        basePos.x + (endPos.x - basePos.x) * progress,
        basePos.y + (endPos.y - basePos.y) * progress,
        basePos.z + (endPos.z - basePos.z) * progress
      );
      if (!reduce) {
        camera.position.x += Math.sin(t * 0.24) * 0.05;
        camera.position.y += Math.sin(t * 0.19) * 0.022;
      }
      camera.lookAt(look);

      if (!reduce) {
        var sweep = Math.sin(t * 0.16);
        key.position.set(-2.4 + sweep * 2.9, 1.9 + Math.sin(t * 0.11) * 0.25, 2.6);
        key.intensity = 2.45 + Math.sin(t * 0.37) * 0.18;
        piece.rotation.y = Math.sin(t * 0.22) * 0.012 + progress * 0.06;
        piece.rotation.z = Math.sin(t * 0.17) * 0.004;
        glow.intensity = 0.42 + Math.sin(t * 0.5) * 0.06;
      }
      renderer.render(scene, camera);
    }

    function start() {
      if (running) return;
      running = true;
      raf = requestAnimationFrame(frame);
    }
    function stop() {
      running = false;
      cancelAnimationFrame(raf);
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
      }, { threshold: 0 }).observe(canvas);
    }

    window.addEventListener('resize', function () {
      clearTimeout(resize._t);
      resize._t = setTimeout(resize, 120);
    }, { passive: true });

    // first paint, then reveal
    renderer.render(scene, camera);
    if (!reduce) start();

    return {
      ok: true,
      setProgress: function (p) { target = Math.max(0, Math.min(1, p)); if (reduce) { eased = target; renderer.render(scene, camera); } },
      setTexture: function (url, done) {
        var img = new Image();
        img.decoding = 'async';
        img.onerror = function () { if (done) done(false); };
        img.onload = function () {
          var tex = new T.Texture(img);
          tex.encoding = T.sRGBEncoding;
          tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
          tex.needsUpdate = true;
          pieceMat.map = tex;
          pieceMat.emissiveMap = tex;
          pieceMat.emissive = new T.Color(0xffffff);
          pieceMat.emissiveIntensity = 0.12;
          pieceMat.color = new T.Color(0xffffff);
          pieceMat.needsUpdate = true;
          renderer.render(scene, camera);
          if (done) done(true);
        };
        img.src = url;
      },
      resize: function () { resize(); renderer.render(scene, camera); },
      resume: start,
      pause: stop
    };
  }

  /* ---------------- configurator ---------------- */
  var TONES = { cream: 0xb3a184, sand: 0xa08a6c, clay: 0x8a7156, ink: 0x3a3229 };

  function fabricTexture(color, stripe) {
    var w = 256, h = 256;
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    x.fillStyle = color; x.fillRect(0, 0, w, h);
    for (var y = 0; y < h; y += 3) {
      x.fillStyle = 'rgba(0,0,0,' + (0.05 + Math.random() * 0.05) + ')';
      x.fillRect(0, y, w, 1);
    }
    for (var i = 0; i < 1200; i++) {
      x.fillStyle = 'rgba(255,255,255,' + Math.random() * 0.05 + ')';
      x.fillRect(Math.random() * w, Math.random() * h, 1, 1);
    }
    if (stripe) {
      x.fillStyle = 'rgba(28,22,17,.55)';
      x.fillRect(0, h * 0.46, w, h * 0.1);
      x.fillStyle = 'rgba(176,74,37,.5)';
      x.fillRect(0, h * 0.62, w, h * 0.06);
    }
    return canvasTex(c);
  }

  function initConfig(canvas) {
    if (!canGL()) return null;
    var renderer;
    try {
      renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
    } catch (e) { return null; }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.5 : 1.75));
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.shadowMap.enabled = !small;
    renderer.shadowMap.type = T.PCFSoftShadowMap;

    var scene = new T.Scene();
    scene.background = new T.Color(0xe7dcc7);
    scene.fog = new T.Fog(0xe7dcc7, 7, 14);

    var camera = new T.PerspectiveCamera(34, 1, 0.1, 40);
    camera.position.set(0.9, 1.58, 5.2);
    camera.lookAt(0, 1.32, 0);

    var wallMat = new T.MeshStandardMaterial({ color: TONES.cream, roughness: 0.96 });
    var wall = new T.Mesh(new T.PlaneGeometry(12, 9), wallMat);
    wall.position.set(0, 2.6, 0);
    wall.receiveShadow = true;
    scene.add(wall);

    var floor = new T.Mesh(
      new T.PlaneGeometry(12, 9),
      new T.MeshStandardMaterial({ color: 0xa98f6c, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 2.4);
    floor.receiveShadow = true;
    scene.add(floor);

    // skirting
    var skirt = new T.Mesh(new T.BoxGeometry(9, 0.09, 0.05), new T.MeshStandardMaterial({ color: 0xefe7d7, roughness: 0.7 }));
    skirt.position.set(0, 0.045, 0.026);
    scene.add(skirt);

    // piece
    var pieceMat = new T.MeshStandardMaterial({ map: fabricTexture('#efe3cd', true), roughness: 0.95 });
    var piece = new T.Mesh(new T.PlaneGeometry(1, 1, 20, 24), pieceMat);
    piece.position.set(0, 1.55, 0.06);
    piece.castShadow = !small;
    scene.add(piece);

    var rod = new T.Mesh(
      new T.CylinderGeometry(0.016, 0.016, 1, 12),
      new T.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.6 })
    );
    rod.rotation.z = Math.PI / 2;
    rod.castShadow = !small;
    scene.add(rod);

    // furniture: sofa
    var sofa = new T.Group();
    var fabric = new T.MeshStandardMaterial({ color: 0xa08b6c, roughness: 0.95 });
    var seat = new T.Mesh(new T.BoxGeometry(1.9, 0.36, 0.86), fabric);
    seat.position.y = 0.34;
    var back = new T.Mesh(new T.BoxGeometry(1.9, 0.62, 0.22), fabric);
    back.position.set(0, 0.6, -0.32);
    var armL = new T.Mesh(new T.BoxGeometry(0.2, 0.5, 0.86), fabric);
    armL.position.set(-0.85, 0.44, 0);
    var armR = armL.clone(); armR.position.x = 0.85;
    [seat, back, armL, armR].forEach(function (m) { m.castShadow = !small; m.receiveShadow = true; sofa.add(m); });
    sofa.position.set(0, 0, 0.62);
    scene.add(sofa);

    // furniture: bed
    var bed = new T.Group();
    var mattress = new T.Mesh(new T.BoxGeometry(1.7, 0.34, 1.0), fabric);
    mattress.position.y = 0.36;
    var headboard = new T.Mesh(new T.BoxGeometry(1.7, 0.7, 0.14), fabric);
    headboard.position.set(0, 0.62, -0.5);
    [mattress, headboard].forEach(function (m) { m.castShadow = !small; m.receiveShadow = true; bed.add(m); });
    bed.position.set(0, 0, 0.6);
    bed.visible = false;
    scene.add(bed);

    // lights
    scene.add(new T.HemisphereLight(0xfff3e2, 0x8a7358, 0.09));
    var key = new T.DirectionalLight(0xfff0d8, 0.95);
    key.position.set(-3.2, 3.4, 3.2);
    if (!small) {
      key.castShadow = true;
      key.shadow.mapSize.set(1024, 1024);
      key.shadow.camera.left = -3.4;
      key.shadow.camera.right = 3.4;
      key.shadow.camera.top = 3.4;
      key.shadow.camera.bottom = -3.4;
      key.shadow.bias = -0.0015;
      key.shadow.radius = 3;
    }
    scene.add(key);
    var amb = new T.AmbientLight(0xfff6e8, 0.02);
    scene.add(amb);

    var state = { wallW: 300, wallH: 280, pw: 185, ph: 115, place: 'sofa', tone: 'cream', light: 0.35 };
    var pointer = { x: 0, y: 0, tx: 0, ty: 0 };

    function apply() {
      var W = state.wallW / 100, H = state.wallH / 100;
      // keep the wall filling the frame: scale the room to the wall
      var s = Math.min(1.35, Math.max(0.78, 3.0 / W));
      wall.scale.set(s, s, 1);
      floor.scale.set(s, s, s);
      skirt.scale.set(s, 1, 1);
      skirt.position.y = 0.045;

      var pw = state.pw / 100, ph = state.ph / 100;
      piece.scale.set(pw, ph, 1);
      var bottom = (state.place === 'alone' ? 0.42 : state.place === 'bed' ? 0.86 : 0.98);
      // recompute from the layout rules used by the tool
      bottom = state.bottomCm / 100;
      piece.position.set(0, bottom + ph / 2, 0.06);
      rod.scale.set(Math.max(0.4, pw * 1.14), 1, 1);
      rod.position.set(0, bottom + ph + 0.06, 0.075);

      sofa.visible = state.place === 'sofa';
      bed.visible = state.place === 'bed';

      wallMat.color.setHex(TONES[state.tone] || TONES.cream);
      var ang = -1.35 + state.light * 2.5;
      key.position.set(Math.sin(ang) * 4.2, 3.2, Math.cos(ang) * 3.6);
      key.intensity = 0.85 + Math.cos(ang) * 0.35;
      amb.intensity = 0.03 + (1 - Math.abs(state.light - 0.5) * 2) * 0.05;
    }

    function resize() {
      var r = canvas.getBoundingClientRect();
      var w = Math.round(r.width) || canvas.clientWidth || 0;
      var h = Math.round(r.height) || canvas.clientHeight || 0;
      if (w < 4 || h < 4) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    }
    resize();
    apply();
    requestAnimationFrame(function () { resize(); renderer.render(scene, camera); });
    window.addEventListener('load', function () { resize(); renderer.render(scene, camera); });

    var visible = true;
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; }, { threshold: 0 }).observe(canvas);
    }
    window.addEventListener('resize', function () {
      clearTimeout(resize._t);
      resize._t = setTimeout(function () { resize(); renderer.render(scene, camera); }, 120);
    }, { passive: true });
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(function () { resize(); renderer.render(scene, camera); });
      ro.observe(canvas);
      if (canvas.parentNode) ro.observe(canvas.parentNode);
    }

    var t0 = performance.now(), raf = 0, running = true;
    function frame(now) {
      if (!running) return;
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      var t = (now - t0) / 1000;
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      camera.position.x = 0.9 + pointer.x * 0.42;
      camera.position.y = 1.58 + pointer.y * 0.2;
      camera.lookAt(0, 1.32, 0);
      if (!reduce) {
        piece.rotation.y = Math.sin(t * 0.35) * 0.008 + pointer.x * 0.05;
      }
      renderer.render(scene, camera);
    }
    if (!reduce) raf = requestAnimationFrame(frame);

    canvas.addEventListener('pointermove', function (e) {
      var r = canvas.getBoundingClientRect();
      pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * -2;
    });
    canvas.addEventListener('pointerleave', function () { pointer.tx = 0; pointer.ty = 0; });

    return {
      ok: true,
      update: function (s) {
        for (var k in s) if (Object.prototype.hasOwnProperty.call(s, k)) state[k] = s[k];
        apply();
        renderer.render(scene, camera);
      },
      resize: function () { resize(); renderer.render(scene, camera); }
    };
  }

  window.Trama3D = { canGL: canGL, initHero: initHero, initConfig: initConfig };
})();
