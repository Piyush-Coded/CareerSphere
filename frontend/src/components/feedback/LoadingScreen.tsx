import { Loader2 } from "lucide-react";

export function LoadingScreen({ label = "Loading your workspace…" }: { label?: string }) {
  return (
    <div
      className="grid min-h-screen place-items-center bg-background px-6"
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
          CS
        </span>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          {label}
        </div>
      </div>
    </div>
  );
}
