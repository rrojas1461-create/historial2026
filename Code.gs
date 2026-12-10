/**
 * HISTORIAL ESCOLAR 2026 · Google Apps Script (API de lectura)
 * ------------------------------------------------------------------
 * CONFIGURACIÓN PASO A PASO
 * 1. Abrí la hoja de respuestas del Google Forms (Respuestas > Ver en Hojas).
 * 2. En la hoja: Extensiones > Apps Script. Pegá este archivo en Code.gs.
 * 3. Copiá el ID de la hoja (la parte larga de la URL entre /d/ y /edit)
 *    y pegalo en SHEET_ID. Si el script está dentro de la hoja, se puede dejar vacío.
 * 4. Ajustá SHEET_NAME (pestaña de respuestas, por defecto "Respuestas de formulario 1").
 * 5. Implementar > Nueva implementación > Tipo: Aplicación web
 *      - Ejecutar como: Yo (el dueño de la hoja y de la carpeta de Drive)
 *      - Quién tiene acceso: Cualquier persona
 *    Autorizá los permisos (Hojas de cálculo y Drive) y copiá la URL que termina en /exec.
 * 6. Pegá esa URL en API_URL dentro de script.js.
 * 7. Si modificás este código, hay que crear una NUEVA VERSIÓN de la implementación.
 *
 * PREGUNTAS DEL FORMULARIO (se buscan por palabra clave en el encabezado de cada columna):
 *   Grado / Sección ......... columnas con "grado" o "secci" (también grillas: "Grado [PRIMERO]")
 *   TIPO DE ACTIVIDAD ....... categoría (acto, proyecto, salida, jornada, encuentro, deportiva/cultural, distinción)
 *   Breve descripción ....... reseña; su primera frase se usa como título
 *   Adjuntar Imágenes ....... hasta 10 archivos subidos a Drive
 *   Marca temporal .......... se usa como fecha si no hay una pregunta con "fecha"
 * Opcional: si agregás preguntas "Título" o "Fecha del evento", el script las usa automáticamente.
 * Si algo no aparece en el sitio, ejecutá diagnostico() y mirá el registro de ejecución.
 *
 * FOTOS: el Forms guarda los archivos subidos en una carpeta de Drive del dueño del formulario.
 * El script las pasa a "cualquiera con el enlace puede ver" y devuelve URLs de miniatura aptas para <img>.
 * Seguridad: no hay claves en el navegador; la web solo puede LEER datos públicos de la memoria.
 */

var SHEET_ID = '';                              // ID de la hoja (vacío = hoja donde está el script)
var SHEET_NAME = 'Respuestas de formulario 1';  // Pestaña con las respuestas
var PHOTO_WIDTH = 1600;                         // Ancho de las imágenes servidas

// Palabras clave del encabezado -> campo interno
var COLUMNAS = {
  categoria: ['tipo de', 'categor'], titulo: ['título', 'titulo'],
  resena: ['descripci', 'reseña', 'resena'], fecha: ['fecha'],
  fotos: ['imagen', 'foto'], marca: ['marca temporal', 'timestamp']
};
var COLUMNAS_GRADO = ['grado', 'secci']; // pueden ser varias columnas

// Palabras clave del valor de categoría -> id de sección en el sitio
var CATEGORIAS = [
  ['acto', 'actos'], ['proyecto', 'proyectos'], ['jornada', 'jornadas'], ['salida', 'salidas'],
  ['deport', 'actividades'], ['cultur', 'actividades'], ['recreativ', 'actividades'],
  ['encuentro', 'encuentros'], ['exposici', 'encuentros'], ['distinci', 'distinciones']
];

function doGet() {
  try {
    return json({ eventos: leerEventos(), actualizado: new Date().toISOString() });
  } catch (err) {
    return json({ error: String(err) });
  }
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function leerEventos() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];

  var idx = mapearColumnas(values[0]);
  var gradoCols = columnasGrado(values[0], idx);
  var tz = ss.getSpreadsheetTimeZone();
  var eventos = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var categoria = clasificar(texto(row[idx.categoria]));
    var grados = armarGrados(row, gradoCols);
    var resena = texto(row[idx.resena]);
    var fotos = procesarFotos(texto(row[idx.fotos]));
    var titulo = texto(row[idx.titulo]) || tituloDesde(resena, texto(row[idx.categoria]), grados);

    if (!resena && !fotos.length && !texto(row[idx.titulo])) continue; // fila vacía: se ignora

    eventos.push({
      categoria: categoria,
      titulo: titulo,
      grados: grados,
      resena: resena,
      fecha: fechaISO(row[idx.fecha], tz) || fechaISO(row[idx.marca], tz),
      fotos: fotos
    });
  }
  return eventos;
}

