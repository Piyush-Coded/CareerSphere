import {
  ArrowRight,
  BriefcaseBusiness,
  Compass,
  Eye,
  GraduationCap,
  HeartHandshake,
  Lock,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";

const principles = [
  {
    icon: Compass,
    title: "Clarity over noise",
    text: "Every screen should answer a specific question: what is my next step, what changed, and what needs my attention?",
  },
  {
    icon: Eye,
    title: "Honesty over polish",
    text: "We describe capabilities that exist. We do not invent usage numbers, customer logos, testimonials or outcomes.",
  },
  {
    icon: Lock,
    title: "Security by default",
    text: "Short-lived access tokens, scoped refresh cookies and server-side role checks are part of the baseline, not add-ons.",
  },
  {
    icon: HeartHandshake,
    title: "People decide",
    text: "AI can summarise, score and suggest. It does not reject candidates, submit applications or change records on its own.",
  },
];

const audiences = [
  {
    icon: GraduationCap,
    title: "Students",
    text: "A place to build a credible profile, keep resumes organised and understand how their skills map to real opportunities.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Recruiters",
    text: "A structured workspace for company details, published roles, applicant review and a consistent hiring pipeline.",
  },
  {
    icon: ShieldCheck,
    title: "Administrators",
    text: "Operational oversight for accounts, company verification, job moderation and platform health.",
  },
];

export function AboutPage() {
  return (
    <div>
      <PageHero
        eyebrow="About CareerSphere"
        title={
          <>
            A career platform built on <span className="text-primary">visible progress.</span>
          </>
        }
        description="CareerSphere exists to make the path between learning and earning more legible — for the student applying, the recruiter reviewing and the administrator keeping the platform trustworthy."
      >
        <div className="mx-auto grid max-w-4xl gap-4 sm:grid-cols-3">
          {[
            { icon: Target, label: "One connected workflow" },
            { icon: Sparkles, label: "Practical AI guidance" },
            { icon: Users, label: "Three focused roles" },
          ].map((item) => (
            <div key={item.label} className="surface flex items-center gap-3 p-4">
              <span className="grid h-9 w-9 place-items-center rounded-md bg-primary/10 text-primary">
                <item.icon className="h-4 w-4" aria-hidden />
              </span>
              <span className="text-sm font-medium">{item.label}</span>
            </div>
          ))}
        </div>
      </PageHero>

      <section className="container py-16 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:items-start">
          <div>
            <SectionHeading
              eyebrow="Why it exists"
              title="Career tools are fragmented"
              description="Profiles live in one place, resumes in another, applications in an inbox, and feedback in a conversation that is easy to forget."
              align="left"
            />
            <div className="mt-6 space-y-4 text-sm leading-relaxed text-muted-foreground">
              <p>
                That fragmentation creates avoidable friction. Students lose track of what they
                applied to and why. Recruiters rebuild context for every candidate. Administrators
                struggle to see whether the platform is healthy or trustworthy.
              </p>
              <p>
                CareerSphere takes a narrower approach: connect the core objects — profiles,
                resumes, jobs, applications and interviews — and make each transition explicit. The
                result is a product that is easier to reason about and easier to operate.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {principles.map((principle) => (
              <div key={principle.title} className="surface p-5">
                <span className="grid h-9 w-9 place-items-center rounded-md bg-primary/10 text-primary">
                  <principle.icon className="h-4 w-4" aria-hidden />
                </span>
                <h3 className="mt-3 text-sm font-semibold">{principle.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                  {principle.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container py-16 lg:py-20">
          <SectionHeading
            eyebrow="Who it serves"
            title="Three roles, one shared source of truth"
            description="Each role sees a focused workspace backed by the same data model and permission rules."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {audiences.map((audience) => (
              <div
                key={audience.title}
                className="rounded-lg border border-border bg-background p-6"
              >
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <audience.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold">{audience.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {audience.text}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-[1fr_1fr]">
          <div className="surface p-7">
            <h2 className="text-xl font-bold tracking-tight">What CareerSphere is</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <li>
                A working full-stack application with real authentication and role-based access.
              </li>
              <li>A structured job and application workflow with recorded status history.</li>
              <li>A set of AI-assisted tools that explain their reasoning.</li>
              <li>An operable platform with administrative oversight.</li>
            </ul>
          </div>
          <div className="surface p-7">
            <h2 className="text-xl font-bold tracking-tight">What it is not</h2>
            <ul className="mt-4 space-y-3 text-sm leading-relaxed text-muted-foreground">
              <li>Not a source of invented statistics, logos, testimonials or partnerships.</li>
              <li>Not an automated hiring decision maker.</li>
              <li>
                Not a replacement for a candidate&apos;s own judgement or a recruiter&apos;s review.
              </li>
              <li>Not a promise of employment outcomes.</li>
            </ul>
          </div>
        </div>
      </section>

      <section className="container pb-16">
        <div className="surface flex flex-col gap-6 p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight">Explore the product for your role</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Start with the student experience, the recruiter workspace, or review the full feature
              breakdown.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild>
              <Link to="/register/student">
                Student signup <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/features">Browse features</Link>
            </Button>
          </div>
        </div>
      </section>

      <CTASection
        title="Start with a profile, not a promise."
        description="Create an account and use the real product — the same one described across this site."
        primaryLabel="Create a student account"
        secondaryLabel="Create a recruiter account"
        secondaryTo="/register/recruiter"
      />
    </div>
  );
}
