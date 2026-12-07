// PDF tamaño carta con las estampas: nombre arriba, QR abajo, líneas punteadas para recortar.
const PDF = (() => {
  const PAGE_W = 215.9, PAGE_H = 279.4, MARGIN = 10; // mm (carta)
  const PT = 0.3528; // mm por punto tipográfico
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function layout(S) {
    const namePt = clamp(S * 0.36, 8, 14);
    const groupPt = clamp(S * 0.24, 5.5, 9);
    const lineH = namePt * PT * 1.2;
    const L = {
      S, namePt, groupPt, lineH,
      padX: 3, padTop: 1.8, gapName: 2, gapQR: 1, padBottom: 2,
      nameH: lineH * 2,
      groupH: groupPt * PT * 1.2
    };
    L.cellW = S + L.padX * 2;
    L.cellH = L.padTop + L.nameH + L.gapName + S + L.gapQR + L.groupH + L.padBottom;
    L.cols = Math.max(1, Math.floor((PAGE_W - MARGIN * 2) / L.cellW));
    L.rows = Math.max(1, Math.floor((PAGE_H - MARGIN * 2 - 4) / L.cellH));
    L.perPage = L.cols * L.rows;
    L.x0 = (PAGE_W - L.cols * L.cellW) / 2;
    L.y0 = MARGIN;
    return L;
  }

  function fitName(doc, name, L, maxW) {
    let pt = L.namePt;
    doc.setFont('helvetica', 'bold');
    for (let i = 0; i < 5; i++) {
      doc.setFontSize(pt);
      const lines = doc.splitTextToSize(name, maxW);
      if (lines.length <= 2) return { lines, pt };
      if (pt <= L.namePt * 0.72) break;
      pt -= 0.6;
    }
    doc.setFontSize(pt);
    let lines = doc.splitTextToSize(name, maxW).slice(0, 2);
    let last = lines[1];
    while (last.length > 1 && doc.getTextWidth(last + '…') > maxW) last = last.slice(0, -1);
    lines[1] = last.trim() + '…';
    return { lines, pt };
  }

  function drawQR(doc, text, x, y, S) {
    const m = QR.matrix(text);
    const n = m.length, cell = S / n;
    doc.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) {
      let c = 0;
      while (c < n) {
        if (!m[r][c]) { c++; continue; }
        let e = c;
        while (e < n && m[r][e]) e++;
        // +0.02 mm evita rayitas blancas entre módulos al imprimir
        doc.rect(x + c * cell, y + r * cell, (e - c) * cell + 0.02, cell + 0.02, 'F');
        c = e;
      }
    }
  }

  // items: [{ name, group, code }]
  function labels(items, sizeMm) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: 'mm', format: 'letter', orientation: 'portrait', compress: true });
    const L = layout(sizeMm);
    const pages = Math.max(1, Math.ceil(items.length / L.perPage));

    items.forEach((it, i) => {
      const page = Math.floor(i / L.perPage);
      const k = i % L.perPage;
      if (k === 0 && page > 0) doc.addPage('letter', 'portrait');
      const col = k % L.cols, row = Math.floor(k / L.cols);
      const x = L.x0 + col * L.cellW, y = L.y0 + row * L.cellH;

      // línea punteada para recortar
      doc.setDrawColor(170, 170, 170);
      doc.setLineWidth(0.15);
      doc.setLineDashPattern([1.2, 1.2], 0);
      doc.rect(x, y, L.cellW, L.cellH, 'S');
      doc.setLineDashPattern([], 0);

      // nombre (hasta 2 renglones, pegado al QR)
      const maxW = L.cellW - 2;
      const { lines, pt } = fitName(doc, it.name, L, maxW);
      const lh = pt * PT * 1.2;
      const nameBottom = y + L.padTop + L.nameH;
      doc.setTextColor(0, 0, 0);
      lines.forEach((ln, j) => {
        const ly = nameBottom - (lines.length - 1 - j) * lh - pt * PT * 0.28;
        doc.text(ln, x + L.cellW / 2, ly, { align: 'center' });
      });

      // QR
      const qy = nameBottom + L.gapName;
      drawQR(doc, QR.payload(it.code), x + L.padX, qy, L.S);

      // grupo (chiquito, debajo del QR)
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(L.groupPt);
      doc.setTextColor(110, 110, 110);
      const gy = qy + L.S + L.gapQR + L.groupPt * PT * 0.9;
      let g = it.group || '';
      while (g.length > 1 && doc.getTextWidth(g) > maxW) g = g.slice(0, -1);
      doc.text(g, x + L.cellW / 2, gy, { align: 'center' });
    });

    // pie de página
    for (let p = 1; p <= pages; p++) {
      doc.setPage(p);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(140, 140, 140);
      doc.text(`Asistencia QR  ·  Recorta por las líneas punteadas  ·  Página ${p} de ${pages}`, PAGE_W / 2, PAGE_H - 5, { align: 'center' });
    }
    return doc.output('blob');
  }

  return { labels, layout };
})();
