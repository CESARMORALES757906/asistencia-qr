// Excel de asistencia: una hoja por grupo, filas = alumnos, columnas = fechas (dd/mm/aaaa), * = asistió.
// Además guarda una hoja oculta "_respaldo" con los códigos de los QR, para poder restaurar todo en otro celular.
const Excel = (() => {
  const BACKUP = '_respaldo';
  const MARK = 'ASISTENCIA_QR';
  const HEAD = ['tipo', 'hoja', 'grupo_id', 'grupo', 'fila', 'codigo', 'nombre', 'impreso', 'alumno_id'];

  function sheetName(name, used) {
    let base = String(name || 'Grupo').replace(/[\[\]:*?\/\\]/g, '-').replace(/^'+|'+$/g, '').trim() || 'Grupo';
    if (base.toLowerCase() === BACKUP) base = 'Grupo';
    base = base.slice(0, 31);
    let n = base, i = 2;
    while (used.has(n.toLowerCase())) {
      const suf = ` (${i++})`;
      n = base.slice(0, 31 - suf.length) + suf;
    }
    used.add(n.toLowerCase());
    return n;
  }

  function build(state) {
    const wb = XLSX.utils.book_new();
    const used = new Set([BACKUP]);
    const backup = [[MARK, 1, self.APP_VERSION, new Date().toISOString()], HEAD];
    const names = [];

    state.groups.forEach((g) => {
      const hoja = sheetName(g.name, used);
      const days = Object.keys(state.att[g.id] || {}).sort();
      const totalHead = `Asistencias (de ${days.length} ${days.length === 1 ? 'día' : 'días'})`;
      const aoa = [['Alumno', ...days.map(Store.keyToDMY), totalHead]];
      g.students.forEach((s, i) => {
        const marks = days.map((d) => ((state.att[g.id][d] || []).includes(s.id) ? '*' : null)); // null = celda vacía
        aoa.push([s.name, ...marks, marks.filter(Boolean).length]);
        backup.push(['alumno', hoja, g.id, g.name, i + 2, s.code, s.name, s.printed ? 1 : 0, s.id]);
      });
      backup.push(['grupo', hoja, g.id, g.name, '', '', '', '', '']);
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      // Total con fórmula: si corrigen un * en Excel, el total se actualiza solo
      if (days.length) {
        const tc = days.length + 1;
        g.students.forEach((s, i) => {
          const r = i + 1;
          const range = `${XLSX.utils.encode_cell({ r, c: 1 })}:${XLSX.utils.encode_cell({ r, c: days.length })}`;
          ws[XLSX.utils.encode_cell({ r, c: tc })].f = `COUNTA(${range})`;
        });
      }
      const wName = Math.max(10, ...g.students.map((s) => s.name.length)) + 2;
      ws['!cols'] = [{ wch: wName }, ...days.map(() => ({ wch: 11 })), { wch: totalHead.length + 2 }];
      XLSX.utils.book_append_sheet(wb, ws, hoja);
      names.push(hoja);
    });

    if (!names.length) {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Alumno']]), 'Asistencia');
      names.push('Asistencia');
    }

    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(backup), BACKUP);
    names.push(BACKUP);
    wb.Workbook = { Sheets: names.map((n) => ({ name: n, Hidden: n === BACKUP ? 1 : 0 })) };

    const out = XLSX.write(wb, { bookType: 'xlsx', type: 'array', compression: true });
    return new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  // ---------- Restaurar ----------
  const pad = (n) => String(n).padStart(2, '0');

  function cellToDay(v) {
    if (typeof v === 'number' && v > 20000 && v < 80000) { // fecha guardada como número por Excel
      const d = XLSX.SSF.parse_date_code(v);
      return d ? `${d.y}-${pad(d.m)}-${pad(d.d)}` : null;
    }
    const s = String(v || '').trim();
    let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
    if (m) {
      let y = +m[3]; if (y < 100) y += 2000;
      const mo = +m[2], d = +m[1];
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return `${y}-${pad(mo)}-${pad(d)}`;
    }
    m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
    return null;
  }

  const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
  const isMark = (v) => { const s = norm(v); return s !== '' && !['0', 'no', '-', 'f', 'falta', 'x0'].includes(s); };

  function parse(arrayBuffer) {
    let wb;
    try { wb = XLSX.read(arrayBuffer, { type: 'array' }); } catch (e) { throw new Error('No se pudo abrir el archivo. ¿Seguro que es un Excel (.xlsx)?'); }
    const bws = wb.Sheets[BACKUP];
    if (!bws) throw new Error('Este Excel no tiene el respaldo de la app. Solo se pueden restaurar archivos exportados desde Asistencia QR.');
    const rows = XLSX.utils.sheet_to_json(bws, { header: 1, defval: '' });
    if (!rows.length || rows[0][0] !== MARK) throw new Error('El respaldo de este Excel está dañado.');

    const groups = [], byId = {}, taken = new Set();
    rows.slice(2).forEach((r) => {
      const [tipo, hoja, gid, gname, fila, code, name, printed, sid] = r;
      if (!gid) return;
      if (!byId[gid]) {
        byId[gid] = { g: { id: String(gid), name: String(gname || 'Grupo'), students: [] }, hoja: String(hoja), backup: [] };
        groups.push(byId[gid]);
      }
      if (tipo === 'alumno' && code) {
        taken.add(String(code));
        byId[gid].backup.push({ fila: +fila, s: { id: String(sid || Store.uid()), code: String(code), name: String(name), printed: +printed === 1 } });
      }
    });

    const state = { v: 1, groups: [], att: {}, settings: Object.assign({}, Store.state.settings), meta: {} };

    groups.forEach(({ g, hoja, backup }) => {
      let ws = wb.Sheets[hoja];
      if (!ws) { // si renombraron la hoja, se busca por nombre del grupo
        const alt = wb.SheetNames.find((n) => norm(n) === norm(g.name));
        ws = alt ? wb.Sheets[alt] : null;
      }
      state.att[g.id] = {};
      if (!ws) { // sin hoja: se recuperan los alumnos sin asistencias
        g.students = backup.map((b) => b.s);
        state.groups.push(g);
        return;
      }
      const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '', raw: true });
      const header = data[0] || [];
      const dayCols = [];
      for (let c = 1; c < header.length; c++) {
        const day = cellToDay(header[c]);
        if (day) { dayCols.push({ c, day }); state.att[g.id][day] = state.att[g.id][day] || []; }
      }
      const unused = backup.slice();
      for (let r = 1; r < data.length; r++) {
        const name = String(data[r][0] || '').replace(/\s+/g, ' ').trim();
        if (!name) continue;
        // 1) misma fila y mismo nombre, 2) mismo nombre, 3) alumno nuevo agregado en Excel
        let i = unused.findIndex((b) => b.fila === r + 1 && norm(b.s.name) === norm(name));
        if (i < 0) i = unused.findIndex((b) => norm(b.s.name) === norm(name));
        if (i < 0) i = unused.findIndex((b) => b.fila === r + 1);
        let s;
        if (i >= 0) { s = unused.splice(i, 1)[0].s; s.name = name; }
        else s = { id: Store.uid(), code: Store.newCode(taken), name, printed: false };
        g.students.push(s);
        dayCols.forEach(({ c, day }) => { if (isMark(data[r][c])) state.att[g.id][day].push(s.id); });
      }
      unused.forEach((b) => g.students.push(b.s)); // no se pierde ningún alumno
      state.groups.push(g);
    });

    return state;
  }

  return { build, parse, BACKUP };
})();
