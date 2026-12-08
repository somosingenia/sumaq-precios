/**
 * SUMAQ · Precios — guarda en esta planilla lo que se carga en la app.
 * Las pestañas "Productos", "Materiales" y "Contactos" son solo para mirar: se reescriben solas.
 */
const CLAVE = 'PONER-CLAVE';
const TROZO = 40000;

/** Se ejecuta una sola vez a mano: crea las pestañas y pide los permisos. */
function preparar() {
  hoja_('Productos');
  hoja_('Materiales');
  hoja_('Contactos');
  hoja_('_datos').hideSheet();
  Logger.log('Listo. Clave para escribir en la app: ' + CLAVE);
}

function doPost(e) {
  let pedido;
  try { pedido = JSON.parse(e.postData.contents); } catch (err) { return responder_({ error: 'pedido' }); }
  if (pedido.clave !== CLAVE) return responder_({ error: 'clave' });

  if (pedido.accion === 'fotos') return responder_(fotos_(pedido));

  const candado = LockService.getScriptLock();
  candado.waitLock(20000);
  try {
    const actual = leer_();
    const nuevos = pedido.datos;
    if (!valido_(nuevos)) return responder_({ error: 'pedido' });

    if (actual.rev === 0) return responder_({ rev: escribir_(nuevos, 0) });
    if (!pedido.cambios) {
      return responder_(pedido.base === actual.rev ? { rev: actual.rev } : { rev: actual.rev, datos: actual.datos });
    }
    if (pedido.base === actual.rev) return responder_({ rev: escribir_(nuevos, actual.rev) });

    // Dos celulares cambiaron cosas: se juntan, sin perder nada de lo cargado.
    const juntos = {
      mats: juntar_(actual.datos.mats, nuevos.mats),
      prods: juntar_(actual.datos.prods, nuevos.prods),
      contactos: juntar_(actual.datos.contactos || [], nuevos.contactos || []),
      aj: pedido.base === null ? actual.datos.aj : nuevos.aj
    };
    return responder_({ rev: escribir_(juntos, actual.rev), datos: juntos });
  } finally {
    candado.releaseLock();
  }
}

/** Fotos: una por fila en la pestaña oculta "_fotos". */
function fotos_(pedido) {
  const candado = LockService.getScriptLock();
  candado.waitLock(20000);
  try {
    let h = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('_fotos');
    if (!h) { h = hoja_('_fotos'); h.hideSheet(); }
    const filas = h.getLastRow();
    const ids = filas ? h.getRange(1, 1, filas, 1).getValues().map(function (f) { return String(f[0]); }) : [];
    const s = pedido.subir;
    if (s && /^f[a-z0-9]+$/.test(s.id) && String(s.data).indexOf('data:image/') === 0 && s.data.length < 50000 && ids.indexOf(s.id) < 0) {
      h.getRange(filas + 1, 1, 1, 2).setValues([[s.id, s.data]]);
      ids.push(s.id);
    }
    const fotos = {};
    (pedido.pedir || []).slice(0, 8).forEach(function (id) {
      const i = ids.indexOf(id);
      if (i >= 0) fotos[id] = String(h.getRange(i + 1, 2, 1, 1).getValues()[0][0]);
    });
    return { tienen: ids, fotos: fotos };
  } finally {
    candado.releaseLock();
  }
}

function valido_(d) {
  return d && Array.isArray(d.mats) && Array.isArray(d.prods) && d.aj;
}

function juntar_(viejos, nuevos) {
  const porId = {};
  viejos.concat(nuevos).forEach(function (x) { porId[x.id] = x; });
  return Object.keys(porId).map(function (id) { return porId[id]; });
}

function leer_() {
  const h = hoja_('_datos');
  const filas = h.getLastRow();
  if (filas < 2) return { rev: 0, datos: null };
  const valores = h.getRange(1, 1, filas, 1).getValues().map(function (f) { return String(f[0]); });
  const texto = valores.slice(1).map(function (t) { return t.slice(1); }).join('');
  return { rev: Number(valores[0]), datos: JSON.parse(texto) };
}

function escribir_(datos, revAnterior) {
  const rev = revAnterior + 1;
  const texto = JSON.stringify(datos);
  const filas = [[rev]];
  // El "|" inicial evita que la planilla interprete un trozo como número o fórmula.
  for (let i = 0; i < texto.length; i += TROZO) filas.push(['|' + texto.slice(i, i + TROZO)]);
  const h = hoja_('_datos');
  h.clearContents();
  h.getRange(1, 1, filas.length, 1).setValues(filas);
  if (datos.tabla) {
    tabla_('Productos', ['Producto', 'Tipo', 'Precio', 'Con tarjeta o QR', 'Materiales', 'Ganancia', 'Minutos'], datos.tabla.prods);
    tabla_('Materiales', ['Material', 'Pagado', 'Trae', 'Unidad'], datos.tabla.mats);
    if (datos.tabla.contactos) tabla_('Contactos', ['Nombre', 'Teléfono', 'Observaciones'], datos.tabla.contactos);
  }
  return rev;
}

function tabla_(nombre, titulos, filas) {
  const h = hoja_(nombre);
  h.clearContents();
  const todo = [titulos].concat(filas.map(function (f) {
    return f.map(function (v) {
      return typeof v === 'string' && /^[=+\-@]/.test(v) ? "'" + v : v;
    });
  }));
  h.getRange(1, 1, todo.length, titulos.length).setValues(todo);
  h.getRange(1, 1, 1, titulos.length).setFontWeight('bold').setBackground('#ede2d0');
  h.setFrozenRows(1);
}

function hoja_(nombre) {
  const libro = SpreadsheetApp.getActiveSpreadsheet();
  return libro.getSheetByName(nombre) || libro.insertSheet(nombre);
}

function responder_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
