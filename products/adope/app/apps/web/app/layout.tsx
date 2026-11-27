import type { Metadata } from 'next';
import './globals.css';
import { SkipToMain } from '@/components/skip-to-main';
import { CodexIdeSidebar } from '@/components/codex-ide-sidebar';
import { NavigationAnnouncer } from '@/components/navigation-announcer';

export const metadata: Metadata = { title: 'Orbita Workspace | Desenvolvimento de software', description: 'Projetos, cards, agentes e execução de software na Orbita Workspace.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const forcedTheme = process.env.NEXT_PUBLIC_ORBIT_THEME;
  const development = process.env.NEXT_PUBLIC_ORBIT_ENV === 'development';
  // Browser extensions can add body attributes such as cz-shortcut-listen before hydration.
  return <html lang="pt-BR" data-orbit-product="workspace" data-theme={forcedTheme || undefined} data-theme-forced={forcedTheme ? 'true' : undefined}><body suppressHydrationWarning><SkipToMain/><NavigationAnnouncer productName="Orbita Workspace"/>{children}<CodexIdeSidebar/>{development&&<div aria-label="Ambiente Workspace, porta 3000" className="fixed bottom-3 right-3 z-[100] rounded-full border border-[#ff991f] bg-[#172b4d] px-3 py-1.5 text-[11px] font-bold tracking-wide text-white shadow-lg">WORKSPACE · 3000</div>}</body></html>;
}
