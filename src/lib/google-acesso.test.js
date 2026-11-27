import { describe, expect, test, mock, beforeEach } from 'bun:test';

let user;
let perfil;
let saved;
let authListener;
let writes;
const storage = new Map();
const api = {
 auth: {
  getUser: async () => ({ data: { user }, error: user ? null : new Error('missing session') }),
  onAuthStateChange: (fn) => { authListener = fn; return { data: { subscription: { unsubscribe() {} } } }; },
 },
 from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: perfil, error: null }), single: async () => ({ data: saved, error: null }) }) }),
  upsert: async (row) => { writes.push(row); saved = row; return { error: null }; },
 }),
};
mock.module('@/integrations/supabase/client', () => ({ supabase: api }));
const { aguardarUsuarioAutenticado, prepararPerfilAcesso } = await import('./google-acesso');

beforeEach(() => {
 user = { id: 'test-user', email: 'test@example.com', user_metadata: { full_name: 'Teste Google' } };
 perfil = null;
 saved = null;
 writes = [];
 storage.clear();
 globalThis.window = { sessionStorage: { getItem: (key) => storage.get(key) ?? null, removeItem: (key) => storage.delete(key) } };
});

describe('Google access', () => {
 test('waits for a delayed authenticated session', async () => {
  const authenticated = user;
  user = null;
  const pending = aguardarUsuarioAutenticado(500);
  setTimeout(() => { user = authenticated; authListener('SIGNED_IN'); }, 30);
  expect((await pending).id).toBe('test-user');
 });
 test('preserves an existing caregiver account even from family login', async () => {
  perfil = { tipo: 'cuidadora' };
  storage.set('cuideja:google:tipo', 'familia');
  expect(await prepararPerfilAcesso('familia')).toBe('cuidadora');
  expect(writes.length).toBe(0);
  expect(storage.has('cuideja:google:tipo')).toBe(false);
 });
 test('creates the selected family profile with no verification granted', async () => {
  storage.set('cuideja:google:tipo', 'familia');
  expect(await prepararPerfilAcesso('cuidadora')).toBe('familia');
  expect(writes).toEqual([{ id: 'test-user', tipo: 'familia', nome: 'Teste Google', email: 'test@example.com', verificado: false, status_verificacao: 'pendente' }]);
 });
 test('does not navigate with an unconfirmed session', async () => {
  user = null;
  await expect(aguardarUsuarioAutenticado(20)).rejects.toThrow('não confirmou');
  expect(writes.length).toBe(0);
 });
});
