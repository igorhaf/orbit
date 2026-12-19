'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '@/lib/api-client';
import { getProfileSimulation, getToken } from '@/lib/session';

export type GastroUnit = { id: string; name: string; is_matrix: boolean; is_enabled: boolean; board_count?: number; patient_count?: number; professional_count?: number };
export type GastroUnitsContextValue = { units: GastroUnit[]; activeUnitCount: number; showUnitSelector: boolean; soleActiveUnitId: string | null; selectedUnitId: string | null; selectUnit: (unitId: string | null) => void; ready: boolean; accessDenied: boolean; errorMessage: string | null; refresh: () => Promise<void> };
const UnitsContext = createContext<GastroUnitsContextValue>({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, selectedUnitId: null, selectUnit: () => undefined, ready: false, accessDenied: false, errorMessage: null, refresh: async () => undefined });

export function GastroUnitsProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<Omit<GastroUnitsContextValue, 'refresh' | 'selectedUnitId' | 'selectUnit'>>({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, ready: false, accessDenied: false, errorMessage: null });
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);
  const refresh = useCallback(async () => {
    if (!getToken()) return;
    try {
      const result = await api<Omit<GastroUnitsContextValue, 'refresh' | 'selectedUnitId' | 'selectUnit' | 'ready' | 'accessDenied' | 'errorMessage'>>('/units/context');
      const units = result.units.filter(unit => unit.is_enabled);
      setData({ ...result, units, showUnitSelector: units.length > 1, soleActiveUnitId: units.length === 1 ? units[0].id : null, ready: true, accessDenied: false, errorMessage: null });
      setSelectedUnitId(current => current && units.some(unit => unit.id === current) ? current : units.length === 1 ? units[0].id : null);
    } catch (reason) {
      const status = (reason as Error & { status?: number }).status;
      const errorMessage = status === 409 && getProfileSimulation()
        ? 'A consulta de registros não está disponível durante a simulação de perfil. Encerre a simulação para acessar os dados reais do Gastro.'
        : status === 403
          ? 'Este perfil não tem acesso a uma unidade Gastro ativa.'
          : 'Não foi possível carregar as unidades autorizadas. Confira sua sessão, as permissões e a disponibilidade dos plugins e tente novamente.';
      setData({ units: [], activeUnitCount: 0, showUnitSelector: false, soleActiveUnitId: null, ready: true, accessDenied: true, errorMessage });
      setSelectedUnitId(null);
    }
  }, []);
  const selectUnit = useCallback((unitId: string | null) => {
    if (unitId !== null && !data.units.some(unit => unit.id === unitId && unit.is_enabled)) return;
    setSelectedUnitId(unitId);
  }, [data.units]);
  useEffect(() => {
    const load = () => { void refresh().catch(() => undefined); };
    load();
    window.addEventListener('account:changed', load);
    window.addEventListener('storage', load);
    window.addEventListener('orbit:profile-simulation-changed', load);
    return () => { window.removeEventListener('account:changed', load); window.removeEventListener('storage', load); window.removeEventListener('orbit:profile-simulation-changed', load); };
  }, [refresh]);
  const value = useMemo(() => ({ ...data, selectedUnitId, selectUnit, refresh }), [data, selectedUnitId, selectUnit, refresh]);
  return <UnitsContext.Provider value={value}>{children}</UnitsContext.Provider>;
}

export function useGastroUnits() { return useContext(UnitsContext); }
