'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { send } from '@/lib/api-client';
import { setSession } from '@/lib/session';
import type { User } from '@/lib/api-contract';
import { confirmSocialLoginMfa, parseSocialLoginFragment } from '@/lib/social-login-flow';
import { BrandMark, BrandName } from '@/components/branding';

type Pending={challengeId:string;email:string;hint:string};
export default function SocialLoginCallback(){
  const router=useRouter();
  const [pending,setPending]=useState<Pending|null>(null);
  const [code,setCode]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  useEffect(()=>{let active=true;queueMicrotask(()=>{if(!active)return;const result=parseSocialLoginFragment<User>(window.location.hash);window.history.replaceState(null,'',window.location.pathname);if(result.error){setError('Não foi possível concluir o login social. Tente novamente ou entre com e-mail e senha.');return}if(result.mfaRequired){if(!result.challengeId||!result.email){setError('O provedor não retornou os dados de confirmação.');return}setPending({challengeId:result.challengeId,email:result.email,hint:result.emailHint||result.email});return}try{if(!result.token||!result.user)throw new Error();setSession(result.token,result.user);router.replace('/')}catch{setError('A resposta do provedor está incompleta. Entre novamente.')}});return()=>{active=false}},[router]);
  async function confirm(event:React.FormEvent){event.preventDefault();if(!pending||busy)return;setBusy(true);setError('');try{const result=await confirmSocialLoginMfa<User>(send,pending.email,pending.challengeId,code);setSession(result.token,result.user);router.replace('/')}catch(reason){setError((reason as Error).message)}finally{setBusy(false)}}
  return <main className="flex min-h-screen items-center justify-center bg-[#f8f9fb] px-4"><section className="w-full max-w-md rounded-xl bg-white p-6 shadow-[0_8px_32px_#091e421a] sm:p-9"><div className="mb-5 flex items-center justify-center gap-3 text-lg font-bold text-[#172b4d]"><BrandMark className="h-9 w-9"/><BrandName/></div><h1 className="text-xl font-bold text-[#172b4d]">{pending?'Confirme seu acesso':'Entrando com login social'}</h1>{pending?<><p className="mt-2 text-sm text-[#626f86]">Digite o código enviado para {pending.hint}.</p><form onSubmit={confirm} className="mt-5 grid gap-4"><label className="text-sm font-semibold">Código de seis dígitos<input required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={event=>setCode(event.target.value.replace(/\D/g,'').slice(0,6))} className="mt-1 min-h-11 w-full rounded border border-[#8590a2] px-3 tracking-[.3em]"/></label><button disabled={busy||code.length!==6} className="min-h-11 rounded bg-[#0c66e4] px-4 text-sm font-semibold text-white disabled:opacity-60">{busy?'Aguarde…':'Confirmar código'}</button></form></>:!error&&<p className="mt-2 text-sm text-[#626f86]">Aguarde enquanto validamos sua conta.</p>}{error&&<p role="alert" className="mt-4 rounded bg-[#ffebe6] p-3 text-sm text-[#ae2a19]">{error}</p>}{error&&<button onClick={()=>router.replace('/')} className="mt-4 min-h-11 text-sm font-semibold text-[#0c66e4]">Voltar para entrar</button>}<p className="mt-6 border-t border-[#dfe1e6] pt-4 text-xs text-[#626f86]">{/* Deliberately avoid exposing OAuth response details in the UI. */}Conexão protegida por OpenID Connect.</p></section></main>
}
