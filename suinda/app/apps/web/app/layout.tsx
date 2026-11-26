import type { Metadata } from 'next';
import './globals.css';
import { BrandAwareNavigationAnnouncer, BrandProvider } from '@/components/branding';
import { SkipToMain } from '@/components/skip-to-main';

export const metadata: Metadata = { title: 'Suindá | Aprendizagem e gestão acadêmica', description: 'Aprendizagem, docência e gestão acadêmica em uma plataforma Orbita contextualizada para educação.', icons: { icon: '/brand-suinda.svg' } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const forcedTheme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  const initialTheme = forcedTheme || 'dark';
  const development = process.env.NEXT_PUBLIC_ORBIT_ENV === 'development';
  const developmentPort = process.env.NEXT_PUBLIC_ORBIT_PORT || '3003';
  // Browser extensions can add body attributes such as cz-shortcut-listen before hydration.
  return <html lang="pt-BR" data-orbit-product="suinda" data-theme={initialTheme} data-theme-forced={forcedTheme ? 'true' : undefined}><body suppressHydrationWarning><BrandProvider><SkipToMain/><BrandAwareNavigationAnnouncer/>{children}</BrandProvider>{development&&<div aria-label={`Ambiente Suindá, porta ${developmentPort}`} className="fixed bottom-3 right-3 z-[100] rounded-full border border-[#ff991f] bg-[#172b4d] px-3 py-1.5 text-[11px] font-bold tracking-wide text-white shadow-lg">SUINDÁ · {developmentPort}</div>}</body></html>;
}
