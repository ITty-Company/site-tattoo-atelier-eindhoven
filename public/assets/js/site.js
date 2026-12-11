// Tattoo Atelier Eindhoven — site.js: Lenis + motion-kit, заголовки «Overtrek» (стенсил-контур → тушь), шапка «Lineaal» (линейка-прогресс стенсил + тушь),
// шторка «Kalkpapier», курсор «Naald», прелоадер «Overtrek» (честный счёт), эффекты секций, фильм / 3D «The Pen» / запись, ?demo=1 / ?fp= / ?p=.
// Механика (прелоадер, шторка между страницами, демо/стоп-кадры) — как у janosik / kapsalon-milan; приёмы секций — свои (_notes/SECTIONS.md).
import { MK } from '/assets/vendor/motion-kit.js';
const g = window.gsap, ST = window.ScrollTrigger;
const html = document.documentElement, body = document.body;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOB = matchMedia('(max-width: 760px)').matches;
const Q = new URLSearchParams(location.search);
const DEMO = Q.has('demo'), FP = Q.get('fp'), PP = Q.get('p');
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const TA = window.TA = window.TA || {};
const CFG = window.TA_CFG || { lang: 'en', cur: {} };
Object.assign(TA, { RM, MOB, Q, CFG });
if (RM) html.classList.add('rm');
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
if (g) g.registerPlugin(...[ST, window.SplitText, window.Flip, window.ScrambleTextPlugin, window.DrawSVGPlugin].filter(Boolean));
const DARK = '.rail,.ft,.kalkline,.adr,.co-route,.wo-ig,.co-hero,.pr-qa,.mq,.bo-sum,.ac-deck';
$$('.ot').forEach(h => { if (h.closest(DARK)) h.classList.add('ot-dark'); });

/* ── «Overtrek»: каждое слово — сначала фиолетовый контур (стенсил), затем тушь заливает слева направо; контур остаётся со сдвигом ── */
function otPrep(h) {
  if (h._ot) return h._ot;
  const t = $('.ot-t', h), s = t.cloneNode(true);
  s.className = 'ot-t ot-s'; s.setAttribute('aria-hidden', 'true'); h.append(s);
  let iw = [t], sw = [s];
  try { iw = new window.SplitText(t, { type: 'words', wordsClass: 'ot-w' }).words; sw = new window.SplitText(s, { type: 'words', wordsClass: 'ot-w' }).words; } catch (e) {}
  const O = h._ot = { iw, sw };
  h.classList.add('ot-ready');
  g.set(sw, { clipPath: 'inset(-10% 108% -10% 0)' }); g.set(iw, { clipPath: 'inset(-10% 108% -10% 0)' });
  return O;
}
function overtrek(h, show = true, instant = false) {
  if (!h) return;
  if (RM || !g || !window.SplitText) { h.classList.add('ot-ready'); return; }
  const O = otPrep(h);
  if (h._tl) h._tl.kill();
  const tl = h._tl = g.timeline();
  const n = Math.max(1, O.iw.length), st = Math.min(.09, .9 / n);
  if (show) {
    h._shown = 1;
    tl.to(O.sw, { clipPath: 'inset(-10% -8% -10% 0)', duration: .55, ease: 'power1.inOut', stagger: st }, 0)
      .to(O.iw, { clipPath: 'inset(-10% -8% -10% 0)', duration: .7, ease: 'power2.out', stagger: st }, .38);
  } else {
    h._shown = 0;
    tl.to(O.iw, { clipPath: 'inset(-10% 0% -10% 100%)', duration: .3, ease: 'power2.in', stagger: st * .4 }, 0)
      .to(O.sw, { clipPath: 'inset(-10% 0% -10% 100%)', duration: .3, ease: 'power2.in', stagger: st * .4 }, .1)
      .add(() => { g.set(O.sw, { clipPath: 'inset(-10% 108% -10% 0)' }); g.set(O.iw, { clipPath: 'inset(-10% 108% -10% 0)' }); });
  }
  if (instant) tl.progress(1);
  return tl;
}
TA.overtrek = overtrek;

