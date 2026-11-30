type OrbitLoadingStateProps = {
  label?: string;
};

export function OrbitLoadingState({ label = 'Carregando a plataforma…' }: OrbitLoadingStateProps) {
  return (
    <main
      aria-busy="true"
      className="grid min-h-[100dvh] place-items-center px-6"
      style={{ backgroundColor: 'var(--orbit-surface)', color: 'var(--orbit-text)' }}
    >
      <div role="status" aria-live="polite" className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 motion-reduce:animate-none"
          style={{ borderColor: 'var(--orbit-border)', borderTopColor: 'var(--orbit-accent)' }}
        />
        <span className="text-sm font-medium">{label}</span>
      </div>
    </main>
  );
}
