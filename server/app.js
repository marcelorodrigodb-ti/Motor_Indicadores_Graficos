// Aplicación Express: seguridad básica, API y archivos del cliente.
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import compression from 'compression';
import { CLIENTE, HTTPS, MAX_IMAGEN_MB } from './config.js';
import { ErrorHttp, falla, asincrono } from './errores.js';
import { exigirSesion, exigirEdicion, exigirAdmin, iniciarSesion, cerrarSesion, usuarioDe, cambiarClavePropia } from './auth.js';
import * as usuarios from './usuarios.js';
import * as presentaciones from './presentaciones.js';
import * as origenes from './origenes.js';
import * as paneles from './paneles.js';
import * as catalogo from './catalogo.js';
import * as intercambio from './intercambio.js';
import * as alertas from './alertas.js';
import * as imagenes from './imagenes.js';
import { conectorDe, tiposParaCliente } from './conectores/index.js';
import { olvidarOrigen } from './consultas.js';
import { auditar, listarAuditoria } from './auditoria.js';
import { limitar, porUsuario } from './limitador.js';
import { infoRed, versionSistema } from './red.js';

const CABECERAS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; form-action 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  ...(HTTPS ? { 'Strict-Transport-Security': 'max-age=31536000' } : {}),
};

// Errores de la base que significan «lo que mandaste no sirve», no «el servidor falló».
function errorDeBase(err) {
  const c = String(err?.code || '');
  if (c === '23505') return falla(409, 'Ya existe un registro igual.');
  if (c === '23503') return falla(409, 'No se puede: hay datos relacionados que no existen o que todavía se usan.');
  if (c === '23514' || c.startsWith('22')) return falla(400, 'Alguno de los datos no es válido.');
  return null;
}

// Una imagen de la biblioteca. Su contenido nunca cambia (cada subida es una imagen nueva), así que el navegador la puede guardar.
async function enviarImagen(req, res, ref, cache) {
  const img = await imagenes.leer(ref);
  if (!img) throw falla(404, 'La imagen no existe.');
  res.set({
    'Content-Type': img.tipo, // el decidido por los bytes al subirla, nunca el que dijo el navegador
    'Cache-Control': cache,
    ETag: `"${img.sha256}"`,
    'Content-Disposition': 'inline',
    'Content-Security-Policy': "default-src 'none'; sandbox", // aunque alguien la abra como página, no puede ejecutar nada
  });
  res.send(img.datos);
}

