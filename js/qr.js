// Crea y reconoce los QR de los alumnos.
// El QR solo guarda un código (ej. "AQR:K7M2PX"), nunca el nombre:
// así, si se corrige un nombre, la estampa sigue sirviendo.
const QR = {
  PREFIX: 'AQR:',

  payload(code) { return this.PREFIX + code; },

  parse(text) {
    const t = String(text || '').trim().toUpperCase();
    if (!t.startsWith(this.PREFIX)) return null;
    const code = t.slice(this.PREFIX.length);
    return /^[0-9A-Z]{4,12}$/.test(code) ? code : null;
  },

  // Matriz de módulos (true = negro)
  matrix(text) {
    const q = qrcode(0, 'Q'); // corrección Q: aguanta ~25% de daño (rayones en la estampa)
    q.addData(text, 'Alphanumeric');
    q.make();
    const n = q.getModuleCount();
    const m = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) row.push(q.isDark(r, c));
      m.push(row);
    }
    return m;
  },

  // SVG para mostrar en pantalla (con margen blanco de 4 módulos)
  svg(text, cls = '') {
    const m = this.matrix(text);
    const n = m.length, q = 4, size = n + q * 2;
    let d = '';
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!m[r][c]) { c++; continue; }
        let e = c;
        while (e < n && m[r][e]) e++;
        d += `M${c + q} ${r + q}h${e - c}v1h${c - e}z`;
        c = e;
      }
    }
    return `<svg class="${cls}" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
};
