// Revisión de las consultas SQL escritas por el usuario. Solo se admite UNA consulta de lectura.
// Es una segunda barrera: la protección real es un usuario de base de datos de solo lectura, y cada
// motor además ejecuta la consulta en una transacción de solo lectura (cuando la admite), con límite
// de tiempo y de filas.
import { falla } from './errores.js';

const lista = (...nombres) => new RegExp('\\b(' + nombres.join('|') + ')\\b', 'i');

const DIALECTOS = {
  postgres: {
    inicio: /^[\s(]*(select|with|values|table)\b/i,
    prohibido: lista(
      'pg_read_\\w*file\\w*', 'pg_ls_\\w+', 'pg_stat_file', 'lo_import', 'lo_export', 'lo_from_bytea', 'lo_put', 'lo_unlink', 'lowrite',
      'dblink\\w*', 'query_to_xml\\w*', 'cursor_to_xml\\w*', 'table_to_xml\\w*', 'schema_to_xml\\w*', 'database_to_xml\\w*',
      'ts_stat', 'ts_rewrite', 'crosstab\\d?', 'connectby', 'xpath_table', 'set_config', 'pg_reload_conf', 'pg_rotate_logfile',
      'pg_terminate_backend', 'pg_cancel_backend', 'pg_promote', 'pg_switch_wal', 'pg_create_\\w+', 'pg_drop_\\w+', 'pg_logical_\\w+',
      'pg_backup_\\w+', 'pg_authid', 'pg_shadow', 'pg_user_mappings?', 'pg_hba_file_rules', 'pg_file_settings', 'pg_sleep\\w*',
    ),
    dolar: true,
  },
  mysql: {
    inicio: /^[\s(]*(select|with|values|table)\b/i,
    prohibido: lista(
      'load_file', 'sleep', 'benchmark', 'get_lock', 'release_lock', 'release_all_locks', 'is_free_lock', 'is_used_lock',
      'master_pos_wait', 'sys_exec', 'sys_eval', 'into', 'for\\s+update', 'for\\s+share', 'lock\\s+in\\s+share\\s+mode',
    ),
    almohadilla: true, acento: true,
  },
  tsql: {
    inicio: /^[\s(]*(select|with)\b/i,
    prohibido: lista(
      'xp_\\w+', 'sp_\\w+', 'openrowset', 'openquery', 'opendatasource', 'openxml', 'bulk', 'exec', 'execute', 'waitfor', 'dbcc',
      'into', 'fn_get_audit_file', 'fn_xe_file_target_read_file', 'fn_trace_gettable', 'fn_dump_dblog',
    ),
    corchetes: true,
  },
  oracle: {
    inicio: /^[\s(]*(select|with)\b/i,
    prohibido: lista(
      'dbms_\\w+', 'utl_\\w+', 'execute\\s+immediate', 'for\\s+update', 'httpuritype', 'xmltype', 'ctxsys',
    ),
    arroba: true,
  },
};

export const DIALECTOS_SQL = Object.keys(DIALECTOS);

// Devuelve la consulta limpia (sin «;» final) o lanza un error 400.
export function validarSql(sql, dialecto = 'postgres') {
  const d = DIALECTOS[dialecto];
  if (!d) throw falla(500, 'Dialecto SQL desconocido.');
  if (typeof sql !== 'string' || !sql.trim()) throw falla(400, 'Escribe la consulta SQL.');
  const texto = sql.replace(/\r\n?/g, '\n').trim().replace(/;\s*$/, '');
  if (texto.length > 20000) throw falla(400, 'La consulta es demasiado larga.');
  if (texto.includes('\0') || texto.includes('\\')) throw falla(400, 'La consulta no puede contener barras invertidas (\\).');

  let profundidad = 0;
  let codigo = ''; // la consulta sin textos ni comentarios
  let nombres = ''; // los identificadores entre comillas, para revisarlos también
  const cierre = (abre) => ({ "'": "'", '"': '"', '`': '`', '[': ']' })[abre];
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    const entreComillas = c === "'" || c === '"' || (d.acento && c === '`') || (d.corchetes && c === '[');
    if (entreComillas) {
      const previo = texto.slice(Math.max(0, i - 3), i);
      if (c !== '[' && /(^|[^\w])u&$/i.test(previo)) throw falla(400, 'No se admiten textos ni nombres con el prefijo U&.');
      // Oracle admite q'[…]' con otro delimitador: no se puede revisar de forma segura.
      if (d.arroba && c === "'" && /(^|[^\w])(n?q)$/i.test(previo.slice(-2))) throw falla(400, "No se admiten textos con el prefijo q'.");
      const fin_ = cierre(c);
      let fin = i + 1;
      for (;; fin++) {
        fin = texto.indexOf(fin_, fin);
        if (fin < 0) throw falla(400, 'Hay comillas sin cerrar.');
        if (texto[fin + 1] !== fin_) break;
        fin++; // comilla duplicada: sigue dentro del texto
      }
      if (c !== "'") nombres += ' ' + texto.slice(i + 1, fin);
      i = fin;
      codigo += ' x ';
    } else if (c === '-' && texto[i + 1] === '-' && (!d.almohadilla || /[\s]/.test(texto[i + 2] ?? ' '))) {
      const fin = texto.indexOf('\n', i);
      i = fin < 0 ? texto.length : fin;
      codigo += ' ';
    } else if (c === '#' && d.almohadilla) {
      const fin = texto.indexOf('\n', i);
      i = fin < 0 ? texto.length : fin;
      codigo += ' ';
    } else if (c === '/' && texto[i + 1] === '*') {
      if (d.almohadilla && /[!+]/.test(texto[i + 2] ?? '')) throw falla(400, 'No se admiten comentarios ejecutables (/*! … */).');
      const fin = texto.indexOf('*/', i + 2);
      if (fin < 0 || texto.slice(i + 2, fin).includes('/*')) throw falla(400, 'Hay un comentario sin cerrar o anidado.');
      i = fin + 1;
      codigo += ' ';
    } else {
      if (c === ';') throw falla(400, 'Solo se admite una consulta: quita los «;» intermedios.');
      if (c === '$' && d.dolar) throw falla(400, 'No se admite el símbolo «$» fuera de un texto.');
      if (c === '@' && d.arroba) throw falla(400, 'No se admiten enlaces a otras bases de datos (@).');
      if (c === '(') profundidad++;
      if (c === ')' && --profundidad < 0) throw falla(400, 'Los paréntesis no están equilibrados.');
      codigo += c;
    }
  }
  if (profundidad) throw falla(400, 'Los paréntesis no están equilibrados.');
  if (!d.inicio.test(codigo)) throw falla(400, 'La consulta debe empezar con SELECT o WITH.');
  const prohibido = (codigo + ' ' + nombres).match(d.prohibido);
  if (prohibido) throw falla(400, `No se admite «${prohibido[0].trim()}» en una consulta.`);
  return texto;
}
