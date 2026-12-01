'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Code2, Eye, EyeOff } from 'lucide-react';
import { api, send, setSession, User } from '@/lib/api';
import { useBranding } from '@/components/branding';

type LoginResult={user?:User;token?:string;mfa_required?:boolean;challenge_id?:string;email_hint?:string};
type SocialProvider={id:string;name:string};

export function AuthScreen({ onDone }: { onDone: (user: User) => void }) {
  const brand=useBranding();
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [mfaCode,setMfaCode]=useState('');
  const [mfaChallenge,setMfaChallenge]=useState<{id:string;hint:string}|null>(null);
  const [providers,setProviders]=useState<SocialProvider[]>([]);
  const [showPassword,setShowPassword]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');

  useEffect(()=>{let active=true;void api<{providers:SocialProvider[]}>('/auth/social/providers').then(result=>{if(active)setProviders(result.providers)}).catch(()=>undefined);return()=>{active=false}},[]);

  async function submit(event:React.FormEvent){
    event.preventDefault();setBusy(true);setError('');
    try{
      const data=await send<LoginResult>('/auth/login','POST',mfaChallenge?{email,mfa_challenge_id:mfaChallenge.id,mfa_code:mfaCode}:{email,password});
      if(data.mfa_required&&data.challenge_id){setMfaChallenge({id:data.challenge_id,hint:data.email_hint||email});setMfaCode('');return;}
      if(!data.user||!data.token)throw new Error('A API não retornou uma sessão válida.');
      setSession(data.token,data.user);onDone(data.user);
    }catch(cause){setError((cause as Error).message)}finally{setBusy(false)}
  }

  async function socialLogin(provider:string){
    setBusy(true);setError('');
    try{const result=await send<{url:string}>('/auth/social/'+encodeURIComponent(provider)+'/start','POST',{});window.location.assign(result.url)}
    catch(cause){setError((cause as Error).message);setBusy(false)}
  }

  return <main aria-labelledby="forge-login-title" className="grid min-h-screen place-items-center bg-[#f7f8fa] px-4 py-8 text-[#172b4d]">
    <div className="w-full max-w-[420px]">
      <header className="mb-6 flex items-center gap-3">
        <span aria-hidden="true" className="grid h-10 w-10 place-items-center rounded-lg bg-[#b54708] text-white"><Code2 size={21}/></span>
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[.16em] text-[#913e0a]">FORGE</p>
          <p className="truncate text-lg font-bold">{brand.app_name}</p>
        </div>
      </header>

      <section className="rounded-2xl border border-[#dfe1e6] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6 border-l-4 border-[#b54708] bg-[#fdf2e6] px-4 py-3">
          <p className="text-xs font-bold uppercase tracking-wide text-[#913e0a]">Bancada de engenharia</p>
          <p className="mt-1 text-sm text-[#44546f]">Desenvolvimento, integração e compatibilidade da plataforma.</p>
        </div>

        <h1 id="forge-login-title" className="text-2xl font-bold tracking-tight">{mfaChallenge?'Confirme seu acesso':'Entrar no Forge'}</h1>
        <p className="mt-1 text-sm text-[#626f86]">{mfaChallenge?`Informe o código enviado para ${mfaChallenge.hint}.`:'Acesse sua conta para continuar.'}</p>

        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="forge-email" className="mb-1 block text-sm font-semibold">E-mail</label>
            <input id="forge-email" required type="email" autoComplete="username" value={email} onChange={event=>setEmail(event.target.value)} readOnly={Boolean(mfaChallenge)} className="min-h-11 w-full rounded-lg border border-[#8590a2] px-3 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b54708] read-only:bg-[#f1f2f4]"/>
          </div>
          {mfaChallenge?<div>
            <label htmlFor="forge-mfa-code" className="mb-1 block text-sm font-semibold">Código de acesso</label>
            <input id="forge-mfa-code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={event=>setMfaCode(event.target.value.replace(/\D/g,'').slice(0,6))} className="min-h-11 w-full rounded-lg border border-[#8590a2] px-3 text-sm tracking-[.3em] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b54708]"/>
          </div>:<div>
            <label htmlFor="forge-password" className="mb-1 block text-sm font-semibold">Senha</label>
            <div className="relative">
              <input id="forge-password" required type={showPassword?'text':'password'} autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} placeholder="Sua senha" className="min-h-11 w-full rounded-lg border border-[#8590a2] py-2.5 pl-3 pr-12 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b54708]"/>
              <button type="button" onClick={()=>setShowPassword(visible=>!visible)} aria-label={showPassword?'Ocultar senha':'Mostrar senha'} aria-controls="forge-password" className="absolute inset-y-0 right-0 flex min-h-11 w-11 items-center justify-center rounded-r-lg text-[#626f86] hover:text-[#172b4d] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#b54708]">{showPassword?<EyeOff size={18}/>:<Eye size={18}/>}</button>
            </div>
          </div>}
          {error&&<p role="alert" className="rounded-lg bg-[#ffebe6] px-3 py-2 text-sm text-[#ae2a19]">{error}</p>}
          <button disabled={busy||Boolean(mfaChallenge&&mfaCode.length!==6)} className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#b54708] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#913e0a] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b54708] disabled:cursor-not-allowed disabled:opacity-60">{busy?'Aguarde...':mfaChallenge?'Confirmar código':'Entrar'}<ArrowRight size={16}/></button>
        </form>

        {mfaChallenge?<button type="button" onClick={()=>{setMfaChallenge(null);setMfaCode('')}} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#913e0a] hover:underline">Voltar ao login</button>:<>
          <Link href="/auth/recover" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-[#913e0a] hover:underline">Esqueci minha senha</Link>
          {providers.length>0&&<div className="mt-4 border-t border-[#dfe1e6] pt-4"><p className="mb-3 text-center text-xs text-[#626f86]">ou entre com</p><div className="grid gap-2">{providers.map(provider=><button key={provider.id} type="button" disabled={busy} onClick={()=>void socialLogin(provider.id)} className="min-h-11 rounded-lg border border-[#dfe1e6] px-3 text-sm font-semibold hover:bg-[#f7f8fa] disabled:opacity-60">Continuar com {provider.name}</button>)}</div></div>}
        </>}
      </section>
      <p className="mt-4 text-center text-xs text-[#626f86]">Acesso ao ambiente Forge da Orbita.</p>
    </div>
  </main>;
}