/* ── шторка «Kalkpapier»: лист кальки накрывает снизу вверх, снимается вверх, угол «отлипает» ── */
const KK = $('.kalk'), sheet = $('.kk-sheet');
function kalkIn() {
  let t = null; try { t = sessionStorage.getItem('kk'); sessionStorage.removeItem('kk'); } catch (e) {}
  if (!KK || !g) return false;
  if (t && !RM) {
    html.classList.add('kk-on'); $('[data-kk-title]').textContent = t; g.set(KK, { yPercent: 0, skewY: 0 });
    g.timeline({ delay: .12 }).to(sheet, { '--peel': 1, duration: .35, ease: 'power2.out' })
      .to(KK, { yPercent: -106, skewY: -2.5, duration: .85, ease: 'power3.inOut', onComplete: () => { html.classList.remove('kk-on'); g.set(sheet, { '--peel': 0 }); } }, .15);
    return true;
  }
  g.set(KK, { yPercent: 106 }); return false;
}
function isInternal(a) {
  const h = a.getAttribute('href'); if (!h || h.startsWith('#') || a.target || a.hasAttribute('download') || /^(tel|mailto|https?:)/.test(h)) return false;
  let u; try { u = new URL(h, location.href); } catch (e) { return false; }
  return u.origin === location.origin && (u.pathname !== location.pathname || u.search !== location.search);
}
function go(href, title) {
  if (RM || !g || !KK) { location.href = href; return; }
  title = title || 'ATELIER'; $('[data-kk-title]').textContent = title; html.classList.add('kk-on');
  try { sessionStorage.setItem('kk', title); } catch (e) {}
  let done = false; const nav = () => { if (!done) { done = true; location.href = href; } };
  g.timeline().set(KK, { yPercent: 106, skewY: 3 }).to(KK, { yPercent: 0, skewY: 0, duration: .62, ease: 'power3.inOut' })
    .fromTo('.kk-t', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .35, ease: 'power2.out', onComplete: nav }, '-=0.2');
  setTimeout(nav, 1400);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a'); if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button) return;
  if (!isInternal(a)) { const h = a.getAttribute('href'); if (h && h.startsWith('#')) { const t = document.getElementById(h.slice(1)); if (t && TA.lenis) { e.preventDefault(); TA.lenis.scrollTo(t, { offset: -90 }); } } return; }
  e.preventDefault(); closeMenu(); go(a.href, a.dataset.rt);
});
addEventListener('pageshow', e => { if (e.persisted && KK && g) { g.set(KK, { yPercent: 106 }); html.classList.remove('kk-on'); } });

/* ── мобильное меню (лист кальки снизу) ── */
const burger = $('.hd-burger'), mnav = $('#mnav');
function closeMenu() { if (!mnav || !mnav.classList.contains('is-open')) return; mnav.classList.remove('is-open'); burger.setAttribute('aria-expanded', 'false'); setTimeout(() => mnav.hidden = true, 650); TA.lenis && TA.lenis.start(); }
if (burger && mnav) {
  burger.addEventListener('click', () => {
    if (mnav.classList.contains('is-open')) return closeMenu();
    mnav.hidden = false; const H0 = $('[data-hd]'); H0 && H0.classList.remove('hd-inv'); requestAnimationFrame(() => requestAnimationFrame(() => mnav.classList.add('is-open'))); burger.setAttribute('aria-expanded', 'true'); TA.lenis && TA.lenis.stop();
  });
  addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });
}

/* ── курсор «Naald»: точка туши + фиолетовое кольцо; над ссылкой кольцо сжимается в прокол ── */
function cursor() {
  if (RM || !g || !matchMedia('(pointer:fine)').matches) return;
  const P = $('.nd'), T = $('.nd-t'); if (!P) return;
  html.classList.add('has-nd'); addEventListener('mousemove', () => g.set(P, { opacity: 1 }), { once: true });
  const x = g.quickTo(P, 'x', { duration: .14, ease: 'power3' }), y = g.quickTo(P, 'y', { duration: .14, ease: 'power3' });
  addEventListener('mousemove', e => { x(e.clientX); y(e.clientY); }, { passive: true });
  const L = CFG.cur || {};
  TA.cursorLabel = k => { if (k && L[k]) { T.textContent = L[k]; P.classList.add('has-t'); } else P.classList.remove('has-t'); };
  document.addEventListener('mouseover', e => {
    P.classList.toggle('is-dark', !!e.target.closest(DARK));
    const el = e.target.closest('[data-cursor],a,button,select,label,input,textarea,summary');
    if (!el) { P.classList.remove('is-link', 'has-t'); return; }
    P.classList.add('is-link'); const k = el.dataset && el.dataset.cursor;
    if (k && L[k]) { T.textContent = L[k]; P.classList.add('has-t'); } else P.classList.remove('has-t');
  });
  document.addEventListener('mouseleave', () => g.set(P, { opacity: 0 })); document.addEventListener('mouseenter', () => g.set(P, { opacity: 1 }));
}

