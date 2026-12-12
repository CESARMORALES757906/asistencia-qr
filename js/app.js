// Pantallas de la app.
(() => {
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const app = $('#app');
  const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const plural = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const S = () => Store.state;

  const ICON = {
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>'
  };

  // ================= Utilidades de interfaz =================
  let toastTimer = 0;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  // Ventana emergente propia (sin alert/confirm del navegador)
  function modal({ title, html = '', buttons = [{ label: 'Aceptar', cls: 'primary', value: true }], onOpen }) {
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'modal-wrap';
      wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">
        ${title ? `<h3>${esc(title)}</h3>` : ''}
        <div class="m-body">${html}</div>
        <div class="m-actions">${buttons.map((b, i) => `<button class="btn block ${b.cls || ''}" data-i="${i}">${esc(b.label)}</button>`).join('')}</div>
      </div>`;
      const close = (v) => { wrap.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => { if (e.key === 'Escape') close(null); };
      wrap.addEventListener('click', async (e) => {
        if (e.target === wrap) return close(null);
        const btn = e.target.closest('button[data-i]');
        if (!btn) return;
        const b = buttons[+btn.dataset.i];
        let v = b.value;
        if (typeof b.value === 'function') { v = await b.value(wrap); if (v === false) return; }
        close(v);
      });
      document.addEventListener('keydown', onKey);
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
      document.body.appendChild(wrap);
      if (onOpen) onOpen(wrap);
    });
  }

  const confirmBox = (title, html, okLabel = 'Sí', danger = false) =>
    modal({ title, html, buttons: [{ label: okLabel, cls: danger ? 'danger solid' : 'primary', value: true }, { label: 'Cancelar', value: false }] });

  async function askText(title, { label = '', value = '', placeholder = '', ok = 'Guardar', hint = '' } = {}) {
    return modal({
      title,
      html: `${hint ? `<p>${hint}</p>` : ''}<label class="field"><span>${esc(label)}</span><input type="text" value="${esc(value)}" placeholder="${esc(placeholder)}" autocomplete="off" enterkeyhint="done"></label>`,
      buttons: [
        { label: ok, cls: 'primary', value: (w) => { const v = Store.cleanName($('input', w).value); if (!v) { $('input', w).focus(); return false; } return v; } },
        { label: 'Cancelar', value: null }
      ],
      onOpen: (w) => {
        const i = $('input', w);
        i.focus(); i.select(); // sin espera: en iPhone el teclado solo abre si es inmediato
        i.addEventListener('keydown', (e) => { if (e.key === 'Enter') $('button[data-i="0"]', w).click(); });
      }
    });
  }

  // Entregar un archivo: compartir (WhatsApp, Archivos, imprimir…) o descargar
  async function deliver(blob, filename, title) {
    const file = new File([blob], filename, { type: blob.type });
    const canShare = !!(navigator.canShare && navigator.canShare({ files: [file] }));
    const buttons = [];
    if (canShare) buttons.push({ label: 'Compartir / Guardar', cls: 'primary', value: 'share' });
    buttons.push({ label: 'Descargar', cls: canShare ? '' : 'primary', value: 'download' });
    buttons.push({ label: 'Cerrar', cls: 'ghost', value: null });
    const how = await modal({ title, html: `<p><b>${esc(filename)}</b></p><p>${canShare ? 'Puedes mandarlo por WhatsApp o correo, guardarlo en Archivos o imprimirlo.' : 'Se guardará en tus descargas.'}</p>`, buttons });
    if (how === 'share') {
      try { await navigator.share({ files: [file], title: filename }); return true; } catch (e) { if (e.name === 'AbortError') return false; }
    }
    if (how === 'download' || how === 'share') {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      return true;
    }
    return false;
  }

  function stamp() { return Store.dateKey(); }

  function fmtLongDate(key) {
    const s = Store.keyToDate(key).toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // ================= Navegación =================
  let cleanupFn = null;
  function nav(hash) {
    const d = (history.state && history.state.d) || 0;
    history.pushState({ d: d + 1 }, '', hash);
    render();
  }
  function goBack(parent) {
    if (history.state && history.state.d > 0) history.back();
    else { history.replaceState({ d: 0 }, '', parent); render(); }
  }
  window.addEventListener('popstate', render);

  function render() {
    if (cleanupFn) { cleanupFn(); cleanupFn = null; }
    const [view, id] = location.hash.replace(/^#\/?/, '').split('/');
    window.scrollTo(0, 0);
    if (view === 'grupo' && Store.group(id)) return viewGroup(id);
    if (view === 'lista' && Store.group(id)) return viewScan(id);
    if (view === 'historial' && Store.group(id)) return viewHistory(id);
    if (view === 'ajustes') return viewSettings();
    return viewHome();
  }

  function topbar(title, { back, sub, right = '' } = {}) {
    return `<header class="top">
      ${back ? `<button class="icon-btn" data-back="${back}" aria-label="Atrás">${ICON.back}</button>` : ''}
      <h1>${esc(title)}${sub ? `<span class="sub">${esc(sub)}</span>` : ''}</h1>
      ${right}
    </header>`;
  }

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-back]');
    if (b) goBack(b.dataset.back);
    const l = e.target.closest('[data-nav]');
    if (l) nav(l.dataset.nav);
  });

  // ================= Estado sin internet =================
  let offlineState = 'checking';
  async function checkOffline() {
    if (!('serviceWorker' in navigator) || !window.caches) { offlineState = 'nosw'; return; }
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) { offlineState = 'pending'; return; }
      const cache = await caches.open('asistencia-qr-' + self.APP_VERSION);
      for (const a of self.APP_ASSETS) { if (!(await cache.match(a))) { offlineState = 'pending'; return; } }
      offlineState = 'ready';
    } catch (e) { offlineState = 'pending'; }
  }
  function offlineChip() {
    if (offlineState === 'ready') return '<span class="chip ok" id="offchip">✓ Lista sin internet</span>';
    if (offlineState === 'nosw') return '<span class="chip warn" id="offchip">Ábrela desde internet</span>';
    return '<span class="chip warn" id="offchip">⏳ Preparando…</span>';
  }
  function refreshChip() { const c = $('#offchip'); if (c) c.outerHTML = offlineChip(); }

  // ---- Actualizaciones automáticas ----
  // updateViaCache 'none': el celular siempre pregunta a internet si hay versión nueva.
  // Al volver a la app (iPhone la "despierta" sin recargar) se vuelve a revisar.
  // Cuando llega la versión nueva se recarga sola, salvo que estés a la mitad de algo.
  let swReg = null, hadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller), pendingReload = false;
  const safeReload = () => { if (document.querySelector('.modal-wrap') || location.hash.startsWith('#/lista')) { pendingReload = true; return; } location.reload(); };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) safeReload(); hadController = true; });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (pendingReload) return safeReload();
      if (swReg) swReg.update().catch(() => {});
    });
    setInterval(() => { if (pendingReload) safeReload(); }, 5000);
  }

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', async () => {
      try { swReg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }); } catch (e) { /* sin SW */ }
      for (let i = 0; i < 40; i++) {
        await checkOffline();
        refreshChip();
        if (offlineState === 'ready' || offlineState === 'nosw') break;
        await new Promise((r) => setTimeout(r, 1500));
      }
    });
  } else { offlineState = 'nosw'; }

  // Pedir al navegador que no borre los datos
  async function persist() {
    try { if (navigator.storage && navigator.storage.persist && !(await navigator.storage.persisted())) await navigator.storage.persist(); } catch (e) {}
  }

  // Instalación
  let installEvent = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; if (!location.hash || location.hash === '#/') render(); });
  const dismissed = (k) => localStorage.getItem('asistenciaQR.hide.' + k) === '1';
  const dismiss = (k) => localStorage.setItem('asistenciaQR.hide.' + k, '1');

  // ================= Inicio =================
  function viewHome() {
    const st = S();
    const today = stamp();
    const pend = Store.pending();
    let banners = '';

    if (!isStandalone() && isIOS && !dismissed('ios')) {
      banners += `<div class="banner info"><div class="emoji">📲</div><div class="txt"><b>Instálala en tu iPhone</b>Toca <b style="display:inline">Compartir ⬆️</b> y luego <b style="display:inline">“Agregar a inicio”</b>. Hazlo antes de capturar alumnos: lo que hagas en Safari no pasa a la app.</div><button class="x" data-hide="ios" aria-label="Cerrar">✕</button></div>`;
    } else if (!isStandalone() && installEvent) {
      banners += `<div class="banner info"><div class="emoji">📲</div><div class="txt"><b>Instala la app</b>Para abrirla como app y usarla sin internet.</div><button class="btn primary" id="install">Instalar</button></div>`;
    }
    if (pend.length) {
      banners += `<div class="banner warn"><div class="emoji">🖨️</div><div class="txt"><b>${plural(pend.length, 'QR sin imprimir', 'QR sin imprimir')}</b>Genera el PDF para las estampas.</div><button class="btn primary" id="print-pending">PDF</button></div>`;
    }
    if (Store.needsBackup()) {
      const last = st.meta.lastExport ? new Date(st.meta.lastExport).toLocaleDateString('es-MX') : 'nunca';
      banners += `<div class="banner"><div class="emoji">💾</div><div class="txt"><b>Haz tu respaldo</b>Último: ${last}</div><button class="btn" id="backup-now">Excel</button></div>`;
    }

    const groups = st.groups.map((g) => {
      const n = g.students.length;
      const p = Store.presentIds(g.id, today).length;
      const took = (st.att[g.id] || {})[today];
      const pct = n ? Math.round((p / n) * 100) : 0;
      return `<div class="card group-card">
        <button class="head" data-nav="#/grupo/${g.id}">
          <div><div class="gname">${esc(g.name)}</div>
          <div class="meta">${plural(n, 'alumno', 'alumnos')}${took ? ` · hoy ${p}/${n}` : ''}</div></div>
          <span class="chev">›</span>
        </button>
        ${took ? `<div class="progress" style="margin:-4px 0 12px"><i style="width:${pct}%"></i></div>` : ''}
        <button class="btn primary block big" data-nav="#/lista/${g.id}" ${n ? '' : 'disabled'}>📷 Pasar lista</button>
      </div>`;
    }).join('');

    app.innerHTML = `
      ${topbar('Asistencia', { right: `${offlineChip()}<button class="icon-btn" data-nav="#/ajustes" aria-label="Ajustes">${ICON.gear}</button>` })}
      <div class="wrap">
        ${banners}
        ${st.groups.length ? `<div class="section-title"><h2>Mis grupos</h2></div>${groups}` : `
          <div class="empty">
            <div class="art">📋</div>
            <h3>Pasa lista con QR</h3>
            <div>Así se usa:</div>
            <div class="steps">
              <div><span>1</span> Crea tu grupo y escribe a tus alumnos</div>
              <div><span>2</span> Imprime el PDF y pega las estampas</div>
              <div><span>3</span> Escanea en la puerta, ¡y listo!</div>
            </div>
          </div>`}
        <div class="stack" style="margin-top:16px">
          <button class="btn block big ${st.groups.length ? '' : 'primary'}" id="new-group">＋ Nuevo grupo</button>
          ${st.groups.length ? '<button class="btn block" id="export">📊 Exportar Excel</button>' : ''}
        </div>
      </div>`;

    app.querySelectorAll('[data-hide]').forEach((b) => b.onclick = () => { dismiss(b.dataset.hide); render(); });
    const inst = $('#install');
    if (inst) inst.onclick = async () => { installEvent.prompt(); await installEvent.userChoice.catch(() => {}); installEvent = null; render(); };
    const pp = $('#print-pending');
    if (pp) pp.onclick = () => printItems(Store.pending(), 'nuevos');
    const bk = $('#backup-now');
    if (bk) bk.onclick = exportExcel;
    const ex = $('#export');
    if (ex) ex.onclick = exportExcel;
    $('#new-group').onclick = async () => {
      const name = await askText('Nuevo grupo', { label: 'Nombre del grupo', placeholder: 'Ej. 3°B  o  Matemáticas 2°A', ok: 'Crear grupo' });
      if (!name) return;
      const g = Store.addGroup(name);
      persist();
      nav('#/grupo/' + g.id);
      setTimeout(() => addStudentsDialog(g.id), 150);
    };
  }

  // ================= Grupo =================
  function viewGroup(gid) {
    const g = Store.group(gid);
    const pend = Store.pending(gid);
    const rows = g.students.map((s, i) => `<li>
        <button class="row" data-sid="${s.id}">
          <span class="num">${i + 1}</span>
          <span class="name">${esc(s.name)}</span>
          ${s.printed ? '' : '<span class="badge">sin imprimir</span>'}
        </button>
      </li>`).join('');

    app.innerHTML = `
      ${topbar(g.name, { back: '#/', sub: plural(g.students.length, 'alumno', 'alumnos'), right: `<button class="icon-btn" id="menu" aria-label="Opciones">${ICON.more}</button>` })}
      <div class="wrap">
        <button class="btn primary block big" data-nav="#/lista/${g.id}" ${g.students.length ? '' : 'disabled'}>📷 Pasar lista</button>
        <div class="btn-row" style="margin-top:10px">
          <button class="btn" data-nav="#/historial/${g.id}">📅 Historial</button>
          <button class="btn" id="print" ${g.students.length ? '' : 'disabled'}>🖨️ Imprimir QR${pend.length ? ` (${pend.length})` : ''}</button>
        </div>
        <div class="section-title"><h2>Alumnos</h2><button class="btn ghost" id="add">＋ Agregar</button></div>
        ${g.students.length ? `<div class="card"><ul class="list">${rows}</ul></div>` : `
          <div class="empty"><div class="art">🧑‍🎓</div><h3>Sin alumnos todavía</h3><div>Escríbelos o pega la lista.</div>
          <button class="btn primary big" id="add2" style="margin-top:14px">＋ Agregar alumnos</button></div>`}
      </div>`;

    $('#add').onclick = () => addStudentsDialog(gid);
    const a2 = $('#add2'); if (a2) a2.onclick = () => addStudentsDialog(gid);
    app.querySelectorAll('[data-sid]').forEach((b) => b.onclick = () => studentDialog(gid, b.dataset.sid));

    $('#print').onclick = async () => {
      const p = Store.pending(gid);
      const buttons = [];
      if (p.length) buttons.push({ label: `Solo los nuevos (${p.length})`, cls: 'primary', value: 'new' });
      buttons.push({ label: `Todo el grupo (${g.students.length})`, cls: p.length ? '' : 'primary', value: 'all' });
      buttons.push({ label: 'Cancelar', cls: 'ghost', value: null });
      const what = await modal({ title: 'Imprimir QR', html: `<p>Hoja tamaño carta, QR de ${(S().settings.qrSize / 10).toFixed(1)} cm (cámbialo en Ajustes).</p>`, buttons });
      if (what === 'new') printItems(p, g.name);
      if (what === 'all') printItems(g.students.map((s) => ({ group: g, student: s })), g.name);
    };

    $('#menu').onclick = async () => {
      const act = await modal({
        title: g.name,
        buttons: [
          { label: '✏️ Cambiar nombre', value: 'rename' },
          { label: '🔤 Ordenar alumnos A-Z', value: 'sort' },
          { label: '🗑️ Eliminar grupo', cls: 'danger', value: 'delete' },
          { label: 'Cancelar', cls: 'ghost', value: null }
        ]
      });
      if (act === 'rename') {
        const name = await askText('Cambiar nombre', { label: 'Nombre del grupo', value: g.name });
        if (name) { Store.renameGroup(gid, name); render(); }
      }
      if (act === 'sort') { Store.sortStudents(gid); render(); toast('Ordenados de la A a la Z'); }
      if (act === 'delete') {
        const ok = await confirmBox('¿Eliminar grupo?', `<p>Se borrará <b>${esc(g.name)}</b> con sus ${plural(g.students.length, 'alumno', 'alumnos')} y todas sus asistencias.</p><p>Te recomiendo exportar el Excel antes.</p>`, 'Eliminar', true);
        if (ok) { Store.deleteGroup(gid); toast('Grupo eliminado'); goBack('#/'); }
      }
    };
  }

  // Quita números, viñetas y columnas numéricas de una lista pegada
  function parseNames(text) {
    return text.split(/\r?\n/).map((line) => {
      let cells = line.split('\t').map((c) => c.trim()).filter((c) => c && !/^\d+[.)-]?$/.test(c));
      let name = cells.join(' ');
      name = name.replace(/^\s*(\d+\s*[.)\-–]\s*|\d+\s+|[-•*·]\s*)/, '');
      return Store.cleanName(name);
    }).filter((n) => n && /\p{L}/u.test(n));
  }

  async function addStudentsDialog(gid) {
    const names = await modal({
      title: 'Agregar alumnos',
      html: `<p>Un alumno por renglón. Puedes pegar la lista desde Excel, Word o WhatsApp.</p>
        <label class="field"><textarea placeholder="López Pérez Ana&#10;Martínez Ruiz Beto&#10;…" autocapitalize="words" autocomplete="off"></textarea></label>
        <div class="small" id="cnt">0 alumnos</div>`,
      buttons: [
        { label: 'Agregar', cls: 'primary', value: (w) => { const n = parseNames($('textarea', w).value); if (!n.length) { $('textarea', w).focus(); return false; } return n; } },
        { label: 'Cancelar', value: null }
      ],
      onOpen: (w) => {
        const t = $('textarea', w);
        t.focus();
        t.addEventListener('input', () => {
          const n = parseNames(t.value).length;
          $('#cnt', w).textContent = plural(n, 'alumno', 'alumnos');
          $('button[data-i="0"]', w).textContent = n ? `Agregar ${plural(n, 'alumno', 'alumnos')}` : 'Agregar';
        });
      }
    });
    if (!names) return;
    const added = Store.addStudents(gid, names);
    persist();
    render();
    toast(`✓ ${plural(added.length, 'alumno agregado', 'alumnos agregados')}`);
  }

  async function studentDialog(gid, sid) {
    const g = Store.group(gid);
    const s = Store.student(gid, sid);
    if (!s) return;
    const act = await modal({
      title: s.name,
      html: `${QR.svg(QR.payload(s.code), 'qr-big')}<div class="code">${s.code}</div>
        <p class="small" style="text-align:center">También puedes escanear este QR desde la pantalla.</p>`,
      buttons: [
        { label: '✏️ Corregir nombre', value: 'rename' },
        { label: '🖨️ Imprimir su QR', value: 'print' },
        { label: '🗑️ Eliminar alumno', cls: 'danger', value: 'delete' },
        { label: 'Cerrar', cls: 'ghost', value: null }
      ]
    });
    if (act === 'rename') {
      const name = await askText('Corregir nombre', { label: 'Nombre del alumno', value: s.name, hint: 'Su estampa QR sigue sirviendo, no hay que reimprimirla.' });
      if (name) { Store.renameStudent(gid, sid, name); render(); }
    }
    if (act === 'print') printItems([{ group: g, student: s }], s.name);
    if (act === 'delete') {
      const ok = await confirmBox('¿Eliminar alumno?', `<p>Se borrará <b>${esc(s.name)}</b> y sus asistencias.</p>`, 'Eliminar', true);
      if (ok) { Store.deleteStudent(gid, sid); render(); toast('Alumno eliminado'); }
    }
  }

  async function printItems(items, label) {
    if (!items.length) return;
    toast('Generando PDF…');
    await new Promise((r) => setTimeout(r, 30));
    let blob;
    try {
      blob = PDF.labels(items.map((it) => ({ name: it.student.name, group: it.group.name, code: it.student.code })), S().settings.qrSize);
    } catch (e) {
      console.error(e);
      return modal({ title: 'No se pudo crear el PDF', html: `<p>${esc(e.message)}</p>` });
    }
    Store.markPrinted(items);
    render();
    const safe = String(label).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'QR';
    await deliver(blob, `QR_${safe}_${stamp()}.pdf`, `✅ PDF listo (${plural(items.length, 'estampa', 'estampas')})`);
  }

  // ================= Pasar lista =================
  let audioCtx = null;
  function beep(type) {
    if (!S().settings.sound) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const notes = type === 'ok' ? [[1046, 0, 0.12]] : type === 'warn' ? [[660, 0, 0.1], [660, 0.16, 0.1]] : [[220, 0, 0.32]];
      notes.forEach(([f, start, dur]) => {
        const o = audioCtx.createOscillator(), gn = audioCtx.createGain();
        o.type = type === 'err' ? 'square' : 'sine';
        o.frequency.value = f;
        const t0 = audioCtx.currentTime + start;
        gn.gain.setValueAtTime(0.0001, t0);
        gn.gain.exponentialRampToValueAtTime(0.25, t0 + 0.015);
        gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(gn).connect(audioCtx.destination);
        o.start(t0); o.stop(t0 + dur + 0.02);
      });
    } catch (e) {}
  }
  function vibrate(type) {
    if (!navigator.vibrate) return;
    navigator.vibrate(type === 'ok' ? 60 : type === 'warn' ? [50, 60, 50] : [200]);
  }

  function viewScan(gid) {
    const g = Store.group(gid);
    const today = stamp();
    let filter = 'falta';
    let lastText = '', lastTime = 0, msgTimer = 0;

    app.innerHTML = `
      ${topbar(g.name, { back: '#/grupo/' + gid, sub: fmtLongDate(today) })}
      <div class="scan-top"><div class="counter"><b id="cnt">0</b> / ${g.students.length} presentes</div><span class="chip" id="mode"></span></div>
      <div class="cam" id="cam">
        <video playsinline muted></video>
        <div class="frame"></div>
        <div class="hint" id="hint">Abriendo cámara… si te pregunta, toca <b>Permitir</b></div>
        <div class="msg" id="msg"></div>
      </div>
      <div class="tabs" id="tabs"></div>
      <div class="wrap" style="padding-top:0"><div class="card"><ul class="list" id="list"></ul></div>
      <button class="btn block big" style="margin-top:16px" data-back="#/grupo/${gid}">Terminar</button></div>`;

    const cam = $('#cam'), video = $('video', cam), msg = $('#msg');

    function show(type, title, text) {
      cam.classList.remove('flash-ok', 'flash-warn', 'flash-err');
      void cam.offsetWidth;
      cam.classList.add('flash-' + type);
      msg.className = 'msg show ' + type;
      msg.innerHTML = `<b>${esc(title)}</b><span>${esc(text)}</span>`;
      $('#hint').style.visibility = 'hidden';
      beep(type); vibrate(type);
      clearTimeout(msgTimer);
      msgTimer = setTimeout(() => {
        cam.classList.remove('flash-ok', 'flash-warn', 'flash-err');
        msg.className = 'msg';
        $('#hint').style.visibility = '';
      }, 1700);
    }

    function drawList() {
      const present = new Set(Store.presentIds(gid, today));
      const n = present.size, total = g.students.length;
      $('#cnt').textContent = n;
      const tabs = [['falta', `Faltan (${total - n})`], ['presente', `Presentes (${n})`], ['todos', `Todos (${total})`]];
      $('#tabs').innerHTML = tabs.map(([k, l]) => `<button class="${filter === k ? 'on' : ''}" data-f="${k}">${l}</button>`).join('');
      const list = g.students
        .map((s, i) => ({ s, i, on: present.has(s.id) }))
        .filter((x) => filter === 'todos' || (filter === 'presente' ? x.on : !x.on));
      $('#list').innerHTML = list.length ? list.map(({ s, i, on }) => `<li>
          <span class="num">${i + 1}</span><span class="name">${esc(s.name)}</span>
          <button class="check ${on ? 'on' : ''}" data-mark="${s.id}" aria-label="${on ? 'Quitar asistencia' : 'Marcar presente'}">✓</button>
        </li>`).join('') : `<li><span class="name small" style="text-align:center;padding:10px">${filter === 'falta' ? '🎉 ¡Ya llegaron todos!' : 'Nadie todavía'}</span></li>`;
    }

    $('#tabs').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) { filter = b.dataset.f; drawList(); } };
    $('#list').onclick = (e) => {
      const b = e.target.closest('[data-mark]');
      if (!b) return;
      const sid = b.dataset.mark;
      const on = !Store.isPresent(gid, today, sid);
      Store.setPresent(gid, today, sid, on);
      persist();
      if (on) { beep('ok'); vibrate('ok'); }
      drawList();
    };

    function onScan(text) {
      const now = Date.now();
      if (text === lastText && now - lastTime < 2500) { lastTime = now; return; }
      lastText = text; lastTime = now;
      const code = QR.parse(text);
      if (!code) return show('err', 'QR no reconocido', 'No es una estampa de esta app');
      const hit = Store.findByCode(code);
      if (!hit) return show('err', 'QR no registrado', 'Este alumno no está en tus grupos');
      if (hit.group.id !== gid) return show('err', hit.student.name, `Es del grupo ${hit.group.name}`);
      if (Store.isPresent(gid, today, hit.student.id)) return show('warn', hit.student.name, 'Ya estaba registrado');
      Store.setPresent(gid, today, hit.student.id, true);
      persist();
      show('ok', hit.student.name, '✓ Presente');
      drawList();
    }
    window.__testScan = onScan; // para pruebas

    async function startCam() {
      const old = $('.cam-off', cam); if (old) old.remove();
      try {
        await Scanner.start(video, onScan);
        if (!cam.isConnected) return;
        $('#hint').textContent = 'Apunta al QR de la credencial';
        $('#mode').textContent = Scanner.usesNative ? 'Lector rápido' : 'Lector';
        if (Scanner.torchSupported() && !$('.torch', cam)) {
          const t = document.createElement('button');
          t.className = 'icon-btn torch'; t.textContent = '🔦'; t.setAttribute('aria-label', 'Linterna');
          t.onclick = () => Scanner.toggleTorch();
          cam.appendChild(t);
        }
      } catch (e) {
        if (!cam.isConnected) return;
        const denied = e && (e.name === 'NotAllowedError' || e.name === 'SecurityError');
        const div = document.createElement('div');
        div.className = 'cam-off';
        div.innerHTML = `<div><div style="font-size:40px">📷</div>
          <b>${denied ? 'Falta el permiso de la cámara' : 'No se pudo abrir la cámara'}</b>
          <div class="small" style="color:#cbd5e1;margin-top:6px">${denied ? 'Permite la cámara en los ajustes del navegador.' : esc(e && e.message || '')}<br>Mientras, puedes marcar a mano en la lista de abajo.</div>
          <button class="btn primary" id="retry">Intentar de nuevo</button></div>`;
        cam.appendChild(div);
        $('#retry', div).onclick = startCam;
        $('#mode').textContent = 'A mano';
      }
    }

    // iPhone congela la cámara al salir de la app: se reinicia al volver
    const onVis = () => { if (document.visibilityState === 'visible') startCam(); else Scanner.stop(); };
    document.addEventListener('visibilitychange', onVis);
    cleanupFn = () => { Scanner.stop(); document.removeEventListener('visibilitychange', onVis); clearTimeout(msgTimer); delete window.__testScan; };

    drawList();
    startCam();
  }

  // ================= Historial =================
  function viewHistory(gid) {
    const g = Store.group(gid);
    const days = Store.days(gid);
    const att = S().att[gid] || {};
    const dayLabel = (k) => { const [y, m, d] = k.split('-'); const wd = Store.keyToDate(k).toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', ''); return `${d}/${m}<small>${wd} ${y.slice(2)}</small>`; };

    const table = days.length ? `<div class="table-wrap" id="tw"><table class="hist">
        <thead><tr><th class="namecol">Alumno</th>${days.map((d) => `<th><button class="day" data-day="${d}">${dayLabel(d)}</button></th>`).join('')}<th class="totcol">Asistencias<small>de ${plural(days.length, 'día', 'días')}</small></th></tr></thead>
        <tbody>${g.students.map((s) => {
          const total = days.filter((d) => (att[d] || []).includes(s.id)).length;
          return `<tr><td class="namecol">${esc(s.name)}</td>${days.map((d) => {
            const on = (att[d] || []).includes(s.id);
            return `<td class="${on ? '' : 'off'}"><button data-cell="${d}|${s.id}" aria-label="${on ? 'Asistió' : 'Faltó'}">*</button></td>`;
          }).join('')}<td class="totcol">${total}</td></tr>`;
        }).join('')}</tbody></table></div>
        <p class="small" style="margin:10px 16px">Toca una casilla para corregirla. * = asistió, vacío = faltó.</p>`
      : `<div class="empty"><div class="art">📅</div><h3>Todavía no hay días</h3><div>Cuando pases lista, aquí verás cada día.</div></div>`;

    app.innerHTML = `
      ${topbar('Historial', { back: '#/grupo/' + gid, sub: g.name })}
      <div style="padding-top:14px">${table}</div>
      <div class="wrap"><div class="btn-row">
        <button class="btn" id="add-day">＋ Agregar día</button>
        <button class="btn" id="export">📊 Exportar Excel</button>
      </div></div>`;

    const tw = $('#tw'); if (tw) tw.scrollLeft = tw.scrollWidth;
    $('#export').onclick = exportExcel;
    if (tw) tw.addEventListener('click', async (e) => {
      const c = e.target.closest('[data-cell]');
      if (c) {
        const [d, sid] = c.dataset.cell.split('|');
        const on = !Store.isPresent(gid, d, sid);
        Store.setPresent(gid, d, sid, on);
        c.parentElement.classList.toggle('off', !on);
        c.setAttribute('aria-label', on ? 'Asistió' : 'Faltó');
        const total = Store.days(gid).filter((k) => Store.isPresent(gid, k, sid)).length;
        c.closest('tr').querySelector('td.totcol').textContent = total;
        return;
      }
      const h = e.target.closest('[data-day]');
      if (h) {
        const d = h.dataset.day;
        const n = Store.presentIds(gid, d).length;
        const act = await modal({ title: fmtLongDate(d), html: `<p>${n} de ${g.students.length} asistieron.</p>`, buttons: [
          { label: 'Marcar a todos presentes', value: 'all' },
          { label: '🗑️ Borrar este día', cls: 'danger', value: 'del' },
          { label: 'Cerrar', cls: 'ghost', value: null }] });
        if (act === 'all') { g.students.forEach((s) => Store.setPresent(gid, d, s.id, true)); render(); }
        if (act === 'del') {
          const ok = await confirmBox('¿Borrar día?', `<p>Se borrará la asistencia del <b>${fmtLongDate(d)}</b>.</p>`, 'Borrar', true);
          if (ok) { Store.deleteDay(gid, d); render(); }
        }
      }
    });

    $('#add-day').onclick = async () => {
      const d = await modal({
        title: 'Agregar día',
        html: '<p>Para un día que no pasaste lista con la app. Se agrega con todos en falta; luego tocas a los que sí vinieron.</p><label class="field"><span>Fecha</span><input type="date"></label>',
        buttons: [{ label: 'Agregar', cls: 'primary', value: (w) => $('input', w).value || false }, { label: 'Cancelar', value: null }],
        onOpen: (w) => { $('input', w).value = stamp(); $('input', w).max = stamp(); }
      });
      if (d) { Store.addDay(gid, d); render(); }
    };
  }

  // ================= Excel =================
  async function exportExcel() {
    if (!S().groups.length) return toast('Primero crea un grupo');
    let blob;
    try { blob = Excel.build(S()); } catch (e) {
      console.error(e);
      return modal({ title: 'No se pudo crear el Excel', html: `<p>${esc(e.message)}</p>` });
    }
    const done = await deliver(blob, `Asistencia_${stamp()}.xlsx`, '✅ Excel listo');
    if (done) { Store.markExported(); render(); }
  }

  function restoreExcel() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    input.onchange = async () => {
      const f = input.files && input.files[0];
      if (!f) return;
      let st;
      try { st = Excel.parse(await f.arrayBuffer()); } catch (e) {
        return modal({ title: 'No se pudo restaurar', html: `<p>${esc(e.message)}</p>` });
      }
      const nS = st.groups.reduce((a, g) => a + g.students.length, 0);
      const nD = Object.values(st.att).reduce((a, d) => a + Object.keys(d).length, 0);
      const ok = await confirmBox('¿Restaurar este respaldo?', `<p>El archivo trae <b>${plural(st.groups.length, 'grupo', 'grupos')}</b>, <b>${plural(nS, 'alumno', 'alumnos')}</b> y <b>${plural(nD, 'día', 'días')}</b> de asistencia.</p><p><b>Reemplaza todo</b> lo que hay ahora en este celular. Los QR impresos siguen sirviendo.</p>`, 'Restaurar');
      if (!ok) return;
      Store.replaceAll(st);
      persist();
      toast('✓ Respaldo restaurado');
      history.replaceState({ d: 0 }, '', '#/');
      render();
    };
    input.click();
  }

  // ================= Ajustes =================
  function viewSettings() {
    const st = S();
    const size = st.settings.qrSize;
    const L = PDF.layout(size);
    const last = st.meta.lastExport ? new Date(st.meta.lastExport).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : 'nunca';
    const install = isIOS
      ? '<ol class="how"><li>Ábrela en <b>Safari</b>.</li><li>Toca <b>Compartir ⬆️</b>.</li><li>Elige <b>“Agregar a inicio”</b>.</li><li>Ábrela siempre desde ese ícono.</li></ol>'
      : '<ol class="how"><li>Ábrela en <b>Chrome</b>.</li><li>Toca el menú <b>⋮</b>.</li><li>Elige <b>“Instalar app”</b> o <b>“Agregar a pantalla principal”</b>.</li></ol>';

    app.innerHTML = `
      ${topbar('Ajustes', { back: '#/' })}
      <div class="wrap">
        <div class="section-title"><h2>Estampas QR</h2></div>
        <div class="card"><div class="setting">
          <h3>Tamaño del QR</h3>
          <p>Por defecto 2.5 × 2.5 cm. Caben <b id="fit">${L.perPage}</b> por hoja carta.</p>
          <div class="stepper">
            <button class="icon-btn" id="minus" aria-label="Más chico">−</button>
            <output id="size">${(size / 10).toFixed(1)} cm</output>
            <button class="icon-btn" id="plus" aria-label="Más grande">＋</button>
            <button class="btn ghost" id="reset" style="margin-left:auto">Restablecer</button>
          </div>
        </div>
        <div class="setting switch"><div><h3>Sonido al escanear</h3><p style="margin:0">Pitido al registrar a cada alumno.</p></div><input type="checkbox" id="sound" ${st.settings.sound ? 'checked' : ''} aria-label="Sonido"></div></div>

        <div class="section-title"><h2>Respaldo</h2></div>
        <div class="card"><div class="setting">
          <h3>Excel de asistencia</h3>
          <p>Último respaldo: <b>${last}</b>. Guárdalo en tu correo o WhatsApp: si pierdes el celular, con este archivo recuperas todo.</p>
          <div class="btn-row"><button class="btn primary" id="export">📊 Exportar</button><button class="btn" id="restore">📥 Restaurar</button></div>
        </div></div>

        <div class="section-title"><h2>Instalar</h2></div>
        <div class="card"><div class="setting">
          <p style="color:var(--ink)">${isStandalone() ? '✅ Ya estás usando la app instalada.' : 'Instálala para usarla sin internet:'}</p>
          ${isStandalone() ? '' : install}
          <p class="small" style="margin-top:10px">Estado: ${offlineChip()}</p>
        </div></div>

        <div class="section-title"><h2>Peligro</h2></div>
        <div class="card"><div class="setting">
          <h3>Borrar todos los datos</h3>
          <p>Borra grupos, alumnos y asistencias de este celular.</p>
          <button class="btn danger block" id="wipe">Borrar todo</button>
        </div></div>
        <p class="small" style="text-align:center;margin-top:18px">Asistencia QR · versión ${esc(self.APP_VERSION)}<br>Tus datos se quedan en este celular; no se suben a internet.</p>
      </div>`;

    const setSize = (mm) => {
      mm = Math.round(Math.max(15, Math.min(60, mm)));
      Store.setSetting('qrSize', mm);
      $('#size').textContent = (mm / 10).toFixed(1) + ' cm';
      $('#fit').textContent = PDF.layout(mm).perPage;
    };
    $('#minus').onclick = () => setSize(S().settings.qrSize - 1);
    $('#plus').onclick = () => setSize(S().settings.qrSize + 1);
    $('#reset').onclick = () => setSize(25);
    $('#sound').onchange = (e) => { Store.setSetting('sound', e.target.checked); if (e.target.checked) beep('ok'); };
    $('#export').onclick = exportExcel;
    $('#restore').onclick = restoreExcel;
    $('#wipe').onclick = async () => {
      const ok = await modal({
        title: '¿Borrar todo?',
        html: '<p>Esto no se puede deshacer. Exporta el Excel antes si quieres conservar algo.</p><label class="field"><span>Escribe BORRAR para confirmar</span><input type="text" autocomplete="off" autocapitalize="characters"></label>',
        buttons: [
          { label: 'Borrar todo', cls: 'danger solid', value: (w) => ($('input', w).value.trim().toUpperCase() === 'BORRAR' ? true : ($('input', w).focus(), false)) },
          { label: 'Cancelar', value: false }
        ]
      });
      if (ok) { Store.wipe(); toast('Datos borrados'); history.replaceState({ d: 0 }, '', '#/'); render(); }
    };
  }

  Store.onEvent((type) => {
    if (type === 'error') modal({ title: 'No se pudo guardar', html: '<p>El celular no tiene espacio para guardar. Libera espacio y exporta tu Excel.</p>' });
  });

  // Inicio
  if (!history.state) history.replaceState({ d: 0 }, '', location.hash || '#/');
  render();
})();
