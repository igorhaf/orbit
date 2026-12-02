import Link from 'next/link';

export default function NotFound() {
  return <main className="adope-public editorial">
    <span className="eyebrow">ADOPE / 404</span>
    <h1>Vamos encontrar outro caminho?</h1>
    <p>Esta página não foi encontrada.</p>
    <Link className="button" href="/">Voltar ao início <span aria-hidden="true">→</span></Link>
  </main>;
}