/* ── шапка: прячется вниз, линейка = прогресс (стенсил впереди, тушь догоняет) ── */
function header() {
  const hd = $('[data-hd]'); if (!hd) return; let last = 0; const pi = { v: 0 };
  const on = y => {
    const max = document.documentElement.scrollHeight - innerHeight, p = max > 0 ? Math.min(1, y / max) : 0;
    hd.style.setProperty('--p', p.toFixed(4));
    if (g && !RM) g.to(pi, { v: p, duration: .9, ease: 'power2.out', overwrite: true, onUpdate: () => hd.style.setProperty('--pi', pi.v.toFixed(4)) }); else hd.style.setProperty('--pi', p.toFixed(4));
    hd.classList.toggle('is-solid', y > 40);
    let inv = false; if (y <= 40) { const el = document.elementsFromPoint(innerWidth / 2, 12).find(e => !e.closest('.hd')); inv = !!(el && el.closest(DARK)); }
    hd.classList.toggle('hd-inv', inv);
    const hide = y > last + 3 && y > 260 && !(mnav && mnav.classList.contains('is-open'));
    if (hide) { hd.classList.add('is-hidden'); html.classList.add('hd-gone'); }
    else if (y < last - 3 || y < 260) { hd.classList.remove('is-hidden'); html.classList.remove('hd-gone'); }
    last = y;
  };
  if (TA.lenis) TA.lenis.on('scroll', l => on(l.scroll)); else addEventListener('scroll', () => on(scrollY), { passive: true });
  on(scrollY);
  hd.addEventListener('focusin', () => hd.classList.remove('is-hidden'));
}

