// Registro de conectores por tipo de origen. Para sumar un motor nuevo: un archivo en esta carpeta
// con la interfaz común (meta, limpiar, validar, probar, tablas, ejecutar, cerrar) y una línea aquí.
import * as postgres from './postgres.js';
import * as sqlserver from './sqlserver.js';
import * as oracle from './oracle.js';
import * as mongodb from './mongodb.js';
import * as http from './http.js';
import { mysql, mariadb } from './mysql.js';
import { campoPublico } from './comun.js';
import { falla } from '../errores.js';

const modulos = { postgres, mysql, mariadb, sqlserver, oracle, mongodb, http };

export const CONECTORES = Object.fromEntries(Object.entries(modulos).map(([tipo, modulo]) => [tipo, { meta: modulo.meta, modulo }]));

export function conectorDe(tipo) {
  const c = CONECTORES[tipo];
  if (!c) throw falla(400, 'Tipo de origen no válido.');
  return c.modulo;
}

// Descripción de cada tipo para el navegador: arma el formulario del origen y la ayuda del editor de widgets.
export const tiposParaCliente = () => Object.entries(CONECTORES).map(([tipo, { meta }]) => ({
  tipo, etiqueta: meta.etiqueta, lenguaje: meta.lenguaje, secreto: meta.secreto,
  ayudaConsulta: meta.ayudaConsulta, ejemploConsulta: meta.ejemploConsulta, campos: meta.campos.map(campoPublico),
}));
