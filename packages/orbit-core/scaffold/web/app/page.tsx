'use client';
import { useState } from 'react';
type Plugin = { id: string; version: string; dependencies: string[] };
type Role = { id: string; name: string };
type Principal = { root: boolean; simulation: null | { role: Role; persona: { name: string }; message: string; records: { id: string; title: string; description: string }[] } };
export default function Home() {
  const [token, setToken] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [principal, setPrincipal] = useState<Principal | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);
  const [role, setRole] = useState('');
  const [plugins, setPlugins] = useState<Plugin[] | null>(null);
  const [error, setError] = useState('');
  async function request(path: string, session: string, simulated = '', options: RequestInit = {}) {
    return fetch(`/api${path}`, { ...options, cache: 'no-store', headers: { ...options.headers, Authorization: `Bearer ${session}`, ...(simulated ? { 'X-Orbit-Simulated-Role': simulated } : {}) } });
  }
  async function refresh(session: string, simulated = '') {
    const me = await request('/auth/me', session, simulated);
    if (!me.ok) throw new Error();
    const current: Principal = await me.json();
    const registry = await request('/plugins', session, simulated);
    setPrincipal(current); setPlugins(registry.ok ? await registry.json() : null);
  }
  async function signIn(event: React.FormEvent) {
    event.preventDefault(); setError('');
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
      if (!response.ok) throw new Error();
      const session: string = (await response.json()).token;
      await refresh(session);
      const available = await request('/access/roles', session);
      setRoles(available.ok ? await available.json() : []); setToken(session); setPassword('');
    } catch { setPassword(''); setError('Não foi possível entrar. Confira suas credenciais.'); }
  }
  async function selectRole(value: string) {
    setError('');
    try { await refresh(token, value); setRole(value); } catch { setError('Não foi possível carregar o perfil.'); }
  }
  async function signOut() {
    try { await request('/auth/logout', token, '', { method: 'POST' }); } catch { /* The local session is still discarded. */ } finally { setToken(''); setPrincipal(null); setRoles([]); setRole(''); setPlugins(null); }
  }
  if (!token) return <section className="login"><h1>Entrar na Orbita</h1><form onSubmit={signIn}><label>Email<input type="email" required autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} /></label><label>Senha<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} /></label><button>Entrar</button></form>{error && <p role="alert">{error}</p>}</section>;
  return <section><div className="heading"><h1>Início</h1><button onClick={signOut}>Sair</button></div>{error && <p role="alert">{error}</p>}{principal?.root && <label className="profile">Perfil de demonstração<select value={role} onChange={e => void selectRole(e.target.value)}><option value="">ROOT</option>{roles.map(r => <option value={r.id} key={r.id}>{r.name}</option>)}</select></label>}{principal?.simulation && <details><summary>Contexto de demonstração</summary><p>{principal.simulation.message}</p><p>{principal.simulation.persona.name}</p><ul>{principal.simulation.records.map(record => <li key={record.id}><strong>{record.title}</strong> · {record.description}</li>)}</ul></details>}<h2>Composição do produto</h2><p>Metadados registrados; este host não executa ações de plugins.</p>{plugins === null ? <p>Composição indisponível para este perfil.</p> : plugins.length ? <ul>{plugins.map(p => <li key={p.id}>{p.id} · {p.version}{p.dependencies.length ? ` · depende de ${p.dependencies.join(', ')}` : ''}</li>)}</ul> : <p>Nenhum plugin registrado.</p>}</section>;
}