/* ── эффекты секций ── */
function drawPair(svg, trigger, opts = {}) {   // стенсил-группа рисуется, тушь догоняет (DrawSVG)
  const s = $$('.br-s path, .fl-s, .pb-s, .rl-s, .nf-s', svg), i = $$('.br-i path, .fl-i, .pb-i, .rl-i, .nf-i', svg);
  if (!s.length || !i.length) return null;
  if (opts.scrub) {
    const tl = g.timeline({ scrollTrigger: { trigger: trigger || svg, start: opts.start || 'top 75%', end: opts.end || 'bottom 40%', scrub: true } });
    tl.fromTo(s, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', duration: 1 }, 0).fromTo(i, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', duration: 1 }, .35);
    return tl;
  }
  const tl = g.timeline({ paused: !!opts.paused, scrollTrigger: opts.paused ? undefined : { trigger: trigger || svg, start: opts.start || 'top 82%' } });
  tl.fromTo(s, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.1, ease: 'power1.inOut', stagger: .04 }, 0).fromTo(i, { drawSVG: '0%' }, { drawSVG: '100%', duration: 1.2, ease: 'power2.inOut', stagger: .04 }, .55);
  return tl;
}
function sections() {
  if (!g || !ST) return;
  const heads = $$('.ot').filter(h => !h.closest('.cap') && !h.closest('.k3-end') && !h.closest('.pane-send'));
  heads.forEach(h => {
    if (RM) { h.classList.add('ot-ready'); return; }
    otPrep(h);
    ST.create({ trigger: h, start: 'top 88%', onEnter: () => overtrek(h, true), onLeaveBack: () => overtrek(h, false) });
  });
  if (!RM && 'IntersectionObserver' in window) {   // страховка: заголовок в кадре 1.6 с → доигран
    const io = new IntersectionObserver(es => es.forEach(en => { const h = en.target; clearTimeout(h._fb); if (!en.isIntersecting) return;
      h._fb = setTimeout(() => { if (!h._shown) overtrek(h, true, true); else if (h._tl && h._tl.progress() < 1) h._tl.progress(1); }, 1600); }), { threshold: .3 });
    heads.forEach(h => io.observe(h));
  }
  // манифест: заливка слов скраб-скроллом
  $$('[data-fill]').forEach(p => {
    const words = p.textContent.trim().split(/\s+/); p.textContent = '';
    words.forEach((w, i) => { const s = document.createElement('span'); s.className = 'wd'; s.textContent = w; p.append(s, i < words.length - 1 ? ' ' : ''); });
    const ws = $$('.wd', p); if (RM) return ws.forEach(w => w.style.opacity = 1);
    g.to(ws, { opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 80%', end: 'bottom 45%', scrub: true } });
  });
  if (RM) return;
  // ветка: стенсил → тушь (скраб)
  $$('[data-branch]').forEach(b => drawPair(b, b.closest('section'), { scrub: true, start: 'top 70%', end: 'center 40%' }));
  // флэш-листы: каждый рисуется при входе
  $$('.fl .fl-svg, .fcard .fl-svg, .ac-ill').forEach(s => drawPair(s, s.closest('.fl,.fcard,.card') || s));
  $$('.co-br').forEach(s => drawPair(s, s, { start: 'top 90%' }));
  $$('.bo-sum-br path').forEach(p => g.fromTo(p, { drawSVG: '0%' }, { drawSVG: '100%', duration: 2.2, ease: 'power2.inOut', delay: .6 }));
  // лента шагов: линия растёт вместе с горизонтальным скроллом
  const rail = $('.rail[data-horizontal]');
  if (rail) {
    const tr = $('.track', rail), rl = $('.rail-line', rail);
    if (rl) drawPair(rl, rail, { scrub: true, start: 'top top', end: () => '+=' + Math.max(1, tr.scrollWidth - innerWidth) });
    g.from($$('.sh-line path', rail), { drawSVG: '0%', duration: 1.4, ease: 'power2.inOut', stagger: .15, scrollTrigger: { trigger: rail, start: 'top 40%' } });
  }
  // KALK: лист кальки едет по фразе и перекрашивает её
  $$('.kalkline').forEach(k => g.fromTo(k, { '--k': 0 }, { '--k': 1, ease: 'none', scrollTrigger: { trigger: k, start: 'top 75%', end: 'bottom 55%', scrub: true } }));
  // адрес/контакт: маршрут рисуется, пин-игла падает
  $$('[data-map]').forEach(m => {
    const r = $('[data-route]', m), pin = $('[data-pin]', m);
    if (r) g.fromTo(r, { drawSVG: '0%' }, { drawSVG: '100%', ease: 'none', scrollTrigger: { trigger: m, start: 'top 80%', end: 'center 45%', scrub: true } });
    if (pin) g.from(pin, { y: -220, opacity: 0, duration: 1, ease: 'power4.in', scrollTrigger: { trigger: m, start: 'top 45%' }, onComplete: () => g.fromTo(pin, { scaleY: .85 }, { scaleY: 1, duration: .6, ease: 'elastic.out(1,0.4)', transformOrigin: '50% 100%' }) });
    g.from($$('.blocks rect', m), { scale: .6, opacity: 0, transformOrigin: '50% 50%', stagger: .05, duration: .8, ease: 'back.out(2)', scrollTrigger: { trigger: m, start: 'top 85%' } });
  });
  // футер: ATELIER — контур фиолетом, тушь заливает скраб-скроллом
  $$('[data-ft] .ft-mark').forEach(mk => g.fromTo(mk, { '--f': 0 }, { '--f': 1, ease: 'none', scrollTrigger: { trigger: mk, start: 'top 95%', end: 'bottom bottom', scrub: true } }));
  // окно-кадр раскрывается (work)
  $$('[data-win]').forEach(w => g.to(w, { clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none', scrollTrigger: { trigger: w.parentElement, start: 'top top', end: 'bottom 30%', scrub: true } }));
  // ScrambleText: @zarfani.art, координаты
  $$('[data-scramble]').forEach(a => {
    const txt = a.dataset.scramble, run = () => g.to(a, { duration: 1.4, scrambleText: { text: txt, chars: a.classList.contains('coord') ? '0123456789.°' : 'abcdefghijklmnopqrstuvwxyz.@', speed: .6 } });
    ST.create({ trigger: a, start: 'top 85%', once: true, onEnter: run }); a.addEventListener('mouseenter', run);
  });
  // process: номер шага слева меняется, шаг подсвечен, ветка растёт по шагам
  const ps = $('[data-psteps]');
  if (ps) {
    const big = $('[data-pbig]', ps), steps = $$('.ps', ps);
    steps.forEach((s, k) => ST.create({ trigger: s, start: 'top 55%', end: 'bottom 55%', onToggle: e => { if (!e.isActive) return; steps.forEach(x => x.classList.toggle('is-on', x === s));
      g.to(big, { duration: .6, scrambleText: { text: '0' + (k + 1), chars: '0123456789', speed: .8 } }); } }));
    const br = $('.pr-br', ps); if (br) drawPair(br, ps, { scrub: true, start: 'top 30%', end: 'bottom 70%' });
  }
  // work: Flip-фильтр стилей
  const fg = $('[data-fgrid]');
  if (fg && window.Flip) {
    $$('.chip').forEach(c => c.addEventListener('click', () => {
      $$('.chip').forEach(x => x.classList.toggle('is-on', x === c)); const f = c.dataset.f, cards = $$('.fcard', fg);
      const state = Flip.getState(cards);
      cards.forEach(card => card.classList.toggle('is-hidden', f !== 'all' && card.dataset.cat !== f));
      Flip.from(state, { duration: .7, ease: 'power3.inOut', stagger: .03, absolute: true, onEnter: el => g.fromTo(el, { opacity: 0, scale: .9 }, { opacity: 1, scale: 1, duration: .5 }), onLeave: el => g.to(el, { opacity: 0, scale: .9, duration: .4 }), onComplete: () => ST.refresh() });
    }));
  }
  // 404: стенсил-линия тянется за курсором, тушь не догоняет
  const nf = $('[data-nf]');
  if (nf) {
    const s = $('.nf-s', nf), i = $('.nf-i', nf), o = { y: 100, iy: 100 };
    const d = y => `M0 100C200 ${100 + (y - 100) * .4} 400 ${y} 800 ${100 + (y - 100) * .2}`;
    addEventListener('mousemove', e => { const r = nf.getBoundingClientRect(); const y = clamp((e.clientY - r.top) / r.height, -.5, 1.5) * 200;
      g.to(o, { y, duration: .4, overwrite: 'auto', onUpdate: () => s.setAttribute('d', d(o.y)) }); g.to(o, { iy: y, duration: 1.8, ease: 'power1.out', overwrite: false, onUpdate: () => i.setAttribute('d', d(o.iy)) }); });
    drawPair(nf, nf, { start: 'top 100%' });
  }
}

/* ── прелоадер «Overtrek» (честный счёт: шрифты 30% + первый кадр 40% + ровная отрисовка 30%) ── */
function preloader(fromKalk) {
  let seen = false; try { seen = !!sessionStorage.getItem('ta_seen'); sessionStorage.setItem('ta_seen', '1'); } catch (e) {}
  if (!body.classList.contains('has-pre') || seen || fromKalk || !g) return Promise.resolve();
  const fast = RM || DEMO || FP != null || PP != null;
  const BD = ($('.film-kalk svg') || { innerHTML: '' }).innerHTML;
  const pre = document.createElement('div'); pre.className = 'pre'; pre.setAttribute('aria-hidden', 'true');
  pre.innerHTML = `<div class="pre-in"><svg class="pre-br" viewBox="0 0 420 240"><g class="pg-s">${BD}</g><g class="pg-i">${BD}</g></svg><span class="pre-n">000</span><span class="pre-t">${CFG.pre || ''}</span></div>`;
  body.append(pre);
  $$('.pg-s path', pre).forEach(p => p.classList.add('pb-s')); $$('.pg-i path', pre).forEach(p => p.classList.add('pb-i'));
  const n = $('.pre-n', pre), ps = $$('.pb-s', pre), pi = $$('.pb-i', pre);
  if (window.DrawSVGPlugin) { g.set(ps, { drawSVG: '0%' }); g.set(pi, { drawSVG: '0%' }); }
  const parts = { fonts: 0, film: 0, draw: 0 };
  document.fonts && document.fonts.ready.then(() => parts.fonts = 1);
  (TA.filmReady || Promise.resolve()).then(() => parts.film = 1);
  let fr = 0, lastT = performance.now(); const cnt = t => { if (t - lastT < 34) fr++; lastT = t; if (fr < 24) requestAnimationFrame(cnt); else parts.draw = 1; }; requestAnimationFrame(cnt);
  const t0 = performance.now(); let shown = 0, skip = false;
  if (!fast) setTimeout(() => { const s = () => skip = true; addEventListener('wheel', s, { once: true, passive: true }); addEventListener('touchstart', s, { once: true, passive: true }); addEventListener('keydown', s, { once: true }); }, 1000);
  return new Promise(res => {
    const tick = () => {
      const el = performance.now() - t0, target = Math.min(1, parts.fonts * .3 + parts.film * .4 + parts.draw * .3);
      shown += Math.min(1 / 30, (target - shown) * .12);
      if (target >= 1 && shown > .99) shown = 1;
      if (el > 4500 || skip || fast) shown = 1;
      n.textContent = String(Math.round(shown * 100)).padStart(3, '0');
      if (window.DrawSVGPlugin) { g.set(ps, { drawSVG: `0% ${(shown * 100).toFixed(1)}%` }); g.set(pi, { drawSVG: `0% ${clamp(shown * 1.25 - .25) * 100}%` }); }
      if (shown >= 1 && el > (fast ? 0 : 500)) {
        g.timeline({ onComplete: () => pre.remove() }).to($('.pre-in', pre), { opacity: 0, y: -20, duration: fast ? .01 : .35 })
          .to(pre, { yPercent: -106, skewY: -2.5, duration: fast ? .01 : .9, ease: 'power3.inOut' }, fast ? 0 : .15);
        setTimeout(res, fast ? 0 : 420); return;
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
}

/* ── демо и стоп-кадры ── */
const topOf = el => el.getBoundingClientRect().top + scrollY;
function scrollToY(y) { if (TA.lenis) TA.lenis.scrollTo(y, { immediate: true, force: true }); else scrollTo(0, y); }
function stops() {
  const film = $('#film'), k = $('#pen');
  if (FP != null && film) scrollToY(topOf(film) + (+FP) * (film.offsetHeight - innerHeight));
  if (PP != null && k) scrollToY(topOf(k) + (+PP) * (k.offsetHeight - innerHeight));
}
function demo() {
  const len = +(Q.get('len') || 46), film = $('#film'), k = $('#pen');
  const H = document.documentElement.scrollHeight - innerHeight;
  const fEnd = film ? topOf(film) + film.offsetHeight - innerHeight : H * .4, kEnd = k ? topOf(k) + k.offsetHeight - innerHeight : H * .7;
  const K = [[0, 0], [2, 0], [len * .44, fEnd], [len * .47, fEnd], [len * .84, kEnd], [len * .86, kEnd], [len, H]];
  const ss = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
  const t0 = performance.now(); window.__demo = { t: 0, len };
  const f = () => {
    const t = (performance.now() - t0) / 1000; window.__demo.t = t; let y = H;
    for (let i = 0; i < K.length - 1; i++) if (t <= K[i + 1][0]) { const a = K[i], b = K[i + 1]; y = a[1] + (b[1] - a[1]) * ss((t - a[0]) / ((b[0] - a[0]) || 1)); break; }
    scrollToY(y); if (t < len) requestAnimationFrame(f); else window.__demo.done = true;
  };
  f();
}

/* ── старт ── */
async function start() {
  const fromKalk = kalkIn();
  if (g) { try { MK.init(); } catch (e) { console.warn('MK', e); } TA.lenis = MK.lenis; }
  if (TA.lenis) TA.lenis.stop();
  header(); cursor();
  const V = window.TA_V || {};
  const film = $('[data-film]');
  if (film) { try { const m = await import('/assets/js/film.js?v=' + (V.film || '')); m.initFilm(film); } catch (e) { console.warn('film', e); } }
  try { sections(); } catch (e) { console.warn('sections', e); }
  if ($('[data-form]')) { try { await import('/assets/js/book.js?v=' + (V.book || '')); } catch (e) { console.warn('book', e); } }
  await preloader(fromKalk);
  body.classList.remove('is-locked'); if (TA.lenis) TA.lenis.start();
  const hero = $('.cap.is-on .ot'); if (hero) overtrek(hero, true);
  const pEls = $$('[data-pen]');
  if (pEls.length) {
    const load = () => import('/assets/js/pen.js?v=' + (V.pen || '')).then(m => pEls.forEach(el => m.initPen(el, el.dataset.pen))).catch(e => { console.warn('pen', e); pEls.forEach(el => (el.closest('.k3') || el).classList.add('no-gl')); });
    if (PP != null || DEMO || !film) await load(); else ('requestIdleCallback' in window ? requestIdleCallback(load, { timeout: 1200 }) : setTimeout(load, 300));
  }
  if (ST) { ST.refresh(); setTimeout(() => ST.refresh(), 800); }
  if (location.hash) { const t = document.getElementById(decodeURIComponent(location.hash.slice(1))); if (t) setTimeout(() => TA.lenis ? TA.lenis.scrollTo(t, { offset: -120, immediate: true }) : t.scrollIntoView(), 250); }
  if (FP != null || PP != null) setTimeout(stops, 300);
  if (DEMO) setTimeout(demo, 400);
  dispatchEvent(new Event('ta:ready'));
}
start();
