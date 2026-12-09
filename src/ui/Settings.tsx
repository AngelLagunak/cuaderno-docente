import { useEffect, useState } from 'react';
import { callScript, pingScript } from '../data/api';
import { EXEC_RE, loginLink } from '../core/connect';
import { autoOn, exportAll, restoreBackup, syncNow, useSyncStatus } from '../data/sync';
import { parseBackup } from '../core/io';
import type { Backup } from '../core/io';

const get = (k: string) => localStorage.getItem(k) ?? '';


function SyncPanel() {
  const st = useSyncStatus();
  const [auto, setAuto] = useState(autoOn());
  const [msg, setMsg] = useState('');
  return (
    <div className="card">
      <b>Sincronización y copias en Drive</b>
      <p className="mute">Los datos se guardan en este dispositivo y se sincronizan con un archivo de tu Drive. Gana el cambio más reciente de cada registro.</p>
      <label><input type="checkbox" checked={auto} onChange={(e) => { setAuto(e.target.checked); localStorage.setItem('syncAuto', e.target.checked ? '1' : '0'); }} /> Sincronizar automáticamente (cada minuto, al volver la conexión y al salir)</label>
      <div className="row">
        <button className="on" onClick={() => syncNow()} disabled={st.state === 'syncing'}>Sincronizar ahora</button>
        <button onClick={async () => { setMsg('Copiando…'); try { const r = await callScript<{ name: string; kept: number }>('backup.run'); setMsg(`Copia ${r.name} (${r.kept} guardadas)`); } catch (e) { setMsg('Error: ' + (e as Error).message); } }}>Copia en Drive ahora</button>
      </div>
      <p className={st.state === 'error' ? 'warn' : 'mute'}>{st.state === 'ok' ? `Última sincronización: ${st.last ? new Date(st.last).toLocaleTimeString('es-ES') : ''}. ` : ''}{st.state === 'error' ? 'Error: ' : ''}{st.msg ?? ''} · {st.pending} cambios pendientes</p>
      {msg && <p className="mute">{msg}</p>}
    </div>
  );
}

const NAMES: Record<string, string> = { students: 'alumnos', grades: 'notas', activities: 'actividades', groups: 'grupos', subjects: 'asignaturas', nodes: 'elementos del currículo', attendance: 'registros de asistencia', sessions: 'sesiones', units: 'unidades', rubrics: 'rúbricas' };

