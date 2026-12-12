// Versión y archivos de la app. Lo usan la página y el service worker.
// Para publicar una versión nueva usa:  node tools/bump.js <versión>  (cambia aquí y en sw.js)
self.APP_VERSION = '1.1.2';
self.APP_ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'js/config.js',
  'js/store.js',
  'js/qr.js',
  'js/pdf.js',
  'js/excel.js',
  'js/scanner.js',
  'js/scan-worker.js',
  'js/app.js',
  'vendor/jsQR.js',
  'vendor/qrcode.js',
  'vendor/jspdf.umd.min.js',
  'vendor/xlsx.mini.min.js',
  'icons/icon.svg',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/apple-touch-icon.png'
];
