// Datos de la app: grupos, alumnos, asistencias y ajustes. Todo vive en el celular (localStorage).
const Store = (() => {
  const KEY = 'asistenciaQR.v1';
  const CODE_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; // sin 0/O ni 1/I para que no se confundan

  function blank() {
    return {
      v: 1,
      groups: [],              // [{ id, name, students: [{ id, code, name, printed }] }]
      att: {},                 // { groupId: { 'AAAA-MM-DD': [studentId, ...] } }
      settings: { qrSize: 25, sound: true }, // qrSize en mm
      meta: { lastExport: 0, lastChange: 0 }
    };
  }

  function normalize(s) {
    const b = blank();
    if (!s || s.v !== 1) return b;
    return {
      v: 1,
      groups: Array.isArray(s.groups) ? s.groups : [],
      att: s.att && typeof s.att === 'object' ? s.att : {},
      settings: Object.assign(b.settings, s.settings),
      meta: Object.assign(b.meta, s.meta)
    };
  }

  function load() {
    try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return blank(); }
  }

  let state = load();
  const listeners = [];

  function save(touch = true) {
    if (touch) state.meta.lastChange = Date.now();
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      listeners.forEach((fn) => fn('error', e));
      throw e;
    }
  }

  function rand(chars, n) {
    const a = new Uint32Array(n);
    crypto.getRandomValues(a);
    let out = '';
    for (let i = 0; i < n; i++) out += chars[a[i] % chars.length];
    return out;
  }

  const uid = () => rand('abcdefghijklmnopqrstuvwxyz0123456789', 10);

  function allCodes() {
    const set = new Set();
    state.groups.forEach((g) => g.students.forEach((s) => set.add(s.code)));
    return set;
  }

  function newCode(taken = allCodes()) {
    let c;
    do { c = rand(CODE_CHARS, 6); } while (taken.has(c));
    taken.add(c);
    return c;
  }

  function cleanName(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  // ---------- Fechas ----------
  const pad = (n) => String(n).padStart(2, '0');
  function dateKey(d = new Date()) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
  function keyToDMY(k) { const [y, m, d] = k.split('-'); return `${d}/${m}/${y}`; }
  function keyToDate(k) { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); }

  // ---------- Grupos ----------
  const group = (id) => state.groups.find((g) => g.id === id) || null;

  function addGroup(name) {
    const g = { id: uid(), name: cleanName(name) || 'Grupo', students: [] };
    state.groups.push(g);
    state.att[g.id] = {};
    save();
    return g;
  }

  function renameGroup(id, name) {
    const g = group(id);
    if (g && cleanName(name)) { g.name = cleanName(name); save(); }
  }

  function deleteGroup(id) {
    state.groups = state.groups.filter((g) => g.id !== id);
    delete state.att[id];
    save();
  }

  // ---------- Alumnos ----------
  function addStudents(groupId, names) {
    const g = group(groupId);
    if (!g) return [];
    const taken = allCodes();
    const added = names.map(cleanName).filter(Boolean).map((name) => ({ id: uid(), code: newCode(taken), name, printed: false }));
    g.students.push(...added);
    save();
    return added;
  }

  function student(groupId, sid) {
    const g = group(groupId);
    return g ? g.students.find((s) => s.id === sid) || null : null;
  }

  function renameStudent(groupId, sid, name) {
    const s = student(groupId, sid);
    if (s && cleanName(name)) { s.name = cleanName(name); save(); }
  }

  function deleteStudent(groupId, sid) {
    const g = group(groupId);
    if (!g) return;
    g.students = g.students.filter((s) => s.id !== sid);
    const days = state.att[groupId] || {};
    Object.keys(days).forEach((d) => { days[d] = days[d].filter((x) => x !== sid); });
    save();
  }

  function sortStudents(groupId) {
    const g = group(groupId);
    if (!g) return;
    g.students.sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
    save();
  }

  function findByCode(code) {
    for (const g of state.groups) {
      const s = g.students.find((x) => x.code === code);
      if (s) return { group: g, student: s };
    }
    return null;
  }

  // ---------- Asistencia ----------
  function days(groupId) { return Object.keys(state.att[groupId] || {}).sort(); }

  function presentIds(groupId, day) { return ((state.att[groupId] || {})[day]) || []; }

  function isPresent(groupId, day, sid) { return presentIds(groupId, day).includes(sid); }

  function setPresent(groupId, day, sid, present) {
    if (!state.att[groupId]) state.att[groupId] = {};
    const list = state.att[groupId][day] || (state.att[groupId][day] = []);
    const i = list.indexOf(sid);
    if (present && i < 0) list.push(sid);
    if (!present && i >= 0) list.splice(i, 1);
    save();
  }

  function addDay(groupId, day) {
    if (!state.att[groupId]) state.att[groupId] = {};
    if (!state.att[groupId][day]) { state.att[groupId][day] = []; save(); }
  }

  function deleteDay(groupId, day) {
    if (state.att[groupId]) { delete state.att[groupId][day]; save(); }
  }

  function hasAttendance() {
    return Object.values(state.att).some((d) => Object.keys(d).length > 0);
  }

  // ---------- Impresión de QR ----------
  function pending(groupId) {
    const out = [];
    state.groups.forEach((g) => {
      if (groupId && g.id !== groupId) return;
      g.students.forEach((s) => { if (!s.printed) out.push({ group: g, student: s }); });
    });
    return out;
  }

  function markPrinted(items) {
    items.forEach((it) => { it.student.printed = true; });
    save();
  }

  // ---------- Ajustes y respaldo ----------
  function setSetting(k, v) { state.settings[k] = v; save(false); }

  function markExported() { state.meta.lastExport = Date.now(); save(false); }

  function needsBackup() {
    if (!hasAttendance()) return false;
    const { lastExport, lastChange } = state.meta;
    if (!lastExport) return true;
    return lastChange > lastExport && Date.now() - lastExport > 7 * 24 * 3600 * 1000;
  }

  function replaceAll(newState) {
    state = normalize(newState);
    state.meta.lastExport = Date.now(); // viene de un respaldo, ya está respaldado
    save(false);
  }

  function wipe() { state = blank(); save(false); }

  function onEvent(fn) { listeners.push(fn); }

  return {
    get state() { return state; },
    uid, newCode, cleanName,
    dateKey, keyToDMY, keyToDate,
    group, addGroup, renameGroup, deleteGroup,
    student, addStudents, renameStudent, deleteStudent, sortStudents, findByCode,
    days, presentIds, isPresent, setPresent, addDay, deleteDay, hasAttendance,
    pending, markPrinted,
    setSetting, markExported, needsBackup, replaceAll, wipe, onEvent
  };
})();