/** Copia de seguridad en un archivo: descargar y restaurar (combinando o volviendo a ella). */
export function BackupPanel() {
  const last = Number(localStorage.getItem('lastBackup') || 0);
  const days = last ? Math.floor((Date.now() - last) / 86400000) : null;
  const [bk, setBk] = useState<{ name: string; data: Backup } | null>(null);
  const [mode, setMode] = useState<'merge' | 'replace'>('merge');
  const [msg, setMsg] = useState('');
  const [, force] = useState(0);
  const count = (t: string) => bk?.data.tables[t]?.filter((r) => !r.deleted).length ?? 0;

  async function pick(f?: File) {
    if (!f) return;
    setMsg('');
    try { setBk({ name: f.name, data: parseBackup(await f.text()) }); } catch (e) { setBk(null); setMsg((e as Error).message); }
  }
  async function run() {
    if (!bk) return;
    if (mode === 'replace' && !confirm('Todo volverá a como estaba en la copia y se borrará lo creado después (también en los demás dispositivos al sincronizar). ¿Continuar?')) return;
    const n = await restoreBackup(bk.data, mode);
    setBk(null);
    setMsg(n ? `Copia restaurada: ${n} registros.` : 'No había nada que restaurar: el dispositivo ya tenía lo de la copia o algo más reciente.');
  }
  return (
    <div className="card form">
      <b>Copia de seguridad en un archivo</b>
      <p className={days == null || days > 14 ? 'warn' : 'mute'}>
        {days == null ? 'Aún no has descargado ninguna copia en este dispositivo.' : `Última copia descargada: hace ${days === 0 ? 'menos de un día' : `${days} días`}.`} Guarda el archivo fuera del móvil (Drive, ordenador…).
      </p>
      <div className="row"><button className="on" onClick={async () => { await exportAll(); force((x) => x + 1); }}>Descargar copia</button></div>
      <label>Restaurar desde un archivo (copia descargada o «cuaderno-docente-db.json» de Drive)
        <input type="file" accept=".json,application/json" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </label>
      {bk && (
        <>
          <p className="mute">{bk.name}{bk.data.exportedAt ? ` · del ${new Date(bk.data.exportedAt).toLocaleString('es-ES')}` : ''}: {Object.keys(NAMES).map((t) => count(t) && `${count(t)} ${NAMES[t]}`).filter(Boolean).join(', ') || 'vacía'}.</p>
          <label><input type="radio" style={{ width: 'auto' }} checked={mode === 'merge'} onChange={() => setMode('merge')} /> Combinar: recupera lo que falte o sea más reciente en la copia; no se pierde nada de lo hecho después.</label>
          <label><input type="radio" style={{ width: 'auto' }} checked={mode === 'replace'} onChange={() => setMode('replace')} /> Volver a la copia: todo queda como en la copia y se borra lo creado después.</label>
          <div className="row"><button className="on" onClick={run}>Restaurar</button><button onClick={() => setBk(null)}>Cancelar</button></div>
        </>
      )}
      {msg && <p className="mute">{msg}</p>}
    </div>
  );
}

