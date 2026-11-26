'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { api, getToken } from '@/lib/api';

export type GastroUnit = { id: string; name: string; is_matrix: boolean; is_enabled: boolean; board_count?: number };
export type GastroUnitsContextValue = { units: GastroUnit[]; activeUnitCount: number; showUnitSelector: boolean; soleActiveUnitId: string | null; ready: boolean; accessDenied: boolean; refresh: () => Promise<void> };
const UnitsContext = createContext<GastroUnitsContextValue>({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, ready: false, accessDenied: false, refresh: async () => undefined });

export function GastroUnitsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Omit<GastroUnitsContextValue, 'refresh'>>({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, ready: false, accessDenied: false });
  const refresh = async () => {
    if (!getToken()) return;
    try {
      const result = await api<Omit<GastroUnitsContextValue, 'refresh' | 'ready' | 'accessDenied'>>('/units/context');
      setData({ ...result, ready: true, accessDenied: false });
    } catch (reason) {
      if ((reason as Error & { status?: number }).status !== 403) throw reason;
      setData({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, ready: true, accessDenied: true });
    }
  };
  useEffect(() => {
    const load = () => { void refresh().catch(() => undefined); };
    load();
    window.addEventListener('account:changed', load);
    window.addEventListener('storage', load);
    return () => { window.removeEventListener('account:changed', load); window.removeEventListener('storage', load); };
  }, []);
  const value = useMemo(() => ({ ...data, refresh }), [data]);
  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export function useGastroUnits() { return useContext(UnitsContext); }
