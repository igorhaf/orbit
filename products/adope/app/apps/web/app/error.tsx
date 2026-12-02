'use client';

type RouteError = Error & { digest?: string };

export default function ErrorPage({ reset }: { error: RouteError; reset: () => void }) {
  return <main role="alert" className="adope-public editorial">
    <h1>Uma pausa no caminho.</h1>
    <p>Não foi possível abrir esta página.</p>
    <button className="button" onClick={reset}>Tentar novamente</button>
  </main>;
}
