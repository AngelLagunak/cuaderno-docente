/** URL de una aplicación web de Apps Script (también la de cuentas de centro: /a/macros/dominio/…). */
export const EXEC_RE = /^https:\/\/script\.google\.com\/(a\/macros\/[A-Za-z0-9.-]+\/|macros\/)s\/[A-Za-z0-9_-]{20,120}\/exec$/;
const TOKEN_RE = /^[A-Za-z0-9]{20,200}$/;

/**
 * Conexión que trae la página «Entrar» del Apps Script en el fragmento de la dirección (`#conectar=…`, en base64 para
 * URL con `{ u, t }`). Devuelve null si no hay o si no es válida.
 */
export function parseConnectHash(hash: string): { url: string; token: string } | null {
  const m = /^#?conectar=([A-Za-z0-9_=-]+)$/.exec(hash);
  if (!m) return null;
  try {
    const b64 = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const j = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    const url = String(j?.u ?? ''), token = String(j?.t ?? '');
    return EXEC_RE.test(url) && TOKEN_RE.test(token) ? { url, token } : null;
  } catch {
    return null;
  }
}

/**
 * Enlace de «Entrar» con la cuenta indicada (`authuser`): si el navegador tiene varias cuentas de Google abiertas,
 * Apps Script usaría la principal y daría «No se puede abrir el archivo».
 */
export function loginLink(login: string, email?: string): string {
  if (!login || !email) return login;
  const u = new URL(login);
  u.searchParams.set('authuser', email);
  return u.toString();
}
