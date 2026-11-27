/* =========================================================
   互動模擬（Canvas）— 教師示範工具
   SIM 1 superposition ─ 繩波疊加（07B 參數、36 秒分鏡動畫）
   SIM 2 ripple        ─ 水波槽：雙波源干涉、觀察點起伏紀錄
   SIM 3 doubleslit    ─ 雙狹縫次波模型：B／D 位置、兩路相位、曝光
   SIM 4 slits         ─ 單狹縫與雙狹縫理想圖樣比較
   SIM 5 thinfilm      ─ 薄膜干涉：剖面兩路反射光、肥皂膜色帶
   全部為「模型示意，非實拍」，不可取代實拍證據。
   ========================================================= */
(function () {
  const S = (window.SIMS = {});
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const C = { ink: '#1b2a33', mute: '#66767c', grid: 'rgba(27,42,51,.14)', A: '#1f6f78', B: '#b5522b', hl: '#b07d00', paper: '#ffffff', panel: '#f3f5f5' };
  const FONT = '"Noto Sans TC", "PingFang TC", "Microsoft JhengHei", sans-serif', MONO = '"JetBrains Mono", ui-monospace, monospace';

  /* ---------- helpers ---------- */
  function fit(canvas, h) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(240, canvas.clientWidth || canvas.parentElement.clientWidth);
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }
  function loop(el, step) {
    let raf = 0, last = 0, visible = true, stopped = false;
    const io = new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '100px' });
    io.observe(el);
    function frame(ts) {
      raf = 0;
      if (stopped || !el.isConnected) { io.disconnect(); return; }
      const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0; last = ts;
      step(dt);
      if (visible) raf = requestAnimationFrame(frame); else last = 0;
    }
    function kick() { if (!raf && !stopped) { last = 0; raf = requestAnimationFrame(frame); } }
    kick();
    return { kick };
  }
  function onResize(el, fn) { let t; const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(fn, 60); }); ro.observe(el); }
  function wl2rgb(nm) {
    let r = 0, g = 0, b = 0;
    if (nm >= 380 && nm < 440) { r = -(nm - 440) / 60; b = 1; }
    else if (nm < 490) { g = (nm - 440) / 50; b = 1; }
    else if (nm < 510) { g = 1; b = -(nm - 510) / 20; }
    else if (nm < 580) { r = (nm - 510) / 70; g = 1; }
    else if (nm < 645) { r = 1; g = -(nm - 645) / 65; }
    else if (nm <= 780) { r = 1; }
    let f = 1; if (nm < 420) f = 0.3 + 0.7 * (nm - 380) / 40; else if (nm > 700) f = 0.3 + 0.7 * (780 - nm) / 80;
    return [r * f, g * f, b * f];
  }
  const css = (rgb, a = 1) => `rgba(${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)},${a})`;
  function h(tag, attrs = {}, html = '') { const e = document.createElement(tag); for (const k in attrs) e.setAttribute(k, attrs[k]); e.innerHTML = html; return e; }
  function slider(label, min, max, step, val, fmt) {
    const g = h('div', { class: 'ctl' });
    g.innerHTML = `<label><span>${label}</span><output></output></label><input type="range" min="${min}" max="${max}" step="${step}" value="${val}">`;
    const inp = g.querySelector('input'), v = g.querySelector('output');
    const upd = () => (v.textContent = fmt ? fmt(+inp.value) : inp.value);
    inp.addEventListener('input', upd); upd();
    return { el: g, inp, set(x) { inp.value = x; upd(); } };
  }
  function seg(items, on) { return h('div', { class: 'segbtn', role: 'group' }, items.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === on ? 'on' : ''}">${t}</button>`).join('')); }
  function segSet(el, v) { el.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v)); }
  const sgn = x => (x > 0 ? '＋' : x < 0 ? '−' : '') + Math.abs(x).toFixed(1).replace(/\.0$/, '');
  const sgn2 = x => (x > 0.004 ? '＋' : x < -0.004 ? '−' : '') + Math.abs(x).toFixed(2);
  function label(ctx, x, y, text, o = {}) {
    ctx.save(); ctx.font = `${o.bold ? '600 ' : ''}${o.size || 13}px ${o.mono ? MONO : FONT}`; ctx.fillStyle = o.color || C.ink;
    ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'middle';
    if (o.bg) { const w = ctx.measureText(text).width + 12, x0 = o.align === 'center' ? x - w / 2 : x - 6; ctx.fillStyle = o.bg; ctx.fillRect(x0, y - 11, w, 22); ctx.fillStyle = o.color || C.ink; }
    ctx.fillText(text, x, y); ctx.restore();
  }

  /* ---------- 外框：標題、模型標示、全螢幕 ---------- */
  function shell(title, o = {}) {
    const root = h('section', { class: 'sim' });
    root.innerHTML = `
      <div class="sim-head"><h3>${title}</h3><span class="badge model">${o.badge || '模型示意，非實拍'}</span><button type="button" class="tbtn sim-fs" title="全螢幕（Esc 離開）">⛶ 全螢幕</button></div>
      <div class="sim-body"><div class="sim-stage ${o.dark ? 'dark' : ''}"><canvas></canvas></div><div class="sim-ctrl"></div></div>
      <div class="sim-extra"></div>
      ${o.foot ? `<p class="sim-foot">${o.foot}</p>` : ''}`;
    root.querySelector('.sim-fs').addEventListener('click', () => {
      if (document.fullscreenElement) document.exitFullscreen(); else root.requestFullscreen && root.requestFullscreen().catch(() => {});
    });
    return { root, canvas: root.querySelector('canvas'), ctrl: root.querySelector('.sim-ctrl'), extra: root.querySelector('.sim-extra') };
  }
  const stageH = (root, base) => (document.fullscreenElement === root ? Math.max(base, window.innerHeight - 230) : window.innerWidth < 640 ? Math.round(base * 0.85) : base);

  /* =========================================================
     SIM 1 繩波疊加（07B）
     ========================================================= */
  S.superposition = function (mount) {
    const L = shell('模擬｜繩波疊加：兩個脈衝相遇', {
      foot: '07B 參數：脈衝全寬為畫面 20%；波速每秒 5% 畫面寬度；起始位置 A 25%、B 75%；位移刻度 −3～＋3（相對單位）；P 在 50%。理想線性介質，忽略反射及衰減。'
    });
    const { root, canvas, ctrl, extra } = L; mount.appendChild(root);
    const st = { hA: 1, hB: 1, t: 0, playing: false, story: null };
    const sA = slider('脈衝高度 A（含正負號）', -1.5, 1.5, 0.1, 1, sgn);
    const sB = slider('脈衝高度 B（含正負號）', -1.5, 1.5, 0.1, 1, sgn);
    const cases = seg([['same', '同向 ＋1、＋1'], ['opp', '反向 ＋1、−1']], 'same');
    const play = h('div', { class: 'btnrow' }, `<button class="tbtn primary" data-a="play">▶ 播放</button><button class="tbtn" data-a="pause">❚❚ 暫停</button><button class="tbtn" data-a="reset">↺ 重設</button>`);
    const story = h('button', { class: 'tbtn', type: 'button' }, '▶ 36 秒分鏡動畫（07B）');
    const read = h('div', { class: 'readout' });
    ctrl.append(cases, sA.el, sB.el, play, story, read);
    extra.innerHTML = `<div class="scrub"><span>時間</span><input type="range" min="0" max="17" step="0.1" value="0" aria-label="時間軸"><output>t = 0.0 s</output></div><p class="caption" hidden></p>`;
    const scrub = extra.querySelector('input'), tout = extra.querySelector('output'), cap = extra.querySelector('.caption');

    const pulse = (x, c, hh) => (Math.abs(x - c) < 10 ? hh * 0.5 * (1 + Math.cos(Math.PI * (x - c) / 10)) : 0);
    function reset() { st.t = 0; st.playing = false; endStory(); draw(); }
    sA.inp.addEventListener('input', () => { st.hA = +sA.inp.value; reset(); });
    sB.inp.addEventListener('input', () => { st.hB = +sB.inp.value; reset(); });
    cases.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; segSet(cases, v); st.hA = 1; st.hB = v === 'same' ? 1 : -1; sA.set(st.hA); sB.set(st.hB); reset(); });
    play.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return; endStory();
      if (a === 'play') { if (st.t >= 17) st.t = 0; st.playing = true; LP.kick(); }
      if (a === 'pause') st.playing = false;
      if (a === 'reset') { st.hA = 1; st.hB = 1; sA.set(1); sB.set(1); segSet(cases, 'same'); reset(); }
      draw();
    });
    scrub.addEventListener('input', () => { endStory(); st.playing = false; st.t = +scrub.value; draw(); });
    story.addEventListener('click', () => {
      if (st.story) { endStory(); return; }
      st.story = { start: performance.now(), saved: [st.hA, st.hB] }; story.textContent = '■ 停止分鏡動畫'; cap.hidden = false; LP.kick();
    });
    function endStory() {
      if (!st.story) return;
      [st.hA, st.hB] = st.story.saved; sA.set(st.hA); sB.set(st.hB);
      st.story = null; st.t = 0; cap.hidden = true; story.textContent = '▶ 36 秒分鏡動畫（07B）';
    }
    function storyStep(T) {
      const sb = DATA.storyboard; let i = sb.findIndex(s => T >= s.t[0] && T < s.t[1]); if (i < 0) i = sb.length - 1;
      let t = 0, hB = 1, nums = '', banner = '';
      if (T < 6) t = 5 * T / 6;
      else if (T < 14) { t = 5; nums = T < 7.5 ? 'A ＝ ＋1' : T < 9 ? 'A ＝ ＋1　B ＝ ＋1' : 'A ＋ B ＝ ＋1 ＋ 1 ＝ ＋2'; }
      else if (T < 20) t = 5 + 8 * (T - 14) / 6;
      else if (T < 28) { hB = -1; if (T < 21.5) { t = 0; banner = '新案例：等大反向'; } else if (T < 26) t = 5 * (T - 21.5) / 4.5; else { t = 5; nums = 'A ＋ B ＝ ＋1 − 1 ＝ 0'; } }
      else { hB = -1; t = T < 34 ? 5 + 8 * (T - 28) / 6 : 13; if (T >= 34) banner = '重疊暫時，通過後各自傳播'; }
      return { t, hA: 1, hB, nums, banner, i };
    }

    let W = 0, H = 0, ctx;
    function layout() { const r = fit(canvas, stageH(root, 400)); ctx = r.ctx; W = r.w; H = r.h; draw(); }
    function draw(x = {}) {
      if (!ctx) return;
      const t = st.t, cA = 25 + 5 * t, cB = 75 - 5 * t;
      ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
      const padL = 40, padR = 14, pw = W - padL - padR, ph = H / 2 - 50, X = v => padL + (v / 100) * pw;
      [{ y0: 34, t: '上：分波模型（A 實線、B 虛線）' }, { y0: H / 2 + 22, t: '下：合成繩形' }].forEach((p, i) => {
        const Y = v => p.y0 + ph / 2 - (v / 3) * (ph / 2);
        ctx.fillStyle = C.panel; ctx.fillRect(padL, p.y0, pw, ph);
        label(ctx, padL, p.y0 - 13, p.t, { size: 14, bold: true });
        [-3, 0, 3].forEach(v => label(ctx, padL - 6, Y(v), v > 0 ? '+3' : String(v), { size: 11, mono: true, color: C.mute, align: 'right' }));
        ctx.strokeStyle = 'rgba(27,42,51,.4)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(padL, Y(0)); ctx.lineTo(padL + pw, Y(0)); ctx.stroke();
        ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(X(50), p.y0); ctx.lineTo(X(50), p.y0 + ph); ctx.stroke(); ctx.setLineDash([]);
        const curve = (f, color, wd, dash) => { ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash(dash || []); ctx.beginPath(); for (let k = 0; k <= 400; k++) { const xx = k / 4, yy = Y(f(xx)); k ? ctx.lineTo(X(xx), yy) : ctx.moveTo(X(xx), yy); } ctx.stroke(); ctx.setLineDash([]); };
        if (i === 0) {
          curve(v => pulse(v, cA, st.hA), C.A, 2.2);
          curve(v => pulse(v, cB, st.hB), C.B, 2.2, [8, 6]);
          if (cA > -8 && cA < 108) label(ctx, X(cA), Y(st.hA) + (st.hA >= 0 ? -12 : 14), 'A →', { bold: true, color: C.A, align: 'center', size: 13 });
          if (cB > -8 && cB < 108) label(ctx, X(cB), Y(st.hB) + (st.hB >= 0 ? -12 : 14), '← B', { bold: true, color: C.B, align: 'center', size: 13 });
        } else {
          curve(v => pulse(v, cA, st.hA) + pulse(v, cB, st.hB), C.ink, 3.6);
          const v = pulse(50, cA, st.hA) + pulse(50, cB, st.hB);
          ctx.fillStyle = C.hl; ctx.beginPath(); ctx.arc(X(50), Y(v), 5.5, 0, 7); ctx.fill();
          label(ctx, X(50) + 8, p.y0 + ph - 10, 'P', { bold: true, mono: true });
        }
      });
      const a = pulse(50, cA, st.hA), b = pulse(50, cB, st.hB);
      read.innerHTML = `<div>t ＝ <b>${t.toFixed(1)}</b> s</div><div>P 點：A <b>${sgn2(a)}</b>　B <b>${sgn2(b)}</b></div><div>合成 <b>${sgn2(a + b)}</b>（相對單位）</div>`;
      scrub.value = t; tout.textContent = `t = ${t.toFixed(1)} s`;
      if (x.nums) label(ctx, W / 2, H / 2 + 4, x.nums, { size: 18, bold: true, align: 'center', bg: '#fff4d6' });
      if (x.banner) label(ctx, W / 2, 12, x.banner, { size: 14, bold: true, align: 'center', bg: '#fff4d6' });
    }
    const LP = loop(root, dt => {
      if (st.story) {
        const T = (performance.now() - st.story.start) / 1000; if (T >= 36) { endStory(); draw(); return; }
        const s = storyStep(T); st.t = s.t; st.hA = s.hA; st.hB = s.hB; const sb = DATA.storyboard[s.i];
        cap.textContent = `鏡頭 ${sb.id}（${sb.t[0]}–${sb.t[1]} 秒）旁白：「${sb.say}」`; draw(s); return;
      }
      if (st.playing) { st.t += dt; if (st.t >= 17) { st.t = 17; st.playing = false; } draw(); }
    });
    onResize(root, layout); layout();
  };

  /* =========================================================
     SIM 2 水波槽（類比）
     ========================================================= */
  S.ripple = function (mount) {
    const L = shell('模擬｜水波槽：兩個同步波源', {
      badge: '水波類比・模型示意，非實拍',
      foot: '水波是類比；光學觀察才是光的證據。腹線、節線須依一段時間的起伏判讀，不能只看單一畫面的顏色。點選水面可放置觀察點（最多 3 個）。'
    });
    const { root, canvas, ctrl } = L; mount.appendChild(root);
    const st = { d: 3, lam: 48, t: 0, playing: true, view: 'inst', pts: [] };
    const views = seg([['inst', '即時水面'], ['amp', '振幅分布']], 'inst');
    const sD = slider('波源距離', 1.5, 5, 0.5, 3, v => v + ' λ');
    const sL = slider('波長', 34, 70, 2, 48, v => (v < 42 ? '短' : v > 56 ? '長' : '中'));
    const btns = h('div', { class: 'btnrow' }, `<button class="tbtn" data-a="toggle">❚❚ 暫停</button><button class="tbtn" data-a="lines">標出腹線／節線</button><button class="tbtn" data-a="clear">清除觀察點</button>`);
    const read = h('div', { class: 'readout' });
    ctrl.append(views, sD.el, sL.el, btns, read);
    let showLines = false;
    views.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; st.view = v; segSet(views, v); });
    btns.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'toggle') { st.playing = !st.playing; e.target.textContent = st.playing ? '❚❚ 暫停' : '▶ 播放'; LP.kick(); }
      if (a === 'lines') { showLines = !showLines; e.target.classList.toggle('on', showLines); }
      if (a === 'clear') st.pts = [];
    });
    sD.inp.addEventListener('input', () => { st.d = +sD.inp.value; geom(); });
    sL.inp.addEventListener('input', () => { st.lam = +sL.inp.value; geom(); });
    const PC = ['#6a4c93', '#2d6a4f', '#8a5a00'];
    let W, H, ctx, FH, off, octx, img, gw, gh, cell = 4, r1, r2, S1, S2, A, B, hist = {};
    function layout() { const r = fit(canvas, stageH(root, 470)); ctx = r.ctx; W = r.w; H = r.h; FH = H - 96; geom(); }
    function geom() {
      if (!W) return;
      gw = Math.ceil(W / cell); gh = Math.ceil(FH / cell);
      off = off || document.createElement('canvas'); off.width = gw; off.height = gh; octx = off.getContext('2d'); img = octx.createImageData(gw, gh);
      const sep = st.d * st.lam; S1 = { x: W / 2 - sep / 2, y: 30 }; S2 = { x: W / 2 + sep / 2, y: 30 };
      r1 = new Float32Array(gw * gh); r2 = new Float32Array(gw * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = i * cell + cell / 2, y = j * cell + cell / 2, q = j * gw + i; r1[q] = Math.hypot(x - S1.x, y - S1.y); r2[q] = Math.hypot(x - S2.x, y - S2.y); }
      const yRow = FH * 0.74; A = { x: W / 2, y: yRow, n: 'A', col: C.A };
      let bx = W / 2; for (let x = W / 2; x < W - 10; x += 0.5) { const dr = Math.abs(Math.hypot(x - S1.x, yRow - S1.y) - Math.hypot(x - S2.x, yRow - S2.y)); if (dr >= st.lam / 2) { bx = x; break; } }
      B = { x: bx, y: yRow, n: 'B', col: C.B }; hist = {};
    }
    const k = () => (2 * Math.PI) / st.lam, w = 2 * Math.PI * 0.9;
    const disp = p => Math.cos(k() * Math.hypot(p.x - S1.x, p.y - S1.y) - w * st.t) + Math.cos(k() * Math.hypot(p.x - S2.x, p.y - S2.y) - w * st.t);
    const ampAt = p => Math.abs(2 * Math.cos(k() * (Math.hypot(p.x - S1.x, p.y - S1.y) - Math.hypot(p.x - S2.x, p.y - S2.y)) / 2));
    canvas.addEventListener('click', e => {
      const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (y > FH - 6 || y < 50) return;
      const n = ['P₁', 'P₂', 'P₃'][st.pts.length % 3], p = { x, y, n, col: PC[st.pts.length % 3] };
      if (st.pts.length >= 3) st.pts.shift(); st.pts.push(p); hist[p.n] = []; LP.kick();
    });
    const WAT = [[18, 52, 68], [36, 92, 112], [84, 144, 162], [164, 202, 212], [234, 244, 247]];
    const AMP = [[24, 32, 38], [70, 86, 94], [132, 150, 156], [198, 208, 210], [250, 250, 250]];
    function draw() {
      if (!ctx) return;
      const kk = k(), ph = w * st.t, d = img.data, pal = st.view === 'inst' ? WAT : AMP;
      for (let q = 0; q < r1.length; q++) {
        const v = st.view === 'inst' ? (Math.cos(kk * r1[q] - ph) + Math.cos(kk * r2[q] - ph)) / 4 + 0.5 : Math.abs(Math.cos(kk * (r1[q] - r2[q]) / 2));
        const c = pal[Math.min(4, Math.floor(v * 5))], o = q * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255;
      }
      octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(off, 0, 0, gw * cell, gh * cell);
      if (showLines) {
        const sep = st.d * st.lam;
        for (let m = -Math.floor(st.d * 2); m <= Math.floor(st.d * 2); m++) {
          const dr = m * st.lam / 2; if (Math.abs(dr) >= sep) continue; const node = m % 2 !== 0;
          ctx.strokeStyle = node ? '#e8a33d' : '#ffffff'; ctx.lineWidth = 2.5; ctx.setLineDash(node ? [7, 6] : []); ctx.beginPath(); let on = false;
          for (let y = S1.y + 2; y < FH; y += 4) {
            let lo = -W, hi = 2 * W; const f = x => Math.hypot(x - S1.x, y - S1.y) - Math.hypot(x - S2.x, y - S2.y) - dr;
            for (let it = 0; it < 30; it++) { const mid = (lo + hi) / 2; f(mid) > 0 ? (hi = mid) : (lo = mid); }
            const x = (lo + hi) / 2; if (x < 0 || x > W) { on = false; continue; } on ? ctx.lineTo(x, y) : ctx.moveTo(x, y); on = true;
          }
          ctx.stroke(); ctx.setLineDash([]);
        }
        label(ctx, W - 10, FH - 14, '白實線：腹線　橘虛線：節線', { size: 12, align: 'right', bg: 'rgba(255,255,255,.85)' });
      }
      [S1, S2].forEach((s, i) => { ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s.x, s.y, 7, 0, 7); ctx.fill(); ctx.stroke(); label(ctx, s.x, s.y - 16, i ? 'S₂' : 'S₁', { bold: true, align: 'center', size: 13, bg: 'rgba(255,255,255,.85)' }); });
      const pts = [A, B, ...st.pts];
      pts.forEach(p => { ctx.fillStyle = p.col; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(p.x, p.y - disp(p) * 2, 7, 0, 7); ctx.fill(); ctx.stroke(); label(ctx, p.x, p.y + 20, p.n, { bold: true, align: 'center', size: 12, bg: 'rgba(255,255,255,.9)' }); });
      const ty = FH, th = H - FH;
      ctx.fillStyle = C.paper; ctx.fillRect(0, ty, W, th); ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(0, ty); ctx.lineTo(W, ty); ctx.stroke();
      label(ctx, 10, ty + 14, '觀察點的上下起伏紀錄（最近約 3 個週期）', { size: 12, color: C.mute });
      const mid = ty + th / 2 + 8; ctx.strokeStyle = C.grid; ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(W, mid); ctx.stroke();
      pts.forEach(p => { const arr = hist[p.n]; if (!arr || !arr.length) return; ctx.strokeStyle = p.col; ctx.lineWidth = 2; ctx.beginPath(); arr.forEach((v, i) => { const x = W - (arr.length - i) * (W / 200), y = mid - v * (th / 2 - 16) / 2; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); });
      read.innerHTML = pts.map(p => `<div><i class="dot" style="background:${p.col}"></i>${p.n}　振幅 ≈ <b>${ampAt(p).toFixed(2)}</b></div>`).join('') + '<div class="muted">單一波源振幅 ＝ 1（相對單位）</div>';
    }
    let acc = 0;
    const LP = loop(root, dt => {
      if (st.playing) { st.t += dt; acc += dt; if (acc > 1 / 60) { acc = 0; [A, B, ...st.pts].forEach(p => { const a = (hist[p.n] = hist[p.n] || []); a.push(disp(p)); if (a.length > 200) a.shift(); }); } }
      draw();
    });
    onResize(root, layout); layout();
  };

  /* =========================================================
     SIM 3 雙狹縫次波模型（08 M02）
     ========================================================= */
  S.doubleslit = function (mount) {
    const L = shell('模擬｜雙狹縫次波模型（M02）', {
      dark: true,
      foot: '理想模型：同偏振、相干單色光，觀察處等振幅。波面是解釋用的模型，不是可見光路；屏幕與「曝光」呈現的是一段時間的平均光強。可在屏幕上拖曳觀察點。'
    });
    const { root, canvas, ctrl } = L; mount.appendChild(root);
    const st = { nm: 633, d: 70, t: 12, playing: true, obs: null, sel: null, exp: null, expT: 0, exposing: false };
    const pick = seg([['B', 'B 點（亮紋）'], ['D', 'D 點（暗紋）']], null);
    const sN = slider('波長', 420, 680, 10, 633, v => v + ' nm');
    const sD = slider('縫距', 40, 120, 5, 70, v => (v < 65 ? '較窄' : v > 90 ? '較寬' : '中等'));
    const btns = h('div', { class: 'btnrow' }, `<button class="tbtn" data-a="toggle">❚❚ 暫停</button><button class="tbtn" data-a="reset">↺ 重設</button><button class="tbtn" data-a="expose">曝光 6 秒</button>`);
    const dials = h('canvas', { class: 'dials' });
    const read = h('div', { class: 'readout' });
    ctrl.append(pick, sN.el, sD.el, btns, dials, read);
    function setSel(p) { st.sel = p; segSet(pick, p); if (p && Bp) st.obs = (p === 'B' ? Bp : Dp).y; draw(); }
    pick.addEventListener('click', e => { const p = e.target.dataset.v; if (p) setSel(p); });
    btns.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'toggle') { st.playing = !st.playing; e.target.textContent = st.playing ? '❚❚ 暫停' : '▶ 播放'; LP.kick(); }
      if (a === 'reset') { st.t = 0; st.nm = 633; st.d = 70; sN.set(633); sD.set(70); st.exp = null; st.obs = null; setSel(null); geom(); st.playing = true; btns.querySelector('[data-a=toggle]').textContent = '❚❚ 暫停'; LP.kick(); }
      if (a === 'expose') { st.exp = new Float32Array(Math.ceil(H)); st.expT = 0; st.exposing = true; st.playing = true; e.target.disabled = true; LP.kick(); }
    });
    sN.inp.addEventListener('input', () => { st.nm = +sN.inp.value; st.exp = null; geom(); });
    sD.inp.addEventListener('input', () => { st.d = +sD.inp.value; st.exp = null; geom(); });

    let W, H, ctx, off, octx, img, gw, gh, cell = 3, r1, r2, bx, scrX, S1, S2, Bp, Dp, lamPx, col, dctx;
    function layout() { const r = fit(canvas, stageH(root, 440)); ctx = r.ctx; W = r.w; H = r.h; dctx = fit(dials, 120); geom(); }
    function geom() {
      if (!W) return;
      bx = Math.round(W * 0.15); scrX = Math.round(W * 0.72);
      lamPx = 11 + (st.nm - 420) / 260 * 12; col = wl2rgb(st.nm);
      S1 = { x: bx, y: H / 2 - st.d / 2 }; S2 = { x: bx, y: H / 2 + st.d / 2 };
      gw = Math.ceil((scrX - bx) / cell); gh = Math.ceil(H / cell);
      off = off || document.createElement('canvas'); off.width = gw; off.height = gh; octx = off.getContext('2d'); img = octx.createImageData(gw, gh);
      r1 = new Float32Array(gw * gh); r2 = new Float32Array(gw * gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = bx + i * cell, y = j * cell, q = j * gw + i; r1[q] = Math.hypot(x - S1.x, y - S1.y); r2[q] = Math.hypot(x - S2.x, y - S2.y); }
      const find = target => { for (let y = H / 2; y > 10; y -= 0.25) { if (Math.abs(dr(y)) >= target) return y; } return 20; };
      Bp = { y: find(lamPx) }; Dp = { y: H / 2 + (H / 2 - find(lamPx / 2)) };
      if (st.sel) st.obs = (st.sel === 'B' ? Bp : Dp).y;
      draw();
    }
    const dr = y => Math.hypot(scrX - S1.x, y - S1.y) - Math.hypot(scrX - S2.x, y - S2.y);
    const kk = () => 2 * Math.PI / lamPx, w = 2 * Math.PI * 0.8;
    let dragging = false;
    const setObs = e => { const r = canvas.getBoundingClientRect(); st.obs = clamp(e.clientY - r.top, 8, H - 8); st.sel = null; segSet(pick, null); draw(); };
    canvas.addEventListener('pointerdown', e => { const r = canvas.getBoundingClientRect(); if (e.clientX - r.left < scrX - 30) return; dragging = true; canvas.setPointerCapture(e.pointerId); setObs(e); });
    canvas.addEventListener('pointermove', e => { if (dragging) setObs(e); });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    function draw() {
      if (!ctx || !img) return;
      const k = kk(), ph = w * st.t, d = img.data, [cr, cg, cb] = col;
      ctx.fillStyle = '#10181d'; ctx.fillRect(0, 0, W, H);
      for (let q = 0; q < r1.length; q++) {
        const e1 = r1[q] < st.t * 60 ? 1 : 0, e2 = r2[q] < st.t * 60 ? 1 : 0;
        const v = (e1 * Math.cos(k * r1[q] - ph) + e2 * Math.cos(k * r2[q] - ph)) / 2, s = Math.max(0, v) * 0.95 + Math.max(0, -v) * 0.08, o = q * 4;
        d[o] = 16 + 239 * s * cr; d[o + 1] = 24 + 231 * s * cg; d[o + 2] = 29 + 226 * s * cb; d[o + 3] = 255;
      }
      octx.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, bx, 0, gw * cell, gh * cell);
      for (let x = (ph / k) % lamPx; x < bx; x += lamPx) { ctx.strokeStyle = css(col, 0.55); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, 24); ctx.lineTo(x, H - 24); ctx.stroke(); }
      ctx.fillStyle = '#c8d0d3';
      [[0, S1.y - 4], [S1.y + 4, S2.y - 4], [S2.y + 4, H]].forEach(([a, b]) => ctx.fillRect(bx - 3, a, 6, b - a));
      label(ctx, bx - 10, S1.y, 'S₁', { color: '#fff', align: 'right', bold: true }); label(ctx, bx - 10, S2.y, 'S₂', { color: '#fff', align: 'right', bold: true });
      const sx1 = scrX, sx2 = scrX + 16, sx3 = scrX + 40;
      ctx.fillStyle = '#0a1013'; ctx.fillRect(scrX - 2, 0, W - scrX + 2, H);
      let mx = 0; if (st.exp) for (let y = 0; y < st.exp.length; y++) mx = Math.max(mx, st.exp[y]);
      for (let y = 0; y < H; y++) {
        const a1 = Math.hypot(scrX - S1.x, y - S1.y), a2 = Math.hypot(scrX - S2.x, y - S2.y), e = Math.cos(k * a1 - ph) + Math.cos(k * a2 - ph);
        ctx.fillStyle = css(col, e * e / 4); ctx.fillRect(sx1, y, 10, 1);
        if (st.exp && mx > 0) { ctx.fillStyle = css(col, st.exp[y] / mx); ctx.fillRect(sx2, y, 18, 1); }
        if (st.exp && !st.exposing && mx > 0) { ctx.fillStyle = css(col, 0.95); ctx.fillRect(sx3 + 4 + (st.exp[y] / mx) * (W - sx3 - 14), y, 2, 1); }
      }
      label(ctx, sx1 - 2, 12, '屏幕', { color: '#c8d0d3', size: 11 });
      if (st.exp && !st.exposing) label(ctx, sx3 + 6, H - 10, '平均光強', { color: '#c8d0d3', size: 11 });
      if (st.exposing) { ctx.fillStyle = '#d6a23a'; ctx.fillRect(scrX, H - 5, (W - scrX) * st.expT / 6, 5); }
      [['B', Bp.y], ['D', Dp.y]].forEach(([n, y]) => label(ctx, scrX - 8, y, n, { color: '#fff', bold: true, mono: true, align: 'right' }));
      if (st.obs != null) {
        ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.4;
        [S1, S2].forEach(s => { ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.lineTo(scrX, st.obs); ctx.stroke(); }); ctx.setLineDash([]);
        ctx.fillStyle = '#d6a23a'; ctx.beginPath(); ctx.moveTo(scrX - 2, st.obs); ctx.lineTo(scrX - 14, st.obs - 7); ctx.lineTo(scrX - 14, st.obs + 7); ctx.closePath(); ctx.fill();
      }
      drawDials(k, ph);
    }
    function drawDials(k, ph) {
      if (!dctx) return; const c = dctx.ctx, Wd = dctx.w, Hd = dctx.h;
      c.fillStyle = '#fff'; c.fillRect(0, 0, Wd, Hd);
      if (st.obs == null) { label(c, Wd / 2, Hd / 2, '選 B／D 或拖曳屏幕上的觀察點', { color: C.mute, align: 'center' }); read.innerHTML = '<div class="muted">指針代表該路光波振動進行到哪個階段（相位）。</div>'; return; }
      const a1 = Math.hypot(scrX - S1.x, st.obs - S1.y), a2 = Math.hypot(scrX - S2.x, st.obs - S2.y);
      const p1 = k * a1 - ph, p2 = k * a2 - ph, R = Math.min(32, Hd / 2 - 16);
      [[p1, C.A, '來自 S₁', Wd * 0.2], [p2, C.B, '來自 S₂', Wd * 0.5]].forEach(([p, color, lb, cx]) => {
        const cy = Hd / 2 - 6; c.strokeStyle = C.ink; c.lineWidth = 1.5; c.beginPath(); c.arc(cx, cy, R, 0, 7); c.stroke();
        c.strokeStyle = color; c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(-p) * R * 0.8, cy + Math.sin(-p) * R * 0.8); c.stroke();
        label(c, cx, Hd - 8, lb, { align: 'center', size: 12 });
      });
      const e = Math.cos(p1) + Math.cos(p2), bxx = Wd * 0.8, cy = Hd / 2 - 6, bh = Hd / 2 - 18;
      c.strokeStyle = C.ink; c.lineWidth = 1.5; c.strokeRect(bxx - 11, cy - bh, 22, bh * 2);
      c.fillStyle = C.hl; c.fillRect(bxx - 9, cy, 18, -e / 2 * bh);
      label(c, bxx, Hd - 8, '合成', { align: 'center', size: 12 });
      read.innerHTML = `<div>兩路長度差 ≈ <b>${Math.abs(dr(st.obs) / lamPx).toFixed(2)}</b> 個波長</div>`;
    }
    const LP = loop(root, dt => {
      if (st.playing) st.t += dt;
      if (st.exposing && st.exp) {
        const k = kk(), ph = w * st.t;
        for (let y = 0; y < st.exp.length; y++) { const e = Math.cos(k * Math.hypot(scrX - S1.x, y - S1.y) - ph) + Math.cos(k * Math.hypot(scrX - S2.x, y - S2.y) - ph); st.exp[y] += e * e * dt; }
        st.expT += dt; if (st.expT >= 6) { st.exposing = false; btns.querySelector('[data-a=expose]').disabled = false; }
      }
      draw();
    });
    onResize(root, layout); layout();
  };

  /* =========================================================
     SIM 4 單狹縫與雙狹縫理想圖樣
     ========================================================= */
  S.slits = function (mount) {
    const L = shell('模擬｜單狹縫與雙狹縫：次波源與理想圖樣', {
      foot: '理想圖樣（遠場、均勻單色照明），不得取代實拍。「縫越窄、展開越明顯」須固定波長並限於本教材尺度。'
    });
    const { root, canvas, ctrl } = L; mount.appendChild(root);
    const st = { mode: 'both', a: 50, nm: 640, t: 0, playing: true };
    const modes = seg([['single', '單狹縫'], ['double', '雙狹縫'], ['both', '並列比較']], 'both');
    const sA = slider('單狹縫縫寬', 25, 100, 5, 50, v => v + ' μm');
    const sN = slider('波長', 420, 680, 10, 640, v => v + ' nm');
    const btns = h('div', { class: 'btnrow' }, `<button class="tbtn" data-a="toggle">❚❚ 暫停次波</button>`);
    const read = h('div', { class: 'readout' });
    ctrl.append(modes, sA.el, sN.el, btns, read);
    modes.addEventListener('click', e => { const m = e.target.dataset.v; if (!m) return; st.mode = m; segSet(modes, m); draw(); });
    sA.inp.addEventListener('input', () => { st.a = +sA.inp.value; draw(); });
    sN.inp.addEventListener('input', () => { st.nm = +sN.inp.value; draw(); });
    btns.addEventListener('click', e => { if (e.target.dataset.a) { st.playing = !st.playing; e.target.textContent = st.playing ? '❚❚ 暫停次波' : '▶ 播放次波'; } });
    let W, H, ctx;
    function layout() { const r = fit(canvas, stageH(root, 440)); ctx = r.ctx; W = r.w; H = r.h; draw(); }
    const sinc2 = b => (Math.abs(b) < 1e-6 ? 1 : Math.pow(Math.sin(b) / b, 2));
    const I = (mode, x) => { const lam = st.nm * 1e-6, th = x / 1000; if (mode === 'single') return sinc2(Math.PI * st.a * 1e-3 * th / lam); return Math.pow(Math.cos(Math.PI * 0.25 * th / lam), 2) * sinc2(Math.PI * 0.04 * th / lam); };
    function row(mode, y0, hh) {
      const col = wl2rgb(st.nm), left = Math.min(220, W * 0.32), pw = W - left - 16, cx = left * 0.32, cy = y0 + hh / 2;
      ctx.fillStyle = C.panel; ctx.fillRect(8, y0 + 4, left - 16, hh - 8);
      label(ctx, 16, y0 + 18, mode === 'single' ? '單狹縫' : '雙狹縫', { bold: true, size: 14 });
      const srcs = [];
      ctx.save(); ctx.beginPath(); ctx.rect(9, y0 + 5, left - 18, hh - 10); ctx.clip();
      ctx.fillStyle = C.ink;
      if (mode === 'single') {
        const sw = 14 + st.a * 0.7;
        ctx.fillRect(cx - 3, y0 + 32, 6, cy - sw / 2 - y0 - 32); ctx.fillRect(cx - 3, cy + sw / 2, 6, y0 + hh - 10 - cy - sw / 2);
        for (let i = 0; i < 7; i++) srcs.push(cy - sw / 2 + 5 + i * (sw - 10) / 6);
      } else {
        const gap = 34;
        ctx.fillRect(cx - 3, y0 + 32, 6, cy - gap / 2 - 5 - y0 - 32); ctx.fillRect(cx - 3, cy - gap / 2 + 5, 6, gap - 10); ctx.fillRect(cx - 3, cy + gap / 2 + 5, 6, y0 + hh - 10 - cy - gap / 2 - 5);
        srcs.push(cy - gap / 2, cy + gap / 2);
      }
      srcs.forEach(yy => { for (let k = 0; k < 4; k++) { const R = (st.t * 34 + k * 22) % 88; ctx.strokeStyle = css(col, (1 - R / 88) * 0.85); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(cx + 3, yy, R, -Math.PI / 2, Math.PI / 2); ctx.stroke(); } });
      srcs.forEach(yy => { ctx.fillStyle = C.hl; ctx.beginPath(); ctx.arc(cx + 3, yy, 3.2, 0, 7); ctx.fill(); });
      ctx.restore();
      label(ctx, 16, y0 + hh - 16, mode === 'single' ? `連續分布的次波源（${st.a} μm）` : '兩個分立次波源', { size: 12, color: C.mute });
      const sy = y0 + 10, sh = hh * 0.34;
      ctx.fillStyle = '#10181d'; ctx.fillRect(left, sy, pw, sh);
      for (let px = 0; px < pw; px++) { const x = px / pw * 80 - 40; ctx.fillStyle = css(col, Math.pow(I(mode, x), 0.7)); ctx.fillRect(left + px, sy, 1, sh); }
      const gy = sy + sh + 12, gh2 = hh - sh - 40;
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.beginPath(); for (let px = 0; px <= pw; px++) { const yy = gy + gh2 - I(mode, px / pw * 80 - 40) * gh2; px ? ctx.lineTo(left + px, yy) : ctx.moveTo(left + px, yy); } ctx.stroke();
      ctx.strokeStyle = C.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(left, gy + gh2); ctx.lineTo(left + pw, gy + gh2); ctx.stroke();
      label(ctx, left + pw / 2, gy + gh2 + 12, '中央', { align: 'center', size: 12, color: C.mute });
    }
    function draw() {
      if (!ctx) return;
      ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
      if (st.mode === 'both') { row('single', 2, H / 2 - 4); row('double', H / 2 + 2, H / 2 - 4); }
      else row(st.mode, 4, H - 8);
      read.innerHTML = `<div>上方暗條：屏幕上的理想亮度；下方曲線：光強分布。</div>`
        + (st.mode !== 'double' ? '<div>單狹縫：中央亮紋<b>較寬較亮</b>，兩側較窄、漸弱。</div>' : '')
        + (st.mode !== 'single' ? '<div>雙狹縫：中央附近<b>明暗交替</b>、間距近似相等。</div>' : '');
    }
    loop(root, dt => { if (st.playing) st.t += dt; draw(); });
    onResize(root, layout); layout();
  };

  /* =========================================================
     SIM 5 薄膜干涉
     ========================================================= */
  S.thinfilm = function (mount) {
    const L = shell('模擬｜薄膜干涉：兩路反射光', {
      foot: '定性模型（肥皂膜 n ≈ 1.33、近垂直入射）：色彩計算已包含反射相位改變；膜厚數值僅作延伸參考，本單元不要求膜厚或顏色計算。'
    });
    const { root, canvas, ctrl } = L; mount.appendChild(root);
    const st = { mode: 'section', age: 0, hold: 0, probe: null, d: 300, light: 'white', nm: 550, t: 0, playing: true };
    const modes = seg([['section', '剖面：兩路反射光'], ['film', '肥皂膜色帶']], 'section');
    const sD = slider('膜厚', 0, 900, 10, 300, v => `${v} nm`);
    const lights = seg([['white', '白光'], ['mono', '單色光']], 'white');
    const sN = slider('單色光波長', 420, 680, 10, 550, v => v + ' nm');
    const btns = h('div', { class: 'btnrow' }, `<button class="tbtn" data-a="toggle">❚❚ 暫停</button><button class="tbtn" data-a="restart">↺ 重新開始</button>`);
    const read = h('div', { class: 'readout' });
    ctrl.append(modes, sD.el, lights, sN.el, btns, read);
    const sync = () => { const f = st.mode === 'film'; sD.el.hidden = f; lights.hidden = f; sN.el.hidden = f || st.light !== 'mono'; btns.hidden = !f; };
    sync();
    modes.addEventListener('click', e => { const m = e.target.dataset.v; if (!m) return; st.mode = m; segSet(modes, m); sync(); });
    lights.addEventListener('click', e => { const l = e.target.dataset.v; if (!l) return; st.light = l; segSet(lights, l); sync(); });
    btns.addEventListener('click', e => {
      const a = e.target.dataset.a; if (!a) return;
      if (a === 'toggle') { st.playing = !st.playing; e.target.textContent = st.playing ? '❚❚ 暫停' : '▶ 播放'; }
      if (a === 'restart') { st.age = 0; st.hold = 0; st.probe = null; }
    });
    sD.inp.addEventListener('input', () => { st.d = +sD.inp.value; });
    sN.inp.addEventListener('input', () => { st.nm = +sN.inp.value; });
    const n = 1.33, R = (d, nm) => Math.pow(Math.sin(2 * Math.PI * n * d / nm), 2);
    function colorAt(d, mono) {
      if (mono) { const c = wl2rgb(st.nm), r = R(d, st.nm); return [c[0] * r, c[1] * r, c[2] * r]; }
      const s = [0, 0, 0], w = [0, 0, 0];
      for (let nm = 390; nm <= 700; nm += 10) { const c = wl2rgb(nm), r = R(d, nm); for (let i = 0; i < 3; i++) { s[i] += c[i] * r; w[i] += c[i]; } }
      return s.map((v, i) => Math.min(1, Math.pow(v / w[i] * 1.25, 0.8)));
    }
    const LUT = []; for (let d = 0; d <= 1400; d += 4) LUT.push(colorAt(d, false).map(v => Math.round(v * 255)));
    const lut = d => LUT[clamp(Math.round(d / 4), 0, LUT.length - 1)];
    const dTop = () => Math.max(0, 700 - st.age * 55), dBot = () => 1250 - st.age * 22;
    const thick = (xN, yN) => { const sw = 38 * Math.sin(xN * 6 + yN * 7 + st.age * 0.9) * Math.min(1, yN * 6); return Math.max(0, dTop() + (dBot() - dTop()) * Math.pow(yN, 0.9) + sw); };
    let W, H, ctx, off, octx, film = {};
    function layout() { const r = fit(canvas, stageH(root, 430)); ctx = r.ctx; W = r.w; H = r.h; }
    canvas.addEventListener('click', e => {
      if (st.mode !== 'film') return; const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      if (x > film.x0 && x < film.x0 + film.w && y > film.y0 && y < film.y0 + film.h) st.probe = { xN: (x - film.x0) / film.w, yN: (y - film.y0) / film.h };
    });
    function section(x0, y0, w, hh, d, mono) {
      ctx.fillStyle = C.panel; ctx.fillRect(x0, y0, w, hh);
      const fy = y0 + hh * 0.46, ft = 18 + clamp(d, 0, 1000) / 1000 * hh * 0.22;
      ctx.fillStyle = css(colorAt(d, mono), 0.5); ctx.fillRect(x0 + 10, fy, w - 20, ft); ctx.strokeStyle = C.A; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x0 + 10, fy); ctx.lineTo(x0 + w - 10, fy); ctx.moveTo(x0 + 10, fy + ft); ctx.lineTo(x0 + w - 10, fy + ft); ctx.stroke();
      label(ctx, x0 + 14, fy - 10, '空氣', { size: 12, color: C.mute }); label(ctx, x0 + 14, fy + ft / 2, '薄膜', { size: 12, color: C.mute }); label(ctx, x0 + 14, fy + ft + 12, '空氣', { size: 12, color: C.mute });
      const ang = 0.42, top = y0 + 26, hx = x0 + w * 0.4, len = fy - top;
      const ray = (a, b, c, e, color, wd) => { ctx.strokeStyle = color; ctx.lineWidth = wd; ctx.setLineDash([9, 6]); ctx.lineDashOffset = -st.t * 30; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, e); ctx.stroke(); ctx.setLineDash([]); };
      ray(hx - len * Math.tan(ang), top, hx, fy, mono ? css(wl2rgb(st.nm)) : C.ink, 2.4);
      ray(hx, fy, hx + len * Math.tan(ang), top, C.A, 3);
      const bxp = hx + ft * 0.3; ray(hx, fy, bxp, fy + ft, 'rgba(27,42,51,.45)', 1.5); const ex = bxp + ft * 0.3; ray(bxp, fy + ft, ex, fy, C.B, 2.4); ray(ex, fy, ex + len * Math.tan(ang), top, C.B, 3);
      label(ctx, hx + len * Math.tan(ang) - 4, top - 10, '①', { bold: true, color: C.A, align: 'center', size: 15 });
      label(ctx, ex + len * Math.tan(ang) + 12, top + 2, '②', { bold: true, color: C.B, align: 'center', size: 15 });
      label(ctx, x0 + 12, y0 + hh - 14, '① 上表面反射　② 下表面反射　→ 兩路在同一方向重疊干涉', { size: 13 });
    }
    function bars(x0, y0, w, d, mono) {
      label(ctx, x0, y0, '各波長增強／減弱', { size: 12 });
      for (let i = 0; i < 32; i++) { const nm = 390 + i * 10, r = R(d, nm), cc = wl2rgb(nm), hb = 46 * r; ctx.fillStyle = css(cc, mono && Math.abs(nm - st.nm) > 5 ? 0.15 : 0.95); ctx.fillRect(x0 + i * w / 32, y0 + 62 - hb, w / 32 - 1, hb); }
      ctx.strokeStyle = C.ink; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x0, y0 + 63); ctx.lineTo(x0 + w, y0 + 63); ctx.stroke();
    }
    function draw() {
      if (!ctx) return; ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
      const narrow = W < 560;
      if (st.mode === 'section') {
        const sw = narrow ? W - 20 : W * 0.6, sh = narrow ? H * 0.6 : H - 20; section(10, 10, sw - 10, sh, st.d, st.light === 'mono');
        const px = narrow ? 14 : sw + 14, py = narrow ? sh + 28 : 30, pw = narrow ? W - 28 : W - sw - 28;
        label(ctx, px, py, '觀察到的反射色', { size: 12 });
        ctx.fillStyle = css(colorAt(st.d, st.light === 'mono')); ctx.strokeStyle = C.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px + 32, py + 44, 28, 0, 7); ctx.fill(); ctx.stroke();
        bars(px + 76, py, pw - 76, st.d, st.light === 'mono');
        read.innerHTML = '<div>①、② 兩路反射光在觀察方向<b>重疊干涉</b>。</div><div>膜厚改變 → 各波長增強或減弱改變 → <b>顏色改變</b>。</div>';
        return;
      }
      const fw = narrow ? W - 20 : W * 0.5, fh = narrow ? H * 0.5 : H - 40;
      film = { x0: 10, y0: 26, w: fw - 10, h: fh };
      const cell = 3, nx = Math.ceil(film.w / cell), ny = Math.ceil(film.h / cell);
      if (!off || off.width !== nx || off.height !== ny) { off = document.createElement('canvas'); off.width = nx; off.height = ny; octx = off.getContext('2d'); }
      const im = octx.createImageData(nx, ny), dd = im.data;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const c = lut(thick(i / nx, j / ny)), o = (j * nx + i) * 4; dd[o] = c[0] + 16; dd[o + 1] = c[1] + 18; dd[o + 2] = c[2] + 24; dd[o + 3] = 255; }
      octx.putImageData(im, 0, 0); ctx.imageSmoothingEnabled = true; ctx.drawImage(off, film.x0, film.y0, film.w, film.h);
      ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.strokeRect(film.x0, film.y0, film.w, film.h);
      label(ctx, film.x0, 13, `直立肥皂膜（${st.age.toFixed(0)} 秒）：上薄下厚，色帶往下移`, { size: 12 });
      const px = narrow ? 14 : fw + 14, py = narrow ? film.y0 + film.h + 16 : 26, pw = narrow ? W - 28 : W - fw - 28;
      if (st.probe) {
        const d = thick(st.probe.xN, st.probe.yN);
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(film.x0 + st.probe.xN * film.w, film.y0 + st.probe.yN * film.h, 7, 0, 7); ctx.stroke();
        section(px, py, pw, narrow ? H - py - 90 : H * 0.6, d, false);
        bars(px + 4, narrow ? H - 76 : py + H * 0.6 + 22, pw - 8, d, false);
        read.innerHTML = `<div>選取點膜厚約 <b>${Math.round(d)}</b> nm（延伸參考）。</div><div>兩路反射光干涉，使某些波長增強、某些減弱。</div>`;
      } else {
        label(ctx, px + pw / 2, py + 60, '點選肥皂膜上任一點，', { align: 'center', color: C.mute, size: 14 });
        label(ctx, px + pw / 2, py + 84, '查看該處的兩路反射光。', { align: 'center', color: C.mute, size: 14 });
        read.innerHTML = '<div>重力讓肥皂水往下流：上方越來越薄、下方較厚，色帶跟著往下移；上方極薄處反射變暗。</div>';
      }
    }
    loop(root, dt => {
      st.t += dt;
      if (st.mode === 'film' && st.playing) { if (dTop() > 0) st.age += dt; else { st.hold += dt; if (st.hold > 4) { st.age = 0; st.hold = 0; } } }
      draw();
    });
    onResize(root, layout); layout();
  };

  /* 全螢幕切換後重新排版 */
  document.addEventListener('fullscreenchange', () => window.dispatchEvent(new Event('resize')));
})();
