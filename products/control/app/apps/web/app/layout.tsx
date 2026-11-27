import type { Metadata } from 'next';
import './globals.css';
import { SkipToMain } from '@/components/skip-to-main';
import { NavigationAnnouncer } from '@/components/navigation-announcer';

export const metadata: Metadata = { title: 'Orbita Control | Operação da plataforma', description: 'Disponibilidade dos ambientes, monitoramento RAG, economia de IA e pipeline da Orbita.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const forcedTheme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  const development = process.env.NEXT_PUBLIC_ORBIT_ENV === 'development';
  // Browser extensions can add body attributes such as cz-shortcut-listen before hydration.
  return <html lang="pt-BR" data-orbit-product="control" data-theme={forcedTheme || undefined} data-theme-forced={forcedTheme ? 'true' : undefined}><body suppressHydrationWarning><SkipToMain/><NavigationAnnouncer productName="Orbita Control"/>{children}{development&&<div aria-label="Ambiente Orbita Control, porta 3013" className="fixed bottom-3 right-3 z-[100] rounded-full border border-[#ff991f] bg-[#172b4d] px-3 py-1.5 text-[11px] font-bold tracking-wide text-white shadow-lg">CONTROL · 3013</div>}</body></html>;
}
