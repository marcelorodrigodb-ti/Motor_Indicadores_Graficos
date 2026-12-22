// Errores con código HTTP: el mensaje se muestra a quien hizo la petición.
export class ErrorHttp extends Error {
  constructor(status, mensaje) {
    super(mensaje);
    this.status = status;
  }
}
export const falla = (status, mensaje) => new ErrorHttp(status, mensaje);

// Envuelve un manejador async de Express para que sus errores lleguen al middleware de errores.
export const asincrono = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
