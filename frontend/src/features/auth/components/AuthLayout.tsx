import { Link } from "react-router-dom";
import { BriefcaseBusiness, ShieldCheck, Sparkles } from "lucide-react";
import type { ReactNode } from "react";

const highlights = [
  { icon: Sparkles, text: "AI resume feedback and job matching" },
  { icon: BriefcaseBusiness, text: "One pipeline from application to offer" },
  { icon: ShieldCheck, text: "Role-aware, privacy-first by design" },
];

export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-slate-950 lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              "radial-gradient(circle at 20% 10%, rgba(99,102,241,0.35), transparent 45%), radial-gradient(circle at 80% 80%, rgba(56,189,248,0.18), transparent 40%)",
          }}
        />
        <Link to="/" className="relative flex items-center gap-2.5 text-white">
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-sm font-bold">
            CS
          </span>
          <span className="text-lg font-semibold tracking-tight">CareerSphere</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-bold leading-tight text-white">
            Build your career with clarity, not guesswork.
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            CareerSphere connects students, recruiters and administrators in one focused platform
            for resumes, opportunities and hiring decisions.
          </p>
          <ul className="mt-8 space-y-4">
            {highlights.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-sm text-slate-200">
                <span className="grid h-8 w-8 place-items-center rounded-md bg-white/10">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">© {new Date().getFullYear()} CareerSphere</p>
      </div>

      <div className="flex flex-col justify-center px-5 py-10 sm:px-10">
        <div className="mx-auto w-full max-w-md">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              CS
            </span>
            <span className="text-lg font-semibold tracking-tight">CareerSphere</span>
          </Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{subtitle}</p>
          <div className="mt-7">{children}</div>
          {footer ? <div className="mt-6 text-sm text-muted-foreground">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
