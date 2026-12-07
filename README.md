# Asistencia QR

App web para que los maestros pasen lista escaneando un QR pegado en la credencial de cada alumno.

- Funciona en **Android y iPhone**, y **sin internet** una vez instalada.
- Los datos (grupos, alumnos y asistencias) **se quedan en el celular**. No se suben a ningún lado.
- Genera un **PDF tamaño carta** con las estampas: nombre arriba y QR abajo, de 2.5 × 2.5 cm (se puede cambiar).
- Exporta un **Excel**: una hoja por grupo, filas = alumnos, columnas = fechas (dd/mm/aaaa), `*` = asistió.
  El mismo Excel sirve de **respaldo** para restaurar todo en otro celular, con los mismos QR.

## Cómo se usa

1. Abrir la página y **instalarla**:
   - iPhone: Safari → Compartir → "Agregar a inicio".
   - Android: Chrome → ⋮ → "Instalar app".
2. Crear un grupo y escribir o pegar los nombres de los alumnos.
3. Generar el PDF, imprimirlo en papel de etiqueta y pegar cada estampa en su credencial.
4. Pasar lista: abrir el grupo, tocar **Pasar lista** y escanear a cada alumno en la puerta.
5. Exportar el Excel de vez en cuando como respaldo.

## Para desarrolladores

Es un sitio estático sin compilación: HTML, CSS y JS normales.

| Archivo | Qué hace |
|---|---|
| `js/store.js` | Datos en `localStorage` |
| `js/qr.js` | Genera y reconoce los QR (`AQR:<código>`) |
| `js/pdf.js` | PDF de estampas (jsPDF) |
| `js/excel.js` | Exporta y restaura el Excel (SheetJS) |
| `js/scanner.js` | Cámara: `BarcodeDetector` nativo o jsQR en un worker |
| `js/app.js` | Pantallas |
| `sw.js` + `js/config.js` | Funcionamiento sin internet |

**Al publicar cambios, sube `APP_VERSION` en `js/config.js`** para que los celulares descarguen la versión nueva.

Íconos: `node tools/make-icons.js`.

Librerías en `vendor/`: [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0), [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT), [jsPDF](https://github.com/parallax/jsPDF) (MIT), [SheetJS CE](https://sheetjs.com) (Apache-2.0).
