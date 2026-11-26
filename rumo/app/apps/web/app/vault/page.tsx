import { redirect } from 'next/navigation';
import VaultPage from '@/plugins/vault/VaultPage';

export default function VaultRoute() {
  if (process.env.NEXT_PUBLIC_ORBIT_PRODUCT === 'gastro-oceanica') redirect('/notebooks');
  return <VaultPage />;
}
