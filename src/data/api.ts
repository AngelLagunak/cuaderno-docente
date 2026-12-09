import type { RubricDef, RubricGrade } from '../core/model';

export interface CCourse { id: string; name: string; section: string }
export interface CStudent { userId: string; givenName: string; familyName: string; fullName: string; email: string }
export interface CWork { id: string; title: string; maxPoints: number | null; state: string; workType: string; dueDate: string }
export interface CGrades {
  maxPoints: number | null;
  rubric: RubricDef | null;
  rubricError: string;
  submissions: { userId: string; state: string; late: boolean; assignedGrade: number | null; draftGrade: number | null; rubricGrades: RubricGrade[] }[];
}

/**
 * fetch con un error comprensible. «Failed to fetch» con el Apps Script casi siempre es que la implementación no deja
 * entrar sin cuenta: la de «Entrar» (que se ejecuta como el usuario que accede) puesta como URL de conexión, o la de
 * la API cambiada a «usuario que accede».
 */
async function post(url: string, init: RequestInit): Promise<Response> {
  if (!navigator.onLine) throw new Error('Sin conexión a internet.');
  try { return await fetch(url, init); }
  catch {
    throw new Error('El Apps Script no responde a la app. Comprueba que esta URL es la de la implementación principal (Ejecutar como: Yo; Acceso: Cualquier usuario), no la de «Entrar». La de «Entrar» va en «Entrar desde otro dispositivo» y solo se abre en el navegador.');
  }
}

/** Dirección de la app (para que la página «Entrar» del Apps Script sepa adónde volver). */
export const appUrl = () => location.origin + import.meta.env.BASE_URL;

export interface Pong { pong: boolean; user: string; time: string; login?: string }

/**
 * Prueba una conexión sin guardarla. De paso le dice al Apps Script la dirección de la app y la de la API, que usa la
 * página «Entrar» para conectar otros dispositivos.
 */
export async function pingScript(url: string, token: string): Promise<Pong> {
  const r = await post(url.trim(), {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'ping', token: token.trim(), app: appUrl(), api: url.trim() }),
  });
  const txt = await r.text();
  let j: { ok: boolean; error?: string; data?: Pong };
  try { j = JSON.parse(txt); } catch { throw new Error(`Respuesta no válida del servidor (HTTP ${r.status}). ¿Es la URL que termina en /exec?`); }
  if (!j.ok || !j.data) throw new Error(j.error === '403' ? 'Token incorrecto.' : String(j.error ?? 'Error desconocido'));
  return j.data;
}

/** Llama al Apps Script. Lanza Error con el mensaje del servidor si falla. */
export async function callScript<T = unknown>(action: string, data: Record<string, unknown> = {}): Promise<T> {
  const url = (localStorage.getItem('scriptUrl') ?? '').trim();
  const token = (localStorage.getItem('scriptToken') ?? '').trim();
  if (!url || !token) throw new Error('Configura la URL y el token en la pestaña Conexión.');
  const r = await post(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, ...data }),
  });
  const txt = await r.text();
  let j: { ok: boolean; error?: string; data?: unknown };
  try { j = JSON.parse(txt); } catch { throw new Error(`Respuesta no válida del servidor (HTTP ${r.status}): ${txt.slice(0, 160) || 'vacía'}`); }
  if (!j.ok) throw new Error(j.error === '403' ? 'Token incorrecto (403).' : String(j.error ?? 'Error desconocido'));
  return j.data as T;
}