/** Título automático: primera frase de la descripción (máx. 70 caracteres). */
function tituloDesde(resena, tipo, grados) {
  if (resena) {
    var frase = resena.split(/[.\n!?]/)[0].trim();
    if (frase.length > 70) frase = frase.slice(0, 67).replace(/\s+\S*$/, '') + '…';
    if (frase) return frase;
  }
  return [tipo || 'Actividad escolar', grados].filter(Boolean).join(' · ');
}

/** Columnas de grado/sección (acepta varias, incluidas grillas "Grado [PRIMERO]"). */
function columnasGrado(headers, idx) {
  var cols = [];
  headers.forEach(function (h, i) {
    var t = String(h).toLowerCase();
    if (i !== idx.categoria && COLUMNAS_GRADO.some(function (k) { return t.indexOf(k) !== -1; })) cols.push({ i: i, h: String(h) });
  });
  return cols;
}

function armarGrados(row, cols) {
  var partes = [];
  cols.forEach(function (c) {
    var v = texto(row[c.i]);
    if (!v) return;
    var b = c.h.match(/\[(.+)\]/); // grilla: el grado va entre corchetes
    var p = b ? capitalizar(b[1]) + ' (' + v + ')' : (/secci/i.test(c.h) ? 'Sección ' + v : capitalizar(v));
    if (partes.indexOf(p) === -1) partes.push(p); // evita repetidos
  });
  return partes.join(', ');
}

function capitalizar(t) { return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); }

/** Ejecutar a mano desde el editor para verificar qué columnas se detectaron. */
function diagnostico() {
  var ss = SHEET_ID ? SpreadsheetApp.openById(SHEET_ID) : SpreadsheetApp.getActive();
  var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var idx = mapearColumnas(headers);
  Logger.log('Encabezados: ' + JSON.stringify(headers));
  Logger.log('Detectadas: ' + JSON.stringify(idx));
  Logger.log('Columnas de grado: ' + JSON.stringify(columnasGrado(headers, idx)));
  Logger.log('Eventos leídos: ' + leerEventos().length);
}

function mapearColumnas(headers) {
  var idx = {};
  Object.keys(COLUMNAS).forEach(function (campo) {
    idx[campo] = -1;
    headers.forEach(function (h, i) {
      var t = String(h).toLowerCase();
      if (idx[campo] === -1 && COLUMNAS[campo].some(function (k) { return t.indexOf(k) !== -1; })) idx[campo] = i;
    });
  });
  return idx;
}

function texto(v) { return v === undefined || v === -1 || v === null ? '' : String(v).trim(); }

function clasificar(valor) {
  var v = valor.toLowerCase();
  for (var i = 0; i < CATEGORIAS.length; i++) if (v.indexOf(CATEGORIAS[i][0]) !== -1) return CATEGORIAS[i][1];
  return '';
}

function fechaISO(v, tz) {
  if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  var m = String(v || '').match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/aaaa
  return m ? m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2) : '';
}

/** Convierte los enlaces de Drive (separados por coma) en URLs de imagen visibles en la web. */
function procesarFotos(celda) {
  if (!celda) return [];
  var fotos = [];
  celda.split(/[,\s]+/).forEach(function (link) {
    var m = link.match(/[-\w]{25,}/); // ID de archivo de Drive
    if (!m) return;
    var id = m[0];
    try { DriveApp.getFileById(id).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
    catch (e) { /* sin permiso para cambiar el acceso: se intenta igual */ }
    fotos.push({
      url: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w' + PHOTO_WIDTH,
      alt: 'https://drive.google.com/uc?export=view&id=' + id
    });
  });
  return fotos;
}
