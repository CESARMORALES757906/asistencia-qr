// Cámara + lector de QR. Usa el lector nativo del celular si existe (Android) y, si no, jsQR en segundo plano (iPhone).
const Scanner = (() => {
  let stream = null, video = null, onCode = null, running = false, raf = 0;
  let detector = null, worker = null, busy = false, last = 0, session = 0;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const INTERVAL = 110; // ms entre lecturas
  const CROP = 0.8;     // se lee el 80% central (el recuadro de la pantalla)

  async function setupDecoder() {
    if (!detector && 'BarcodeDetector' in window) {
      try {
        const formats = await window.BarcodeDetector.getSupportedFormats();
        if (formats.includes('qr_code')) detector = new window.BarcodeDetector({ formats: ['qr_code'] });
      } catch (e) { detector = null; }
    }
    if (!detector && !worker) {
      worker = new Worker('js/scan-worker.js');
      worker.onmessage = (e) => { busy = false; if (e.data && onCode && running) onCode(e.data); };
      worker.onerror = () => { busy = false; };
    }
  }

  async function start(videoEl, cb) {
    stop();
    video = videoEl;
    onCode = cb;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error('Este navegador no permite usar la cámara.');
      err.code = 'nocamera';
      throw err;
    }
    const my = ++session;
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } }
    });
    if (my !== session) { s.getTracks().forEach((t) => t.stop()); return; } // ya se salió de la pantalla
    stream = s;
    video.setAttribute('playsinline', '');
    video.muted = true;
    video.srcObject = stream;
    await video.play().catch(() => {});
    await setupDecoder();
    if (my !== session) return;
    running = true;
    busy = false;
    loop();
  }

  function loop() {
    if (!running) return;
    raf = requestAnimationFrame(loop);
    const now = performance.now();
    if (busy || now - last < INTERVAL || !video || video.readyState < 2) return;
    last = now;
    scanFrame();
  }

  async function scanFrame() {
    if (detector) {
      busy = true;
      try {
        const res = await detector.detect(video);
        if (res && res.length && running && onCode) onCode(res[0].rawValue);
      } catch (e) { /* ignorar */ }
      busy = false;
      return;
    }
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw || !vh) return;
    const side = Math.min(vw, vh) * CROP;
    const T = Math.round(Math.min(640, side));
    canvas.width = T; canvas.height = T;
    ctx.drawImage(video, (vw - side) / 2, (vh - side) / 2, side, side, 0, 0, T, T);
    const img = ctx.getImageData(0, 0, T, T);
    busy = true;
    worker.postMessage({ data: img.data, w: T, h: T }, [img.data.buffer]);
  }

  function stop() {
    session++;
    running = false;
    cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
    if (video) { try { video.pause(); } catch (e) {} video.srcObject = null; }
  }

  function track() { return stream ? stream.getVideoTracks()[0] : null; }

  function torchSupported() {
    const t = track();
    try { return !!(t && t.getCapabilities && t.getCapabilities().torch); } catch (e) { return false; }
  }

  let torchOn = false;
  async function toggleTorch() {
    const t = track();
    if (!t) return false;
    torchOn = !torchOn;
    try { await t.applyConstraints({ advanced: [{ torch: torchOn }] }); } catch (e) { torchOn = false; }
    return torchOn;
  }

  // Para pruebas: decodifica una imagen con el mismo lector de respaldo (jsQR)
  function decodeImageData(img) {
    return new Promise((resolve) => {
      const w = new Worker('js/scan-worker.js');
      w.onmessage = (e) => { resolve(e.data); w.terminate(); };
      w.postMessage({ data: img.data, w: img.width, h: img.height });
    });
  }

  return {
    start, stop, torchSupported, toggleTorch, decodeImageData,
    get isRunning() { return running; },
    get usesNative() { return !!detector; }
  };
})();
