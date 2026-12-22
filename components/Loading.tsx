import { AuraOrb } from "./Aura";

export function Loading({
  title,
  detail,
  error,
  onRetry,
  onBack,
  backLabel = "Go back",
}: {
  title: string;
  detail: string;
  error?: string | null;
  onRetry?: () => void;
  onBack?: () => void;
  backLabel?: string;
}) {
  return (
    <main className="screen-enter mx-auto flex min-h-dvh w-full max-w-[460px] flex-col items-center justify-center gap-9 px-7 text-center">
      <AuraOrb state={error ? "idle" : "thinking"} className="!w-[min(46vw,190px)]" />
      {error ? (
        <div role="alert">
          <h1 className="font-serif text-[30px] leading-tight">That didn&rsquo;t work</h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[16px] leading-relaxed text-ink-soft">{error}</p>
          <div className="mt-7 flex flex-col items-center gap-2">
            {onRetry && (
              <button className="btn-primary" onClick={onRetry}>
                Try again
              </button>
            )}
            {onBack && (
              <button className="btn-quiet text-ink-soft" onClick={onBack}>
                {backLabel}
              </button>
            )}
          </div>
        </div>
      ) : (
        <div role="status">
          <h1 className="font-serif text-[30px] leading-tight">{title}</h1>
          <p className="mx-auto mt-3 max-w-[340px] text-[16px] leading-relaxed text-ink-soft">{detail}</p>
        </div>
      )}
    </main>
  );
}
