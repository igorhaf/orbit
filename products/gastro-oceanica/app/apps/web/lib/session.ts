import type {User} from './api-contract';

export const PROFILE_SIMULATION_STORAGE_KEY = 'orbit_profile_simulation';
export function getProfileSimulation(){if(typeof window==='undefined')return '';return localStorage.getItem(PROFILE_SIMULATION_STORAGE_KEY)||''}
export function setProfileSimulation(roleId:string|null){if(typeof window==='undefined')return;if(roleId)localStorage.setItem(PROFILE_SIMULATION_STORAGE_KEY,roleId);else localStorage.removeItem(PROFILE_SIMULATION_STORAGE_KEY);window.dispatchEvent(new Event('orbit:profile-simulation-changed'))}
export function orbitApiHeaders():Record<string,string>{const token=getToken(),roleId=getProfileSimulation();return {...(token?{Authorization:'Bearer '+token}:{}),...(roleId?{'X-Orbit-Profile-Simulation':roleId}:{})}}
export function orbitSocketAuth(){const token=getToken(),profileSimulation=getProfileSimulation();return {...(token?{token}:{}),...(profileSimulation?{profileSimulation}:{})}}
export const getToken = () => typeof window === 'undefined' ? null : localStorage.getItem('orbit_token');
export function profileSimulationHeaders():Record<string,string>{const roleId=getProfileSimulation();return roleId?{'X-Orbit-Profile-Simulation':roleId}:{}}
export function profileSimulationSocketAuth(){return orbitSocketAuth()}
export function watchOrbitProfileSimulation<T extends {auth:unknown;disconnect:()=>unknown;connect:()=>unknown}>(socket:T){const refresh=()=>{socket.disconnect();socket.auth=orbitSocketAuth() as T['auth'];socket.connect()};window.addEventListener('orbit:profile-simulation-changed',refresh);return()=>window.removeEventListener('orbit:profile-simulation-changed',refresh)}
export const setSession = (token: string, user: User) => {
  setProfileSimulation(null);
  localStorage.setItem('orbit_token', token);
  localStorage.setItem('orbit_user', JSON.stringify(user));
  applyTheme(user.preferences?.theme || 'light');
  document.documentElement.dataset.compactCards = String(Boolean(user.preferences?.compactCards));
  window.dispatchEvent(new Event('account:changed'));
};
export const clearSession = () => {
  setProfileSimulation(null);
  localStorage.removeItem('orbit_token');
  localStorage.removeItem('orbit_user');
  applyTheme('light');
  document.documentElement.dataset.compactCards = 'false';
  window.dispatchEvent(new Event('account:changed'));
};
export const getUser = (): User | null => {
  if (typeof window === 'undefined') return null;
  try { return JSON.parse(localStorage.getItem('orbit_user') || 'null'); }
  catch { return null; }
};
export const setUser = (user: User) => {
  localStorage.setItem('orbit_user', JSON.stringify(user));
  applyTheme(user.preferences?.theme || 'light');
  document.documentElement.dataset.compactCards = String(Boolean(user.preferences?.compactCards));
  window.dispatchEvent(new Event('account:changed'));
};
export const applyTheme = (theme: 'light' | 'dark' | 'terroso') => {
  if (typeof document === 'undefined') return;
  if (process.env.NEXT_PUBLIC_ORBIT_THEME) document.documentElement.dataset.theme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  else document.documentElement.dataset.theme = theme;
};
