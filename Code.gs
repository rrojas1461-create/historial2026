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
 * PREGUNTAS DEL FORMULARIO (los títulos pueden variar; se buscan por palabra clave):
 *   Categoría (lista desplegable con las 7 secciones) · Título · Grado/s ·
 *   Reseña · Fecha del evento · Fotografías (carga de archivos o enlaces)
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
  categoria: ['categor'], titulo: ['título', 'titulo'], grados: ['grado'],
  resena: ['reseña', 'resena', 'descripci'], fecha: ['fecha'], fotos: ['foto', 'imagen']
};

// Palabras clave del valor de categoría -> id de sección en el sitio
var CATEGORIAS = [
  ['acto', 'actos'], ['proyecto', 'proyectos'], ['jornada', 'jornadas'], ['salida', 'salidas'],
  ['deport', 'actividades'], ['cultural', 'actividades'], ['recreativ', 'actividades'],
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
  var tz = ss.getSpreadsheetTimeZone();
  var eventos = [];

  for (var i = 1; i < values.length; i++) {
    var row = values[i];
    var titulo = texto(row[idx.titulo]);
    if (!titulo) continue; // registro vacío: se ignora

    eventos.push({
      categoria: clasificar(texto(row[idx.categoria])),
      titulo: titulo,
      grados: texto(row[idx.grados]),
      resena: texto(row[idx.resena]),
      fecha: fechaISO(row[idx.fecha], tz),
      fotos: procesarFotos(texto(row[idx.fotos]))
    });
  }
  return eventos;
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
