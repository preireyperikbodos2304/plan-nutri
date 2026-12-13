# Plan Leire

App web instalable (PWA) con el plan de comidas, entrenos y reto con Erik.

- `plan.json`: datos del plan (menú, platos con macros, calendario de entrenos y eventos, suplementos, recompensas, frases). Edítalo y haz commit: la app lo recarga al abrirse con internet.
- `index.html`, `app.js`: la app.
- `sw.js`, `manifest.webmanifest`, `icons/`: instalación y funcionamiento sin conexión.

Los registros (comidas, entrenos, peso, fotos) se guardan solo en el móvil (localStorage e IndexedDB). No se envían a ningún servidor. Desde la pestaña Reto se puede guardar y restaurar una copia.