export function crearApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', false);

  app.use((req, res, next) => { res.set(CABECERAS); next(); });
  // Texto comprimido (JSON, JavaScript, CSS): el gráfico pesa ~3 veces menos por la red.
  app.use(compression({ threshold: 1024 }));

  // ---------- API ----------
  const api = express.Router();
  api.use((req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });

  // Las escrituras solo se aceptan desde esta misma página y como JSON: un formulario de otro
  // sitio no puede enviarlas. La subida de una imagen llega como la propia imagen (image/png…), un tipo que
  // tampoco puede enviar un formulario de otro sitio.
  api.use((req, res, next) => {
    if (req.method === 'GET' || req.method === 'HEAD') return next();
    const origen = req.headers.origin;
    if (origen) {
      let mismo = false;
      try { mismo = new URL(origen).host === req.headers.host; } catch { /* origen ilegible */ }
      if (!mismo) return next(falla(403, 'Origen no permitido.'));
    }
    const tipo = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
    const subida = req.method === 'POST' && req.path === '/imagenes' && imagenes.TIPOS.includes(tipo);
    if (req.method !== 'DELETE' && !subida && !/^application\/json\b/.test(req.headers['content-type'] || '')) return next(falla(415, 'Se esperaba JSON.'));
    next();
  });
  api.use(express.json({ limit: '1mb' }));

  // Límites de uso: general por dirección, más estrictos para lo que cuesta (consultas a las bases, pruebas) y para lo público.
  api.use(limitar({ nombre: 'api', max: 1500 }));
  api.use('/publico', limitar({ nombre: 'publico', max: 240 }));
  api.use('/auth/login', limitar({ nombre: 'login', max: 30 }));
  const caro = limitar({ nombre: 'caro', max: 90, clave: porUsuario });
  const subidas = limitar({ nombre: 'subida', max: 40, clave: porUsuario });

  const id = (req) => {
    const n = Number(req.params.id);
    if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw falla(400, 'Identificador no válido.');
    return n;
  };

  // Sesión
  api.post('/auth/login', asincrono(async (req, res) => {
    let usuario;
    try { usuario = await iniciarSesion(req, res, req.body || {}); } catch (err) {
      await auditar({ nombre: String(req.body?.usuario ?? '').slice(0, 60), socket: req.socket }, 'login_fallido', err.message);
      throw err;
    }
    await auditar({ usuario, socket: req.socket }, 'login');
    res.json({ ok: true, usuario });
  }));
  api.post('/auth/logout', asincrono(async (req, res) => {
    await auditar({ usuario: await usuarioDe(req), socket: req.socket }, 'logout');
    await cerrarSesion(req, res);
    res.json({ ok: true });
  }));
  api.get('/version', (req, res) => res.json({ ok: true, ...versionSistema() }));
  api.get('/auth/yo', asincrono(async (req, res) => {
    const usuario = await usuarioDe(req);
    res.status(usuario ? 200 : 401).json(usuario ? { ok: true, usuario } : { ok: false, error: 'Sin sesión.' });
  }));

  // Presentaciones públicas: se entra con el enlace secreto (y su contraseña, si la tiene), sin sesión.
  api.get('/publico', asincrono(async (req, res) => res.json({ ok: true, presentaciones: await presentaciones.listaPublica() })));
  api.get('/publico/:token', asincrono(async (req, res) => {
    const f = await presentaciones.porToken(req.params.token);
    const acceso = presentaciones.tieneAcceso(f, req);
    if (acceso) await presentaciones.contarVista(f);
    res.json({ ok: true, ...(await presentaciones.resumenPublico(f, acceso)) });
  }));
  api.post('/publico/:token/entrar', asincrono(async (req, res) => {
    const f = await presentaciones.porToken(req.params.token);
    presentaciones.entrar(f, req, res, req.body?.clave);
    await presentaciones.contarVista(f);
    res.json({ ok: true, ...(await presentaciones.resumenPublico(f, true)) });
  }));
  api.post('/publico/:token/latido', asincrono(async (req, res) => {
    const f = await presentaciones.porToken(req.params.token);
    if (!presentaciones.tieneAcceso(f, req)) throw falla(401, 'Esta presentación pide contraseña.');
    presentaciones.latido(f, req.body?.id);
    res.json({ ok: true, ...(await presentaciones.estadoRefresco(f)), version: versionSistema().version });
  }));
  api.get('/publico/:token/paneles/:panel', asincrono(async (req, res) => {
    const f = await presentaciones.porToken(req.params.token);
    if (!presentaciones.tieneAcceso(f, req)) throw falla(401, 'Esta presentación pide contraseña.');
    res.json({ ok: true, ...(await presentaciones.panelPublico(f, Number(req.params.panel))) });
  }));
  // Una imagen dentro de una presentación: solo si algún panel de esa presentación la usa (y con su contraseña, si la tiene).
  api.get('/publico/:token/imagenes/:ref', asincrono(async (req, res) => {
    const f = await presentaciones.porToken(req.params.token);
    if (!presentaciones.tieneAcceso(f, req)) throw falla(401, 'Esta presentación pide contraseña.');
    if (!(await presentaciones.usaImagen(f, req.params.ref))) throw falla(404, 'La imagen no existe.');
    await enviarImagen(req, res, req.params.ref, 'private, max-age=300');
  }));

  // Todo lo que sigue exige sesión.
  api.use(exigirSesion);

  // Cuenta propia
  api.post('/auth/clave', asincrono(async (req, res) => {
    await cambiarClavePropia(req, req.body || {});
    await auditar(req, 'clave_cambiada');
    res.json({ ok: true });
  }));

  // Direcciones de este equipo, para copiar enlaces que funcionen desde otros PC.
  api.get('/red', asincrono(async (req, res) => res.json({ ok: true, ...infoRed() })));

  // Usuarios y presentaciones públicas: solo administradores.
  api.get('/usuarios', exigirAdmin, asincrono(async (req, res) => res.json({ ok: true, usuarios: await usuarios.listar() })));
  api.post('/usuarios', exigirAdmin, asincrono(async (req, res) => {
    const n = await usuarios.crear(req.body || {});
    await auditar(req, 'usuario_creado', `${String(req.body?.usuario).slice(0, 40)} (${req.body?.rol})`);
    res.json({ ok: true, id: n });
  }));
  api.patch('/usuarios/:id', exigirAdmin, asincrono(async (req, res) => {
    await usuarios.actualizar(id(req), req.body || {}, req.usuario.id);
    await auditar(req, 'usuario_modificado', `id ${id(req)}: ${Object.keys(req.body || {}).filter((k) => k !== 'clave').join(', ')}${req.body?.clave ? ', clave' : ''}`);
    res.json({ ok: true });
  }));
  api.delete('/usuarios/:id', exigirAdmin, asincrono(async (req, res) => {
    await usuarios.eliminar(id(req), req.usuario.id);
    await auditar(req, 'usuario_eliminado', `id ${id(req)}`);
    res.json({ ok: true });
  }));
  // Nombres para elegir con quién compartir un tablero (sin datos sensibles).
  api.get('/usuarios-lista', exigirEdicion, asincrono(async (req, res) => res.json({
    ok: true, usuarios: (await usuarios.listar()).filter((u) => u.activo).map(({ id: i, usuario, rol }) => ({ id: i, usuario, rol })),
  })));
  api.get('/auditoria', exigirAdmin, asincrono(async (req, res) => res.json({ ok: true, eventos: await listarAuditoria({ limite: req.query.limite, texto: req.query.q }) })));

  api.get('/presentaciones', exigirAdmin, asincrono(async (req, res) => res.json({ ok: true, presentaciones: await presentaciones.listar() })));
  api.post('/presentaciones', exigirAdmin, asincrono(async (req, res) => {
    const n = await presentaciones.crear(req.body || {}, req.usuario.id);
    await auditar(req, 'presentacion_creada', String(req.body?.nombre).slice(0, 60));
    res.json({ ok: true, id: n });
  }));
  api.put('/presentaciones/:id', exigirAdmin, asincrono(async (req, res) => {
    await presentaciones.actualizar(id(req), req.body || {});
    await auditar(req, 'presentacion_modificada', `id ${id(req)}`);
    res.json({ ok: true });
  }));
  api.post('/presentaciones/:id/recargar', exigirAdmin, asincrono(async (req, res) => {
    presentaciones.ordenarRecarga(id(req));
    await auditar(req, 'presentacion_recarga', `id ${id(req)}`);
    res.json({ ok: true });
  }));
  api.post('/presentaciones/:id/renovar', exigirAdmin, asincrono(async (req, res) => {
    await presentaciones.renovarEnlace(id(req));
    await auditar(req, 'presentacion_enlace_renovado', `id ${id(req)}`);
    res.json({ ok: true });
  }));
  api.delete('/presentaciones/:id', exigirAdmin, asincrono(async (req, res) => {
    await presentaciones.eliminar(id(req));
    await auditar(req, 'presentacion_eliminada', `id ${id(req)}`);
    res.json({ ok: true });
  }));

  api.get('/tipos-origen', (req, res) => res.json({ ok: true, tipos: tiposParaCliente() }));

  // Orígenes
  api.get('/origenes', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, origenes: await origenes.listar() })));
  api.post('/origenes/probar', exigirEdicion, caro, asincrono(async (req, res) => {
    const conn = await origenes.paraProbar(req.body);
    res.json({ ok: true, ...(await conectorDe(conn.tipo).probar(conn)) });
  }));
  api.post('/origenes', exigirEdicion, asincrono(async (req, res) => {
    const n = await origenes.crear(req.body);
    await auditar(req, 'origen_creado', `${String(req.body?.nombre).slice(0, 60)} (${req.body?.tipo})`);
    res.json({ ok: true, id: n });
  }));
  api.patch('/origenes/:id', exigirEdicion, asincrono(async (req, res) => {
    const n = id(req);
    await origenes.actualizar(n, req.body);
    await auditar(req, 'origen_modificado', `id ${n}`);
    await conectorDe((await origenes.obtener(n)).tipo).cerrar(n);
    olvidarOrigen(n);
    res.json({ ok: true });
  }));
  api.delete('/origenes/:id', exigirEdicion, asincrono(async (req, res) => {
    const n = id(req);
    const { tipo } = await origenes.obtener(n);
    await origenes.eliminar(n);
    await auditar(req, 'origen_eliminado', `id ${n}`);
    await conectorDe(tipo).cerrar(n);
    olvidarOrigen(n);
    res.json({ ok: true });
  }));
  api.get('/origenes/:id/tablas', exigirEdicion, caro, asincrono(async (req, res) => {
    const conn = await origenes.conexion(id(req));
    res.json({ ok: true, tablas: await conectorDe(conn.tipo).tablas(conn) });
  }));

  // Consulta de prueba desde el editor de widgets: va siempre a la base y con pocas filas.
  api.post('/consultas/ejecutar', exigirEdicion, caro, asincrono(async (req, res) => {
    const origenId = Number(req.body?.origen_id);
    if (!Number.isInteger(origenId)) throw falla(400, 'Elige un origen.');
    res.json({ ok: true, ...(await paneles.probarConsulta(origenId, req.body?.consulta ?? req.body?.sql, req.body?.ajustes, req.body?.contexto, req.body?.limite)) });
  }));

  // Catálogo de datos (solo quien edita: las consultas muestran cómo se lee cada origen)
  api.get('/catalogo/estado', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, estados: await catalogo.estadoOrigenes() })));
  api.get('/catalogo/consultas', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, consultas: await catalogo.listar() })));
  api.post('/catalogo/consultas', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, id: await catalogo.crear(req.body || {}, req.usuario.id) })));
  api.put('/catalogo/consultas/:id', exigirEdicion, asincrono(async (req, res) => { await catalogo.actualizar(id(req), req.body || {}); res.json({ ok: true }); }));
  api.delete('/catalogo/consultas/:id', exigirEdicion, asincrono(async (req, res) => { await catalogo.eliminar(id(req)); res.json({ ok: true }); }));

  // Alertas: cualquiera con sesión ve el resumen (campana); el resto es de quien edita
  api.get('/alertas/resumen', asincrono(async (req, res) => res.json({ ok: true, ...(await alertas.resumen()) })));
  api.get('/alertas', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, alertas: await alertas.listar() })));
  api.post('/alertas', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, id: await alertas.crear(req.body || {}, req.usuario.id) })));
  api.post('/alertas/probar', exigirEdicion, caro, asincrono(async (req, res) => res.json({ ...(await alertas.probar(req.body || {})) })));
  api.post('/alertas/probar-aviso', exigirEdicion, caro, asincrono(async (req, res) => res.json({ ok: true, ...(await alertas.avisoDePrueba(req.body || {})) })));
  api.put('/alertas/:id', exigirEdicion, asincrono(async (req, res) => { await alertas.actualizar(id(req), req.body || {}); res.json({ ok: true }); }));
  api.delete('/alertas/:id', exigirEdicion, asincrono(async (req, res) => { await alertas.eliminar(id(req)); res.json({ ok: true }); }));
  api.post('/alertas/:id/evaluar', exigirEdicion, caro, asincrono(async (req, res) => res.json({ ok: true, alerta: await alertas.evaluar(id(req)) })));
  api.post('/alertas/:id/activa', exigirEdicion, asincrono(async (req, res) => { await alertas.pausar(id(req), req.body?.activa === true); res.json({ ok: true }); }));
  api.get('/alertas/:id/eventos', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, eventos: await alertas.eventos(id(req), req.query.limite) })));

  // Imágenes: la biblioteca es de quien edita; cualquiera con sesión puede ver una imagen si tiene su nombre secreto
  // (lo trae el tablero que la usa). Solo quien la subió, o un administrador, la renombra o la elimina.
  api.get('/imagenes', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, ...(await imagenes.listar(req.usuario)) })));
  api.post('/imagenes', exigirEdicion, subidas, express.raw({ type: imagenes.TIPOS, limit: imagenes.MAX_BYTES }),
    (err, req, res, next) => next(err?.type === 'entity.too.large' ? falla(413, `La imagen pesa demasiado: el máximo es ${MAX_IMAGEN_MB} MB.`) : err),
    asincrono(async (req, res) => {
      if (!Buffer.isBuffer(req.body) || !req.body.length) throw falla(415, 'Sube un archivo de imagen: PNG, JPG, WebP o GIF.');
      const imagen = await imagenes.subir(req.body, typeof req.query.nombre === 'string' ? req.query.nombre : '', req.usuario);
      await auditar(req, 'imagen_subida', `${imagen.nombre} (${imagen.ancho}x${imagen.alto}, ${Math.max(1, Math.round(imagen.tamano / 1024))} KB)`);
      res.json({ ok: true, imagen });
    }));
  api.get('/imagenes/:ref', asincrono(async (req, res) => enviarImagen(req, res, req.params.ref, 'private, max-age=3600')));
  api.patch('/imagenes/:ref', exigirEdicion, asincrono(async (req, res) => {
    const r = await imagenes.renombrar(req.params.ref, req.body?.nombre, req.usuario);
    await auditar(req, 'imagen_renombrada', `${r.antes} -> ${r.despues}`);
    res.json({ ok: true, nombre: r.despues });
  }));
  api.delete('/imagenes/:ref', exigirEdicion, asincrono(async (req, res) => {
    const nombre = await imagenes.eliminar(req.params.ref, req.usuario);
    await auditar(req, 'imagen_eliminada', nombre);
    res.json({ ok: true });
  }));

  // Paneles: cada ruta comprueba el nivel de la persona sobre ese tablero (ver < editar < propietario).
  const nivel = (req, minimo) => paneles.exigir(id(req), req.usuario, minimo);
  api.get('/paneles', asincrono(async (req, res) => res.json({ ok: true, paneles: await paneles.listar(req.usuario) })));
  api.post('/paneles', exigirEdicion, asincrono(async (req, res) => res.json({ ok: true, id: await paneles.crear(req.body || {}, req.usuario.id) })));
  // Galería: duplicar, exportar e importar tableros (importar va antes de «:id»)
  api.post('/paneles/importar', exigirEdicion, asincrono(async (req, res) => {
    const r = await intercambio.importar(req.body?.datos, req.body?.mapa, req.usuario.id);
    await auditar(req, 'tablero_importado', `id ${r.id}`);
    res.json({ ok: true, ...r });
  }));
  api.post('/paneles/:id/duplicar', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'editar');
    res.json({ ok: true, id: await intercambio.duplicar(id(req), req.usuario.id) });
  }));
  api.get('/paneles/:id/exportar', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'editar');
    await auditar(req, 'tablero_exportado', `id ${id(req)}`);
    res.json({ ok: true, tablero: await intercambio.exportar(id(req)) });
  }));
  api.get('/paneles/:id/acceso', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'propietario');
    res.json({ ok: true, ...(await paneles.acceso(id(req))) });
  }));
  api.put('/paneles/:id/acceso', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'propietario');
    await auditar(req, 'tablero_compartido', `id ${id(req)}: ${await paneles.compartir(id(req), req.body || {})}`);
    res.json({ ok: true });
  }));
  // Configuración del tablero: nombre y descripción (los permisos van en /acceso). Solo el propietario o un administrador.
  api.patch('/paneles/:id', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'propietario');
    await auditar(req, 'tablero_configurado', `id ${id(req)}: ${await paneles.configurar(id(req), req.body || {})}`);
    res.json({ ok: true });
  }));
  api.get('/paneles/:id', asincrono(async (req, res) => res.json({ ok: true, panel: await paneles.obtenerPara(id(req), req.usuario) })));
  api.put('/paneles/:id', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'editar');
    res.json({ ok: true, version: await paneles.guardar(id(req), req.body || {}) });
  }));
  api.delete('/paneles/:id', exigirEdicion, asincrono(async (req, res) => {
    await nivel(req, 'propietario');
    await paneles.eliminar(id(req));
    await auditar(req, 'tablero_eliminado', `id ${id(req)}`);
    res.json({ ok: true });
  }));
  // El rango y las variables vienen en ?contexto=<JSON>: { rango | desde y hasta, vars: { nombre: [valores] } }.
  const contextoDe = (req) => {
    if (!req.query.contexto) return undefined;
    if (typeof req.query.contexto !== 'string' || req.query.contexto.length > 20000) throw falla(400, 'Filtros no válidos.');
    try { return JSON.parse(req.query.contexto); } catch { throw falla(400, 'Filtros no válidos.'); }
  };
  api.get('/paneles/:id/datos', asincrono(async (req, res) => {
    await nivel(req, 'ver');
    res.json({ ok: true, ...(await paneles.datos(id(req), { contexto: contextoDe(req) })) });
  }));
  api.post('/variables/opciones', exigirEdicion, caro, asincrono(async (req, res) => res.json({ ok: true, variables: await paneles.variablesDe(req.body?.ajustes) })));
  api.get('/paneles/:id/variables', asincrono(async (req, res) => {
    await nivel(req, 'ver');
    res.json({ ok: true, variables: await paneles.variables(id(req)) });
  }));

  api.use((req, res, next) => next(falla(404, 'Ruta no encontrada.')));
  app.use('/api', api);

  // ---------- Cliente (React compilado) ----------
  const indice = path.join(CLIENTE, 'index.html');
  if (fs.existsSync(indice)) {
    // Los archivos de assets llevan el hash en el nombre: se pueden guardar mucho tiempo.
    app.use('/assets', express.static(path.join(CLIENTE, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
    app.use('/fuentes', express.static(path.join(CLIENTE, 'fuentes'), { maxAge: '30d' })); // las fuentes no cambian
    app.use(express.static(CLIENTE, { index: false, maxAge: 0 }));
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next(falla(405, 'Método no permitido.'));
      // Las páginas de presentaciones públicas no deben aparecer en buscadores.
      if (req.path === '/p' || req.path.startsWith('/p/')) res.set('X-Robots-Tag', 'noindex, nofollow');
      res.set('Cache-Control', 'no-cache').sendFile(indice);
    });
  } else {
    app.use((req, res) => res.status(503).type('text/plain; charset=utf-8')
      .send('Falta compilar la interfaz: ejecuta «npm run build». Para desarrollar usa «npm run dev» en client/.'));
  }

  // ---------- Errores ----------
  app.use((err, req, res, next) => {
    if (res.headersSent) return res.destroy();
    const http = err instanceof ErrorHttp ? err : err.type === 'entity.parse.failed' ? falla(400, 'Contenido no válido.')
      : err.type === 'entity.too.large' ? falla(413, 'El contenido es demasiado grande.') : errorDeBase(err);
    if (!http) console.error(`${req.method} ${req.url}`, err.stack || err);
    const status = http?.status || 500;
    const mensaje = http ? http.message : 'Error interno.';
    if (req.path.startsWith('/api/')) return res.status(status).json({ ok: false, error: mensaje });
    res.status(status).type('text/plain; charset=utf-8').send(mensaje);
  });

  return app;
}
