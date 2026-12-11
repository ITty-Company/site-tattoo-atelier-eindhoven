// Запись «Bring the idea»: 4 шага (стиль → размер → место → идея/имя) → готовое сообщение для Instagram DM.
// Сайт ничего не отправляет: «Copy message» + ссылка на DM (ig.me/m/zarfani.art). Черновик хранится только в sessionStorage этого браузера.
const TA = window.TA || {}, B = window.TA_BOOK || {};
const g = window.gsap;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const form = $('[data-form]');
if (form) {
  const panes = $$('[data-step]', form), tabs = $$('[data-tab]'), sum = $('[data-sum]'), err = $('[data-err]'), prev = $('[data-prev]', form), next = $('[data-next]', form);
  const line = $('.tabs-line'), done = $('[data-done]', form), KEY = 'ta_book_v1';
  let step = 0;
  const val = n => { const el = form.elements[n]; if (!el) return ''; if (el instanceof RadioNodeList) return el.value || ''; if (el.type === 'checkbox') return el.checked; return (el.value || '').trim(); };
  function message() {
    return B.msg.replace('{style}', val('style') || '—').replace('{size}', val('size') || '—').replace('{place}', val('place') || '—').replace('{idea}', val('idea') || '—')
      .replace('{ref}', val('ref') ? B.msg_ref : '').replace('{first}', val('first') ? B.msg_first : '').replace('{name}', val('name') || '—');
  }
  function save() { try { const o = {}; ['style', 'size', 'place', 'idea', 'name', 'ref', 'first'].forEach(k => o[k] = val(k)); sessionStorage.setItem(KEY, JSON.stringify(o)); } catch (e) {} }
  function restore() {
    let o = {}; try { o = JSON.parse(sessionStorage.getItem(KEY) || '{}') || {}; } catch (e) {}
    const qs = new URLSearchParams(location.search).get('style');
    if (qs) { const r = form.querySelector(`input[name=style][data-key="${qs}"]`); if (r) r.checked = true; }
    Object.entries(o).forEach(([k, v]) => { const el = form.elements[k]; if (!el || v === '' || v == null) return;
      if (el instanceof RadioNodeList) { if (!(k === 'style' && qs)) [...el].forEach(r => r.checked = r.value === v); } else if (el.type === 'checkbox') el.checked = !!v; else el.value = v; });
  }
  let typing = null;
  function render() {   // превью «пишется»: новый текст печатается быстро, без мигания
    const txt = message(); if (sum.dataset.full === txt) return; sum.dataset.full = txt;
    if (TA.RM || !g) { sum.textContent = txt; return; }
    const old = sum.textContent; let k = 0; while (k < old.length && old[k] === txt[k]) k++;
    if (typing) typing.kill(); const o = { n: k };
    typing = g.to(o, { n: txt.length, duration: Math.min(.8, (txt.length - k) * .012), ease: 'none', onUpdate: () => sum.textContent = txt.slice(0, Math.round(o.n)) });
  }
  function check(s) {
    const need = [['style', B.err_style], ['size', B.err_size], ['place', B.err_place]];
    if (s < 3) { const [n, m] = need[s]; return val(n) ? '' : m; }
    if (s === 3) { if (!val('idea')) { form.elements.idea.setAttribute('aria-invalid', 'true'); form.elements.idea.focus(); return B.err_idea; }
      form.elements.idea.removeAttribute('aria-invalid'); if (!val('name')) { form.elements.name.setAttribute('aria-invalid', 'true'); form.elements.name.focus(); return B.err_name; }
      form.elements.name.removeAttribute('aria-invalid'); }
    return '';
  }
  function show(s) {
    step = s; err.textContent = '';
    panes.forEach((p, k) => p.classList.toggle('is-on', k === s));
    tabs.forEach((t, k) => { t.classList.toggle('is-on', k === s); t.classList.toggle('is-done', k < s); t.setAttribute('aria-selected', k === s ? 'true' : 'false'); });
    if (line) line.style.setProperty('--sp', ((s + 1) / panes.length).toFixed(3));
    prev.hidden = s === 0; next.hidden = s === panes.length - 1;
    if (s === panes.length - 1) { const h = $('.ot', panes[s]); if (h && TA.overtrek) TA.overtrek(h, true); }
    if (g && !TA.RM) g.fromTo(panes[s], { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .5, ease: 'power3.out' });
  }
  next.addEventListener('click', () => { const e = check(step); if (e) { err.textContent = e; return; } show(Math.min(panes.length - 1, step + 1)); });
  prev.addEventListener('click', () => show(Math.max(0, step - 1)));
  tabs.forEach((t, k) => t.addEventListener('click', () => { for (let s = 0; s < k; s++) { const e = check(s); if (e) { show(s); err.textContent = e; return; } } show(k); }));
  form.addEventListener('change', e => { save(); render(); if (e.target.type === 'radio' && step < 3) setTimeout(() => { if (!check(step)) show(step + 1); }, 260); });
  form.addEventListener('input', () => { save(); render(); });
  async function copy() {
    const txt = message(), b = $('[data-copy]', form);
    let ok = false; try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = txt; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select(); try { ok = document.execCommand('copy'); } catch (e2) {} ta.remove(); }
    if (ok) { const o = b.textContent; b.textContent = B.copied; setTimeout(() => b.textContent = o, 2200); }
    stamp();
  }
  function stamp() { if (!done || !done.hidden) return; done.hidden = false; if (g && !TA.RM) g.fromTo(done, { scale: 2.2, opacity: 0, rotate: -18 }, { scale: 1, opacity: 1, rotate: -5, duration: .5, ease: 'back.out(2.5)' }); }
  $('[data-copy]', form).addEventListener('click', copy);
  $('[data-dm]', form).addEventListener('click', () => { copy(); });   // копируем текст перед открытием DM — останется вставить
  restore(); render(); show(0);
}