/** Entrar desde otros dispositivos con la cuenta de Google (implementación «Entrar» del Apps Script). */
function LoginPanel({ user, login, onLogin }: { user: string; login: string; onLogin: (u: string) => void }) {
  const [val, setVal] = useState(login);
  const [msg, setMsg] = useState('');
  useEffect(() => setVal(login), [login]);
  async function save() {
    const v = val.trim();
    if (v && !EXEC_RE.test(v)) return setMsg('Pega la URL de la implementación «Entrar» (empieza por https://script.google.com y termina en /exec).');
    if (v && v === get('scriptUrl')) return setMsg('Esa es la URL de la conexión principal. «Entrar» es otra implementación distinta: Implementar → Nueva implementación, ejecutando como «Usuario que accede».');
    try { await callScript('login.set', { login: v }); localStorage.setItem('loginUrl', v); onLogin(v); setMsg(v ? 'Guardado.' : 'Quitado.'); }
    catch (e) { setMsg('Error: ' + (e as Error).message); }
  }
  async function mail() {
    setMsg('Enviando…');
    try { const r = await callScript<{ to: string }>('login.mail'); setMsg(`Enviado a ${r.to}. Ábrelo en el otro dispositivo.`); }
    catch (e) { setMsg('Error: ' + (e as Error).message); }
  }
  return (
    <div className="card form">
      <b>Entrar desde otro dispositivo</b>
      <p className="mute">Conectado{user ? ` como ${user}` : ''}. Para usar el cuaderno en otro móvil u ordenador no hace falta copiar la URL ni el token: abre allí el enlace de «Entrar» y entra con tu cuenta de Google. Solo funciona con tu cuenta.</p>
      <label>Enlace de «Entrar» (implementación del Apps Script que se ejecuta como el usuario que accede)
        <input className="full" value={val} onChange={(e) => setVal(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" />
      </label>
      <div className="row">
        <button className="small" disabled={val.trim() === login} onClick={save}>Guardar</button>
        <button className="small on" disabled={!login} onClick={mail}>Enviarme el enlace por correo</button>
        {login && <a className="small linkbtn" href={loginLink(login, user)} target="_blank" rel="noopener noreferrer">Probar enlace</a>}
        {login && <button className="small" onClick={() => navigator.clipboard?.writeText(loginLink(login, user)).then(() => setMsg('Enlace copiado.'), () => setMsg('No se pudo copiar.'))}>Copiar enlace</button>}
      </div>
      {login && <p className="mute">«Probar enlace» abre la página de «Entrar»: debe saludarte con tu cuenta y mostrar «Abrir el cuaderno». Si dice que no está preparado, pulsa «Probar conexión» en la conexión manual y vuelve a probar.</p>}
      {!login && <p className="mute">Cómo crearlo (una vez): en el Apps Script, <b>Implementar → Nueva implementación → Aplicación web</b>, con «Ejecutar como: <b>usuario que accede</b>» y «Acceso: <b>cualquier usuario con cuenta de Google</b>». Copia su URL y pégala aquí.</p>}
      {msg && <p className="mute">{msg}</p>}
    </div>
  );
}

export function Settings() {
  const [url, setUrl] = useState(get('scriptUrl'));
  const [token, setToken] = useState(get('scriptToken'));
  const [online, setOnline] = useState(navigator.onLine);
  const [result, setResult] = useState('');
  const [user, setUser] = useState('');
  const [problem, setProblem] = useState('');
  const [login, setLogin] = useState(get('loginUrl'));
  const isOn = !!(get('scriptUrl') && get('scriptToken'));
  const enter = import.meta.env.VITE_LOGIN_URL || get('loginUrl');

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  async function check(u: string, t: string, quiet = false) {
    if (!quiet) setResult('Conectando…');
    try {
      const r = await pingScript(u, t);
      setUser(r.user); setProblem('');
      if (r.login !== undefined) { setLogin(r.login); localStorage.setItem('loginUrl', r.login); }
      if (!quiet) setResult(`Conectado con ${r.user}.`);
      return true;
    } catch (e) {
      if (!quiet) setResult('Error: ' + (e as Error).message);
      else setProblem((e as Error).message);
      return false;
    }
  }
  // Al abrir la pantalla ya conectado: quién es y si hay enlace de «Entrar» (de paso, el Apps Script guarda la dirección de la app).
  useEffect(() => { if (isOn && navigator.onLine) check(get('scriptUrl'), get('scriptToken'), true); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function connect() {
    if (await check(url, token)) { localStorage.setItem('scriptUrl', url.trim()); localStorage.setItem('scriptToken', token.trim()); }
  }

  return (
    <>
    <p className="mute">Conexión: {online ? '🟢 con conexión' : '🔴 sin conexión'}</p>
    {!isOn && (
      <div className="card form">
        <b>Conectar con tu Drive</b>
        {enter ? (
          <>
            <p className="mute">Entra con la cuenta de Google del cuaderno. Volverás aquí con tus datos.</p>
            <a className="btn on big" href={enter}>Entrar con Google</a>
          </>
        ) : (
          <p className="mute">¿Ya usas el cuaderno en otro dispositivo? Allí, en esta misma pantalla, pulsa «Enviarme el enlace por correo» y ábrelo aquí: entrarás con tu cuenta de Google. Si es la primera vez, sigue la «Conexión manual».</p>
        )}
      </div>
    )}
    {isOn && problem && <p className="card warn">La conexión de este dispositivo no funciona: {problem} Corrígela en «Conexión manual».</p>}
    {isOn && <LoginPanel user={user} login={login} onLogin={setLogin} />}
    <details className="card" open={(!isOn && !enter) || !!problem}>
      <summary><b>Conexión manual (URL y token)</b></summary>
      <label>URL del Apps Script
        <input className="full" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://script.google.com/macros/s/.../exec" />
      </label>
      <label>Token
        <input className="full" type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} />
      </label>
      <button onClick={connect}>Probar conexión</button>
      {result && <p className={result.startsWith('Error') ? 'warn' : 'mute'}>{result}</p>}
    </details>
    <SyncPanel />
    <BackupPanel />
    </>
  );
}
