import { Link } from "react-router-dom";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-context";

const benefits = [
  "AI-assisted resume analysis and improvement suggestions",
  "Personalised job recommendations and skill-gap plans",
  "Transparent application tracking from applied to hired",
  "Recruiter pipelines with structured interview preparation",
];

export function LandingPage() {
  const { status, user } = useAuth();
  const dashboard = user ? (user.role === "admin" ? "/admin" : user.role === "recruiter" ? "/recruiter" : "/student") : "/login";

  return (
    <div>
      <section className="relative overflow-hidden border-b border-border bg-card">
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 15% 20%, rgba(99,102,241,0.12), transparent 40%), radial-gradient(circle at 85% 10%, rgba(14,165,233,0.10), transparent 35%)",
          }}
        />
        <div className="container relative grid gap-10 py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-24">
          <div className="max-w-2xl">
            <span className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
              Career development, connected
            </span>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Your career journey, <span className="text-primary">one clear platform.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground">
              CareerSphere brings student profiles, resumes, job discovery, applications and
              recruiter pipelines together — with practical AI guidance at every step.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {status === "authenticated" ? (
                <Button asChild size="lg">
                  <Link to={dashboard}>
                    Go to dashboard <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
              ) : (
                <>
                  <Button asChild size="lg">
                    <Link to="/register/student">
                      Start as a student <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button asChild size="lg" variant="outline">
                    <Link to="/register/recruiter">I&apos;m hiring</Link>
                  </Button>
                </>
              )}
            </div>
            <p className="mt-4 text-xs text-muted-foreground">
              Already registered?{" "}
              <Link to="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </div>

          <div className="surface p-6">
            <p className="text-sm font-semibold">What you get</p>
            <ul className="mt-4 space-y-3">
              {benefits.map((item) => (
                <li key={item} className="flex items-start gap-3 text-sm text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="why-careersphere" className="container py-16">
        <div className="grid gap-6 md:grid-cols-3">
          {[
            {
              title: "For students",
              text: "Build a complete profile, manage resumes, discover relevant roles and understand exactly where your skills stand.",
            },
            {
              title: "For recruiters",
              text: "Publish roles, review structured applications, move candidates through a consistent pipeline and track hiring activity.",
            },
            {
              title: "For administrators",
              text: "Monitor platform health, manage accounts and keep the ecosystem trustworthy with auditable actions.",
            },
          ].map((item) => (
            <div key={item.title} className="surface p-6">
              <h2 className="text-base font-semibold">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
