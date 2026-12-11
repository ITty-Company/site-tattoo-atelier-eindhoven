// Фильм «One day of the atelier» 08:30 → 20:00: 7 кадров k1–k7 + 6 клипов c1–c6 (скраб по скроллу, mp4 -g 1). Механика — janosik/film.js.
// Нет клипа → ken-burns + crossfade между кадрами. Подписи глав — «Overtrek». В конце лист кальки накрывает кадр — эстафета 3D «The Pen».
const TA = window.TA || {};
const ATM = [['#e9e6e0', '#d9d4ca', '#f4efe4'], ['#ece7dd', '#dcd3c2', '#f6efe0'], ['#ebe6df', '#d8d0d8', '#efe8f6'], ['#e6e3dc', '#d0cbc0', '#f2efe8'], ['#3a4a6a', '#1e2a44', '#f0c890']];
const HOLD = .9;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };

export function initFilm(sec) {
  const F = window.FILM || { k: [], c: [] };
  const NK = Math.max(2, (F.k || []).length), UNITS = NK * HOLD + (NK - 1);
  const MIN = (F.t || []).map(s => +s.slice(0, 2) * 60 + +s.slice(3));
  const mob = matchMedia('(max-width: 760px)').matches, RM = !!TA.RM;
  const cv = sec.querySelector('.film-cv'), ctx = cv.getContext('2d', { alpha: false });
  const caps = [...sec.querySelectorAll('.cap')], clock = sec.querySelector('[data-clock]'), chn = sec.querySelector('[data-chn]');
  const hud = [...sec.querySelectorAll('.hud-st i')], hint = sec.querySelector('.film-hint'), kalk = sec.querySelector('.film-kalk');
  let dirty = true;
  const imgs = Array.from({ length: NK }, (_, i) => {
    const k = F.k && F.k[i]; if (!k) return null;
    const im = new Image(); im.decoding = 'async'; im.src = mob ? k.m : k.d; im._ok = false;
    im.onload = () => { im._ok = true; dirty = true; }; im.onerror = () => { im._ok = false; };
    return im;
  });
  TA.filmReady = new Promise(res => { const f = imgs[0]; if (!f) return res(); if (f.complete && f.naturalWidth) return res(); f.addEventListener('load', res); f.addEventListener('error', res); setTimeout(res, 3500); });
  const vids = Array.from({ length: NK - 1 }, (_, i) => (F.c && F.c[i]) ? { src: mob ? F.c[i].m : F.c[i].mp4, el: null, ok: false } : null);
  function loadClip(i) {
    const v = vids[i]; if (!v || v.el) return;
    const el = v.el = document.createElement('video');
    el.muted = true; el.playsInline = true; el.preload = 'auto'; el.setAttribute('muted', ''); el.setAttribute('playsinline', '');
    el.addEventListener('loadeddata', () => { v.ok = true; dirty = true; });
    el.addEventListener('seeked', () => { dirty = true; });
    el.addEventListener('error', () => { v.ok = false; });
    el.src = v.src; el.load();
  }
  let W = 0, H = 0, dpr = 1, p = 0, ps = 0, vis = true, last = performance.now();
  function size() { dpr = Math.min(devicePixelRatio || 1, mob ? 1.5 : 1.75); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dirty = true; }
  addEventListener('resize', size); size();
  function cover(src, sw, sh, scale = 1, ox = 0, oy = 0, alpha = 1) {
    if (!sw || !sh) return;
    const cw = cv.width, ch = cv.height, r = Math.max(cw / sw, ch / sh) * scale, dw = sw * r, dh = sh * r;
    ctx.globalAlpha = alpha; ctx.drawImage(src, (cw - dw) / 2 + ox * cw, (ch - dh) / 2 + oy * ch, dw, dh); ctx.globalAlpha = 1;
  }
  function atmos(i, alpha = 1) {   // пока кадр грузится — атмосфера главы: бумага, свет окна, силуэт стола
    const [a, b, c] = ATM[Math.min(i, ATM.length - 1)], cw = cv.width, ch = cv.height;
    ctx.globalAlpha = alpha;
    let gr = ctx.createLinearGradient(0, 0, 0, ch); gr.addColorStop(0, a); gr.addColorStop(.65, b); gr.addColorStop(1, a);
    ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
    gr = ctx.createRadialGradient(cw * .22, ch * .3, 0, cw * .22, ch * .3, Math.max(cw, ch) * .55); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = alpha * .8; ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
    ctx.globalAlpha = alpha * .35; ctx.fillStyle = '#b08a5a'; ctx.fillRect(cw * .2, ch * .62, cw * .6, ch * .05); ctx.fillRect(cw * .24, ch * .67, cw * .012, ch * .3); ctx.fillRect(cw * .76, ch * .67, cw * .012, ch * .3);
    ctx.globalAlpha = 1;
  }
  function frame(i, scale, ox, alpha) { const im = imgs[i]; if (i === 0) scale *= 1.07; if (im && im._ok) cover(im, im.naturalWidth, im.naturalHeight, scale, ox, 0, alpha); else atmos(i, alpha); }
  function kalkDip(t) {   // стык кадров закрывает лист кальки: проходит снизу вверх, на пике почти непрозрачный (без «призраков»)
    const k = Math.exp(-Math.pow((t - .54) / .07, 2)) * .22; if (k < .01) return;   // лёгкий проход листа, сцена остаётся чёткой
    const cw = cv.width, ch = cv.height, y = ch * (1.15 - t * 1.3);
    const gr = ctx.createLinearGradient(0, y - ch * .9, 0, y + ch * .4);
    gr.addColorStop(0, 'rgba(239,235,227,0)'); gr.addColorStop(.35, `rgba(239,235,227,${(k).toFixed(3)})`); gr.addColorStop(.8, `rgba(239,235,227,${(k).toFixed(3)})`); gr.addColorStop(1, 'rgba(239,235,227,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, cw, ch);
    ctx.globalAlpha = 2.2 * k; ctx.fillStyle = '#4A2F8F'; ctx.fillRect(0, y + ch * .4 - 2 * dpr, cw, 1.5 * dpr); ctx.globalAlpha = 1;   // фиолетовый край листа
  }
  function seg(p) {
    let u = clamp(p) * UNITS;
    for (let i = 0; i < NK; i++) {
      if (u <= HOLD) return { i, t: 0, hold: true, h: u / HOLD };
      u -= HOLD;
      if (i < NK - 1) { if (u <= 1) return { i, t: u, hold: false }; u -= 1; }
    }
    return { i: NK - 1, t: 0, hold: true, h: 1 };
  }
  function draw(p) {
    const s = seg(p);
    ctx.fillStyle = '#EFEBE3'; ctx.fillRect(0, 0, cv.width, cv.height);
    if (s.hold) { frame(s.i, 1 + (RM ? 0 : .025 * s.h), 0, 1); return s; }          // кадр «дышит»
    const v = vids[s.i];
    if (v && v.ok && v.el && v.el.duration) {
      const tt = clamp((s.t - .2) / .6), target = tt * (v.el.duration - .06);   // концы перехода — статичные кадры, морфинг только в середине
      if (!v.el.seeking && Math.abs(v.el.currentTime - target) > 1 / 60) { try { v.el.currentTime = target; } catch (e) {} }
      cover(v.el, v.el.videoWidth, v.el.videoHeight, 1 + (RM ? 0 : .025 * (1 - s.t)));
      kalkDip(s.t);
      return s;
    }
    const t = s.t, kb = RM ? 0 : 1;
    frame(s.i, 1.025 + .09 * ss(t) * kb, -.015 * t * kb, 1);
    const a = ss((t - .38) / .24);   // короткий кроссфейд — без «призраков»
    if (a > 0) frame(s.i + 1, 1.06 - .035 * ss(t) * kb, .012 * (1 - t) * kb, a);
    kalkDip(t);
    return s;
  }
  let cur = 0;
  function chapter(i) {
    if (i === cur) return;
    const prev = caps[cur], next = caps[i];
    if (prev) { prev.classList.remove('is-on'); TA.overtrek && TA.overtrek(prev.querySelector('.ot'), false, true); }
    if (next) { next.classList.add('is-on'); TA.overtrek && TA.overtrek(next.querySelector('.ot'), true); }
    cur = i;
  }
  const fmt = m => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(Math.floor(m % 60)).padStart(2, '0');
  function hudUp(p, s) {
    const ci = s.hold ? s.i : (s.t > .5 ? s.i + 1 : s.i);
    const txt = MIN.length ? fmt(MIN[ci]) : '';
    if (clock.textContent !== txt) { clock.textContent = txt; if (window.gsap && !RM) window.gsap.fromTo(clock, { yPercent: -40, opacity: .2 }, { yPercent: 0, opacity: 1, duration: .45, ease: 'back.out(2)' }); }
    chn.textContent = 'SHEET 0' + (ci + 1) + ' / 0' + NK;
    hud.forEach((f, k) => f.classList.toggle('on', k <= ci));
    chapter(ci);
    if (hint) hint.style.opacity = p > .02 ? 0 : 1;
    if (kalk) { const c = ss((p - .955) / .045); kalk.style.transform = `translateY(${(101 - c * 101).toFixed(2)}%)`; }   // лист кальки накрывает кадр — эстафета 3D
  }
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis) vids.forEach((v, i) => v && loadClip(i)); }, { rootMargin: '100% 0px' }).observe(sec);
  function progress() { const r = sec.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.max(0, Math.min(.1, (now - last) / 1000)); last = now;
    if (!vis) return;
    p = progress();
    const k = RM ? 1 : 1 - Math.exp(-9 * dt), np = ps + (p - ps) * k;
    if (Math.abs(np - ps) > 1e-5 || dirty) { ps = Math.abs(p - np) < 1e-4 ? p : np; const s = draw(ps); hudUp(ps, s); dirty = false; }
  }
  requestAnimationFrame(loop);
  TA.film = { seg, get p() { return ps; } };
}
