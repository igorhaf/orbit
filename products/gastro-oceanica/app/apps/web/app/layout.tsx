import type { Metadata } from 'next';
import './globals.css';
import { SkipToMain } from '@/components/skip-to-main';
import { BrandAwareNavigationAnnouncer, BrandProvider } from '@/components/branding';
import { GastroUnitsProvider } from '@/components/gastro-units';
import { GastroGlobalSidebar } from '@/components/gastro-global-sidebar';

export const metadata: Metadata = { title: 'Gastro Oceânica | Gestão clínica', description: 'Gestão clínica com fluxos claros, dados sintéticos e controle por perfil.', icons: { icon: '/brand-gastro-oceanica.svg' } };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const forcedTheme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  const development = process.env.NEXT_PUBLIC_ORBIT_ENV === 'development';
  // Browser extensions can add body attributes such as cz-shortcut-listen before hydration.
  return <html lang="pt-BR" data-orbit-product="gastro-oceanica" data-theme={forcedTheme || undefined} data-theme-forced={forcedTheme ? 'true' : undefined}><body suppressHydrationWarning><BrandProvider><GastroUnitsProvider><SkipToMain/><BrandAwareNavigationAnnouncer/><GastroGlobalSidebar/>{children}</GastroUnitsProvider></BrandProvider>{development&&<div aria-label="Ambiente Gastro Oceânica, porta 3011" className="fixed bottom-3 right-3 z-[100] rounded-full border border-[#ff991f] bg-[#172b4d] px-3 py-1.5 text-[11px] font-bold tracking-wide text-white shadow-lg">GASTRO OCEÂNICA · 3011</div>}</body></html>;
}
