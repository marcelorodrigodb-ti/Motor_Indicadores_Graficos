// Direcciones del equipo para armar enlaces que funcionen desde otros PC de la red.
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { PUERTO, HOST, LOCAL, HTTPS, RAIZ } from './config.js';

// Adaptadores virtuales (Docker, WSL, VMware, VirtualBox, Hyper-V, VPN): no sirven para que otro PC llegue aquí.
const VIRTUAL = /vethernet|wsl|docker|vmware|virtualbox|vbox|hyper-v|loopback|pseudo|tailscale|zerotier|bluetooth/i;
const esPrivada = (ip) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);

export function direcciones() {
  const lista = [];
  for (const [nombre, ifs] of Object.entries(os.networkInterfaces())) {
    for (const i of ifs || []) {
      if (i.family !== 'IPv4' || i.internal || i.address.startsWith('169.254.')) continue;
      lista.push({ ip: i.address, adaptador: nombre, virtual: VIRTUAL.test(nombre) });
    }
  }
  // Primero las reales y privadas: la primera es la que se copia por defecto.
  lista.sort((a, b) => (a.virtual - b.virtual) || (esPrivada(b.ip) - esPrivada(a.ip)));
  return lista;
}

export const infoRed = () => ({
  puerto: PUERTO,
  https: HTTPS,
  nombre: os.hostname(),
  // Con HOST=127.0.0.1 solo se puede entrar desde este mismo PC.
  abierto: !LOCAL,
  host: HOST,
  direcciones: direcciones(),
});

// Nombre y versión del sistema (salen de package.json: cambian solos con cada versión).
let identidad = { nombre: 'Motor Gráfico', version: '' };
try { identidad = { nombre: 'Motor Gráfico', version: JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8')).version || '' }; } catch { /* sin package.json */ }
export const versionSistema = () => identidad;
