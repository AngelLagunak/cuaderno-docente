import { describe, expect, it } from 'vitest';
import { EXEC_RE, loginLink, parseConnectHash } from './connect';

const url = 'https://script.google.com/macros/s/AKfycb' + 'x'.repeat(40) + '/exec';
const enc = (o: unknown) => btoa(JSON.stringify(o)).replace(/\+/g, '-').replace(/\//g, '_');

describe('conectar con el enlace de «Entrar»', () => {
  it('lee la URL y el token', () => {
    expect(parseConnectHash('#conectar=' + enc({ u: url, t: 'a'.repeat(64) }))).toEqual({ url, token: 'a'.repeat(64) });
    expect(parseConnectHash('#conectar=' + enc({ u: url, t: 'b'.repeat(64) }).replace(/=+$/, ''))?.token).toBe('b'.repeat(64));
  });
  it('rechaza lo que no sea una URL de Apps Script o un token válido', () => {
    expect(parseConnectHash('#conectar=' + enc({ u: 'https://otro.com/macros/s/x/exec', t: 'a'.repeat(64) }))).toBeNull();
    expect(parseConnectHash('#conectar=' + enc({ u: url, t: 'a b' }))).toBeNull();
    expect(parseConnectHash('#conectar=%%%')).toBeNull();
    expect(parseConnectHash('#otra')).toBeNull();
  });
  it('acepta las URL de cuentas de centro', () => {
    expect(EXEC_RE.test('https://script.google.com/a/macros/centro.es/s/AKfycb' + 'y'.repeat(40) + '/exec')).toBe(true);
  });
});

describe('enlace de «Entrar» con la cuenta', () => {
  it('añade la cuenta para no usar la principal del navegador', () => {
    expect(loginLink(url, 'profe@centro.es')).toBe(url + '?authuser=profe%40centro.es');
    expect(loginLink(url)).toBe(url);
  });
});
