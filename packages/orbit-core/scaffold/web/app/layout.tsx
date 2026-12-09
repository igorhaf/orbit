import type { ReactNode } from 'react';
import './globals.css';
export const metadata = { title: 'Orbita' };
export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="pt-BR"><body><header><strong>Orbita</strong></header><main>{children}</main></body></html>;
}
