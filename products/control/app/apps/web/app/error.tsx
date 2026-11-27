'use client';

type OrbitRouteErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function ErrorBoundary({ reset }: OrbitRouteErrorProps) {
  return (
    <main
      role="alert"
      aria-labelledby="orbit-route-error-title"
      className="grid min-h-[100dvh] place-items-center px-6 py-10"
      style={{ backgroundColor: 'var(--orbit-surface)', color: 'var(--orbit-text)' }}
    >
      <section
        className="w-full max-w-lg rounded-xl border p-6 shadow-sm sm:p-8"
        style={{ backgroundColor: 'var(--orbit-surface-raised)', borderColor: 'var(--orbit-border)' }}
      >
        <h1 id="orbit-route-error-title" className="text-xl font-bold">Não foi possível abrir esta página</h1>
        <p className="mt-2 text-sm opacity-80">Ocorreu um erro ao carregar o conteúdo. Você pode tentar novamente.</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-lg border px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2"
          style={{ backgroundColor: 'var(--orbit-surface)', borderColor: 'var(--orbit-border)', color: 'var(--orbit-text)' }}
        >
          Tentar novamente
        </button>
      </section>
    </main>
  );
}
