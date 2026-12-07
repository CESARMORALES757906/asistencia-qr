// Lee códigos QR en segundo plano (para celulares sin lector nativo, como iPhone).
importScripts('../vendor/jsQR.js');

self.onmessage = (e) => {
  const { data, w, h } = e.data;
  let text = null;
  try {
    const r = jsQR(data, w, h, { inversionAttempts: 'dontInvert' });
    if (r && r.data) text = r.data;
  } catch (err) { /* cuadro ilegible: se ignora */ }
  self.postMessage(text);
};
