/* ===== HISTORIAL ESCOLAR 2026 · lógica ===== */
(() => {
  'use strict';

  /* ---------- CONFIGURACIÓN ---------- */
  // Pegar aquí la URL de la implementación de Apps Script (termina en /exec).
  // Si queda vacía, el sitio muestra datos de ejemplo.
  const API_URL = 'https://script.google.com/macros/s/AKfycbx2nDiH5uBx4OGqBsiYDb1GV3bVyzg5nieH7ZUrS_VJuth7y-mNQk1kUYBjw3LlljnQ/exec';

  // Nombre visible de cada categoría (la clave es el id de la sección en el HTML)
  const CATEGORIAS = {
    actos: 'Acto escolar', proyectos: 'Proyecto institucional', jornadas: 'Jornada de reflexión',
    salidas: 'Salida educativa', actividades: 'Actividad deportiva, cultural o recreativa',
    encuentros: 'Encuentro / exposición', distinciones: 'Distinción'
  };

  /* ---------- DATOS DE EJEMPLO (solo sin API_URL) ---------- */
  const DEMO = [
    { categoria:'actos', titulo:'Acto del 25 de Mayo', grados:'1° a 7°', fecha:'2026-05-25',
      resena:'Toda la escuela se reunió para recordar la Revolución de Mayo con danzas, poesías y una muestra de trajes de época.', fotos:[] },
    { categoria:'salidas', titulo:'Visita al Museo del Área Fundacional', grados:'4° y 5°', fecha:'2026-06-10',
      resena:'Recorrimos el museo y trabajamos con fuentes históricas sobre la fundación de Mendoza.', fotos:[] },
    { categoria:'distinciones', titulo:'Reconocimiento a la trayectoria docente', grados:'Docentes', fecha:'', resena:'', fotos:[] }
  ];

  /* ---------- UTILIDADES ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

  function formatDate(iso) {
    if (!iso) return '';
    const d = new Date(iso + 'T12:00:00');
    return isNaN(d) ? '' : d.toLocaleDateString('es-AR', { day:'numeric', month:'long', year:'numeric' });
  }

  // Si la foto de Drive falla, probamos con la URL alternativa antes de mostrar un ícono.
  function setImg(img, photo, onFail) {
    img.src = photo.url;
    img.onerror = () => {
      if (photo.alt && img.src !== photo.alt) { img.src = photo.alt; return; }
      img.onerror = null; onFail && onFail();
    };
  }

  /* ---------- TARJETAS ---------- */
  function buildCard(ev) {
    const card = el('button', 'card');
    card.type = 'button';
    card.setAttribute('aria-label', 'Ver ' + ev.titulo);

    const holder = el('div');
    const placeholder = () => { holder.replaceChildren(Object.assign(el('div', 'card__img empty', '📚'))); };
    if (ev.fotos.length) {
      const img = el('img', 'card__img'); img.loading = 'lazy'; img.alt = ev.titulo;
      setImg(img, ev.fotos[0], placeholder); holder.append(img);
    } else placeholder();

    const body = el('div', 'card__body');
    body.append(el('span', 'chip', CATEGORIAS[ev.categoria] || 'Historial'), el('h3', '', ev.titulo));
    const meta = [ev.grados, formatDate(ev.fecha)].filter(Boolean).join(' · ');
    if (meta) body.append(el('p', 'meta', meta));
    if (ev.resena) body.append(el('p', 'sum', ev.resena));
    card.append(holder, body);
    card.addEventListener('click', () => openModal(ev));
    return card;
  }

  function render(events) {
    // Orden: más reciente primero; sin fecha al final
    events.sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

    $$('.grid').forEach(grid => {
      const cat = grid.dataset.cat;
      const list = cat === 'recientes' ? events.slice(0, 6) : events.filter(e => e.categoria === cat);
      grid.replaceChildren();
      if (!list.length) {
        grid.append(el('p', 'state', 'Todavía no hay publicaciones en esta sección. Pronto se irán sumando.'));
        return;
      }
      list.forEach(ev => grid.append(buildCard(ev)));
    });
  }

  /* ---------- MODAL / GALERÍA ---------- */
  const modal = $('#modal'); let current = null, idx = 0, lastFocus = null;

  function showPhoto() {
    const photos = current.fotos, img = $('#mImg');
    $('#mGallery').classList.toggle('single', photos.length <= 1);
    $('#mGallery').hidden = !photos.length;
    if (!photos.length) return;
    img.alt = current.titulo + ' (foto ' + (idx + 1) + ')';
    setImg(img, photos[idx]);
    $('#mCount').textContent = (idx + 1) + ' / ' + photos.length;
  }
  function step(n) { if (current.fotos.length > 1) { idx = (idx + n + current.fotos.length) % current.fotos.length; showPhoto(); } }

  function openModal(ev) {
    current = ev; idx = 0; lastFocus = document.activeElement;
    $('#mCat').textContent = CATEGORIAS[ev.categoria] || 'Historial';
    $('#mTitle').textContent = ev.titulo;
    $('#mMeta').textContent = [ev.grados && 'Participan: ' + ev.grados, formatDate(ev.fecha)].filter(Boolean).join(' · ');
    $('#mText').textContent = ev.resena || 'Esta publicación todavía no tiene reseña.';
    showPhoto();
    modal.hidden = false; document.body.style.overflow = 'hidden'; $('#mClose').focus();
  }
  function closeModal() { modal.hidden = true; document.body.style.overflow = ''; lastFocus && lastFocus.focus(); }

  $('#mClose').onclick = closeModal;
  $('#mPrev').onclick = () => step(-1);
  $('#mNext').onclick = () => step(1);
  modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });
  document.addEventListener('keydown', e => {
    if (modal.hidden) return;
    if (e.key === 'Escape') closeModal();
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
  });

  /* ---------- MENÚ ---------- */
  const toggle = $('#navToggle'), list = $('#navList');
  toggle.onclick = () => {
    const open = list.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  };
  list.addEventListener('click', e => { if (e.target.tagName === 'A') { list.classList.remove('open'); toggle.setAttribute('aria-expanded', false); } });

  // Resalta la sección visible
  const links = $$('.nav__list a');
  const io = new IntersectionObserver(entries => entries.forEach(en => {
    if (en.isIntersecting) links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + en.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  $$('main section[id]').forEach(s => io.observe(s));

  /* ---------- CARGA DE DATOS ---------- */
  async function load() {
    $$('.grid').forEach(g => { g.replaceChildren(el('div', 'skeleton'), el('div', 'skeleton'), el('div', 'skeleton')); });
    if (!API_URL) { render(DEMO); return; }
    try {
      const res = await fetch(API_URL);
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      render(data.eventos || []);
    } catch (err) {
      console.error(err);
      $$('.grid').forEach(g => g.replaceChildren(el('p', 'state', 'No pudimos cargar el historial en este momento. Intentá nuevamente en unos minutos.')));
    }
  }
  load();
})();
