"use client";
import type {ReactNode} from 'react';
import {AppHeader} from '@/components/orbit-shell-ui';
import type {User} from '@/lib/api-contract';
export {accessInput,accessButton,accessPanel} from '@/lib/access-styles';
export function AccessShell({user,title,children,embedded=false}:{user:User|null;title:string;children:ReactNode;embedded?:boolean}){if(embedded)return <section className="min-w-0 space-y-4"><h2 className="text-lg font-bold">{title}</h2>{children}</section>;return <div className="min-h-screen bg-[#f7f8fa] text-[#172b4d]"><AppHeader user={user}/><main className="w-full min-w-0 space-y-5 p-4 sm:p-7"><div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-bold">{title}</h1>{user?.is_root&&<span className="rounded-full bg-[#e9f2ff] px-4 py-2 text-sm font-semibold text-[#0c66e4]">ROOT · acesso total</span>}</div>{children}</main></div>}
