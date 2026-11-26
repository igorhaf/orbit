'use client';
import { OrbitLoadingState } from '@/components/orbit-loading-state';
import { useEffect, useState } from 'react';
import { api, User, clearSession, getToken, getUser, setUser } from '@/lib/api';
import { AppHeader } from '@/components/ui';
import { AuthScreen } from '@/components/auth-screen';
import { useHydrated } from '@/lib/use-hydrated';
import { GastroOperationsOverview } from '@/components/gastro-operations-overview';

export default function Home() {
  const [user,setCurrentUser]=useState<User|null>(null);
  const ready=useHydrated();
  useEffect(() => {
    const cached=getUser();
    if (getToken() && cached) {
      api<User>('/auth/me').then(account => {setCurrentUser(account);setUser(account);}).catch(() => {clearSession();setCurrentUser(null);});
    }
    const onAccount=()=>{if(!getToken())setCurrentUser(null)};
    window.addEventListener('account:changed',onAccount);
    return()=>{window.removeEventListener('account:changed',onAccount)};
  },[]);
  if (!ready) return <OrbitLoadingState />;
  if (!user) return <AuthScreen onDone={account => {setCurrentUser(account);}}/>;
  return <div className="flex min-h-screen flex-col bg-[#f7f8fa]"><AppHeader user={user} boards={[]}/><main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-7 sm:px-7 lg:px-9">
    <div className="mb-7"><p className="mb-1 text-xs font-bold uppercase tracking-[.12em] text-[#52716f]">GASTRO OCEÂNICA</p><h1 className="text-[27px] font-bold tracking-tight sm:text-[31px]">Prontuário e atendimento</h1><p className="mt-1 text-sm text-[#52666a]">Histórico, antecedentes protegidos, agenda e cadastros vinculados à jornada da pessoa atendida.</p></div>
    <GastroOperationsOverview user={user}/>
  </main></div>;
}
