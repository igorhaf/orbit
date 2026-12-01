'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LayoutDashboard, ShieldCheck, Sparkles } from 'lucide-react';
import { api, send, setSession, User } from '@/lib/api';

type LoginResult={user?:User;token?:string;mfa_required?:boolean;challenge_id?:string;email_hint?:string};
type SocialProvider={id:string;name:string};

export function AuthScreen({ onDone }: { onDone: (user: User) => void }) {
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [mfaChallengeId,setMfaChallengeId]=useState('');
  const [mfaCode,setMfaCode]=useState('');
  const [mfaEmailHint,setMfaEmailHint]=useState('');
  const [socialProviders,setSocialProviders]=useState<SocialProvider[]>([]);

  useEffect(()=>{let active=true;void api<{providers:SocialProvider[]}>('/auth/social/providers').then(result=>{if(active)setSocialProviders(result.providers)}).catch(()=>undefined);return()=>{active=false}},[]);

  async function submit(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{
      const data=await send<LoginResult>('/auth/login','POST',mfaChallengeId?{email,mfa_challenge_id:mfaChallengeId,mfa_code:mfaCode}:{email,password});
      if(data.mfa_required&&data.challenge_id){setMfaChallengeId(data.challenge_id);setMfaEmailHint(data.email_hint||email);setPassword('');return;}
      if(!data.user||!data.token)throw new Error('Não foi possível concluir a sessão.');
      setSession(data.token,data.user);onDone(data.user);
    }catch(cause){setError((cause as Error).message)}finally{setBusy(false)}
  }

  async function loginWith(provider:SocialProvider){
    setBusy(true);setError('');
    try{const result=await send<{url:string}>(`/auth/social/${encodeURIComponent(provider.id)}/start`,'POST',{});window.location.assign(result.url)}
    catch(cause){setError(cause instanceof Error?cause.message:'Não foi possível iniciar o login social.');setBusy(false)}
  }

  return <main aria-label="Login do Orbita Workspace" className="min-h-screen bg-[#eaf2ff] px-4 py-5 text-[#172b4d] sm:px-6 lg:py-8">
    <div className="mx-auto grid min-h-[calc(100svh-2.5rem)] w-full max-w-7xl gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(390px,460px)]">
      <section className="relative isolate flex flex-col justify-between overflow-hidden rounded-3xl bg-gradient-to-br from-[#0b3b78] via-[#0747a6] to-[#0c66e4] p-6 text-white sm:p-9 lg:p-11">
        <div aria-hidden="true" className="absolute -right-24 -top-28 -z-10 h-80 w-80 rounded-full border-[36px] border-white/10"/>
        <div>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="grid h-11 w-11 place-items-center rounded-xl bg-white text-[#0c66e4] shadow-sm"><LayoutDashboard size={24} strokeWidth={2.8}/></span>
            <div><p className="text-[11px] font-bold uppercase tracking-[.18em] text-blue-100">Orbita</p><p className="text-lg font-bold">Workspace</p></div>
          </div>
          <div className="mt-10 max-w-2xl sm:mt-14">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-bold tracking-wide"><Sparkles size={14}/> DESENVOLVIMENTO ORGANIZADO</div>
            <h1 className="mt-5 max-w-xl text-3xl font-bold leading-tight tracking-tight sm:text-4xl lg:text-[46px]">Organize demandas. Acompanhe o desenvolvimento.</h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-blue-50 sm:text-lg">Organize o trabalho nos quadros do Workspace. O Forge recebe e executa as demandas de desenvolvimento.</p>
          </div>

          <div aria-label="Fluxo de desenvolvimento Workspace e Forge" className="mt-8 grid items-center gap-3 rounded-2xl border border-white/20 bg-[#052e67]/35 p-4 sm:mt-10 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:p-5">
            <div className="rounded-xl bg-white p-4 text-[#172b4d] shadow-sm">
              <p className="text-[11px] font-bold uppercase tracking-wide text-[#0c66e4]">Workspace</p>
              <p className="mt-1 font-bold">Demandas e quadros</p>
              <div className="mt-3 flex flex-wrap gap-1.5">{['Core','Workspace','Forge'].map(board=><span key={board} className="rounded-full bg-[#e9f2ff] px-2 py-1 text-[10px] font-semibold text-[#0747a6]">{board}</span>)}</div>
            </div>
            <ArrowRight aria-hidden="true" size={20} className="mx-auto rotate-90 text-blue-100 sm:rotate-0"/>
            <div className="rounded-xl border border-white/20 bg-white/10 p-4">
              <p className="text-[11px] font-bold uppercase tracking-wide text-blue-100">Forge</p>
              <p className="mt-1 font-bold">Conciliação e execução</p>
              <p className="mt-2 text-xs leading-5 text-blue-50">Cada entrega fica ligada à sua demanda.</p>
            </div>
          </div>
        </div>

        <div className="mt-8 grid gap-3 text-sm sm:grid-cols-2 lg:mt-10">
          {['Demandas com histórico e revisão','Progresso acompanhado por execução'].map(item=><div key={item} className="flex items-center gap-2 text-blue-50"><CheckCircle2 size={17} className="shrink-0 text-[#9de6c8]"/>{item}</div>)}
        </div>
      </section>

      <section className="flex items-center justify-center rounded-3xl border border-[#dfe1e6] bg-white px-5 py-8 shadow-sm sm:px-9 lg:px-10">
        <div className="w-full max-w-[390px]">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-[#e9f2ff] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-[#0747a6]"><LayoutDashboard size={14}/> Ambiente Workspace</div>
          <h2 className="text-2xl font-bold tracking-tight">{mfaChallengeId?'Confirme seu acesso':'Entrar no Workspace'}</h2>
          <p className="mt-2 text-sm leading-6 text-[#626f86]">{mfaChallengeId?`Informe o código enviado para ${mfaEmailHint}.`:'Acesse seus quadros, demandas e histórico de desenvolvimento.'}</p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div><label htmlFor="workspace-email" className="mb-1 block text-sm font-semibold">E-mail</label><input id="workspace-email" required type="email" autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)} readOnly={Boolean(mfaChallengeId)} className="min-h-11 w-full rounded-lg border border-[#8590a2] px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4] read-only:bg-[#f1f2f4]"/></div>
            {!mfaChallengeId?<div>
              <label htmlFor="workspace-password" className="mb-1 block text-sm font-semibold">Senha</label>
              <div className="relative"><input id="workspace-password" required type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} placeholder="Sua senha" className="min-h-11 w-full rounded-lg border border-[#8590a2] py-2.5 pl-3 pr-12 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4]"/><button type="button" onClick={()=>setShowPassword(visible=>!visible)} aria-label={showPassword?'Ocultar senha':'Mostrar senha'} aria-controls="workspace-password" className="absolute inset-y-0 right-0 flex min-h-11 w-11 items-center justify-center rounded-r-lg text-[#626f86] hover:text-[#172b4d] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#0c66e4]">{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
            </div>:<div>
              <p className="mb-2 text-xs text-[#626f86]">A verificação em duas etapas está ativa. Enviamos um código para {mfaEmailHint}.</p>
              <label htmlFor="workspace-mfa-code" className="mb-1 block text-sm font-semibold">Código de acesso</label>
              <input id="workspace-mfa-code" autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={event=>setMfaCode(event.target.value.replace(/\D/g,'').slice(0,6))} className="min-h-11 w-full rounded-lg border border-[#8590a2] px-3 py-2.5 text-sm tracking-[.3em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4]"/>
            </div>}
            {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{error}</p>}
            <button disabled={busy||(Boolean(mfaChallengeId)&&mfaCode.length!==6)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#0c66e4] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0055cc] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0c66e4] disabled:cursor-not-allowed disabled:opacity-50">{busy?'Aguarde...':mfaChallengeId?'Confirmar código e entrar':'Entrar'}<ArrowRight size={16}/></button>
          </form>

          {!mfaChallengeId&&socialProviders.length>0&&<div className="mt-5 border-t border-[#dfe1e6] pt-4"><p className="mb-3 text-center text-xs text-[#626f86]">Ou entre com</p><div className="grid gap-2">{socialProviders.map(provider=><button key={provider.id} type="button" disabled={busy} onClick={()=>void loginWith(provider)} className="min-h-11 rounded-lg border border-[#dfe1e6] bg-white px-3 text-sm font-semibold text-[#172b4d] hover:bg-[#f7f8fa] disabled:opacity-50">{provider.name}</button>)}</div></div>}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">{!mfaChallengeId?<Link href="/auth/recover" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#0c66e4] hover:underline">Esqueci minha senha</Link>:<button type="button" onClick={()=>{setMfaChallengeId('');setMfaCode('');setMfaEmailHint('');setError('')}} className="inline-flex min-h-11 items-center text-sm font-semibold text-[#0c66e4] hover:underline">Voltar ao login</button>}{mfaChallengeId&&<ShieldCheck size={18} aria-hidden="true" className="text-[#0c66e4]"/>}</div>
          <p className="mt-5 border-t border-[#dfe1e6] pt-4 text-center text-xs text-[#626f86]">Desenvolvimento solicitado no Workspace é executado pelo Forge.</p>
        </div>
      </section>
    </div>
  </main>;
}
