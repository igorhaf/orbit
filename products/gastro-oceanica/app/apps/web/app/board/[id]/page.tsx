import { redirect } from 'next/navigation';

/** Direct board URLs are disabled for the Gastro Oceânica product. */
export default function GastroBoardDisabledPage() {
  redirect('/');
}
