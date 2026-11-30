import { redirect } from 'next/navigation';

/** Gastro retires the generic group screen; ROOT administers Units/Branches in the product flow. */
export default function WorkspacesPage() {
  redirect('/');
}
