import { parseConnectHash } from '../core/connect';
import { pingScript } from './api';

/**
 * Al volver de la página «Entrar» del Apps Script, la dirección trae la conexión (`#conectar=…`). Se quita de la
 * barra de direcciones enseguida, se comprueba con el servidor y se pide confirmación antes de guardarla: así un
 * enlace ajeno no puede conectar el cuaderno a otro Drive sin que se vea a qué cuenta.
 */
export async function takeConnectLink(): Promise<string | null> {
  if (!location.hash.startsWith('#conectar=')) return null;
  const c = parseConnectHash(location.hash);
  history.replaceState(null, '', location.pathname + location.search);
  if (!c) return 'El enlace de conexión no es válido. Vuelve a entrar con Google.';
  let user: string;
  try { user = (await pingScript(c.url, c.token)).user; } catch (e) { return 'No se pudo conectar: ' + (e as Error).message; }
  const cur = localStorage.getItem('scriptUrl');
  const change = cur && cur !== c.url ? '\n\nEste dispositivo estaba conectado a otro Drive: se cambiará.' : '';
  if (!confirm(`¿Conectar este dispositivo con el cuaderno de ${user}?${change}`)) return 'Conexión cancelada.';
  localStorage.setItem('scriptUrl', c.url);
  localStorage.setItem('scriptToken', c.token);
  return `Conectado con ${user}. Se están trayendo tus datos.`;
}
