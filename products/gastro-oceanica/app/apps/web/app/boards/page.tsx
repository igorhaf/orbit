import { redirect } from 'next/navigation';

/** Gastro Oceânica uses clinical records and agenda workflows, not Orbita boards. */
export default function GastroBoardsDisabledPage() {
  redirect('/');
}
