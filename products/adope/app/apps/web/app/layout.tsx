import type { Metadata } from 'next';
import './globals.css';
import './adope-public.css';
import './adope-article.css';
import { SkipToMain } from '@/components/skip-to-main';
import { NavigationAnnouncer } from '@/components/navigation-announcer';

export const metadata: Metadata = { title: 'ADOPE — Doulas de Pernambuco', description: 'Associação de Doulas de Pernambuco: formação profissional, representação das doulas e compromisso com o parto respeitoso.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const forcedTheme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  const development = process.env.NEXT_PUBLIC_ORBIT_ENV === 'development';
  // Browser extensions can add body attributes such as cz-shortcut-listen before hydration.
  return <html lang="pt-BR" data-orbit-product="adope" data-theme={forcedTheme || undefined} data-theme-forced={forcedTheme ? 'true' : undefined}><body suppressHydrationWarning><SkipToMain/><NavigationAnnouncer productName="Adope"/>{children}{development&&<div aria-label="Ambiente Adope, porta 3014" className="fixed bottom-3 right-3 z-[100] rounded-full border border-[#ff991f] bg-[#172b4d] px-3 py-1.5 text-[11px] font-bold tracking-wide text-white shadow-lg">ADOPE · 3014</div>}</body></html>;
}
