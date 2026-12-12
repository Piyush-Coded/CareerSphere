import { Link } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  FileText,
  GraduationCap,
  LineChart,
  MessageSquareText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";
import { FeatureCard, StepCard } from "@/components/public/FeatureCard";
import { useAuth } from "@/features/auth/auth-context";

const pipeline = ["Applied", "Screening", "Interview", "Offer"];

export function HomePage() {
  const { status, user } = useAuth();
  const dashboard = user
    ? user.role === "admin"
      ? "/admin"
      : user.role === "recruiter"
        ? "/recruiter"
        : "/student"
    : "/login";

  return (
    <div>
      <PageHero
        eyebrow="AI-powered career development"
        title={
          <>
            From first application to final offer,{" "}
            <span className="text-primary">move with clarity.</span>
          </>
        }
        description="CareerSphere brings profiles, resumes, job discovery, applications and recruiter pipelines into one focused platform — with practical AI guidance that helps people make better career decisions."
        actions={
          status === "authenticated" ? (
            <>
              <Button asChild size="lg">
                <Link to={dashboard}>
                  Go to dashboard <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link to="/features">Explore features</Link>
              </Button>
            </>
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
          )
        }
      >
        <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="surface p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Application pipeline</p>
                <p className="text-xs text-muted-foreground">
                  A consistent view of where every application stands.
                </p>
              </div>
              <Badge variant="success">Live status</Badge>
            </div>
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {pipeline.map((stage, index) => (
                <div key={stage} className="rounded-md border border-border bg-background p-3">
                  <div className="flex items-center gap-2">
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <span className="text-xs font-medium">{stage}</span>
                  </div>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${100 - index * 18}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <Bell className="h-3.5 w-3.5" aria-hidden />
              Status changes and interview updates stay visible in notifications.
            </div>
          </div>

          <div className="surface p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" aria-hidden />
              <p className="text-sm font-semibold">Resume intelligence</p>
            </div>
            <ul className="mt-4 space-y-3 text-sm">
              {[
                "Overall and ATS readiness scoring",
                "Keyword match against a target job",
                "Specific strengths and improvement areas",
                "Actionable rewrite suggestions",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-muted-foreground">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
              AI suggestions are guidance, not decisions. You stay in control of every application.
            </p>
          </div>
        </div>
      </PageHero>

      <section className="border-b border-border bg-background">
        <div className="container py-16 lg:py-20">
          <SectionHeading
            eyebrow="One platform, three perspectives"
            title="Built for every side of hiring"
            description="Each role gets a focused workspace backed by the same secure data model."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: GraduationCap,
                title: "Students",
                points: [
                  "Professional profile and resume library",
                  "Personalised job recommendations",
                  "Application and interview tracking",
                ],
              },
              {
                icon: BriefcaseBusiness,
                title: "Recruiters",
                points: [
                  "Company and job management",
                  "Structured applicant pipelines",
                  "Recruitment analytics scoped to your roles",
                ],
              },
              {
                icon: ShieldCheck,
                title: "Administrators",
                points: [
                  "Platform statistics and account management",
                  "Company verification and job moderation",
                  "Audit-ready operational visibility",
                ],
              },
            ].map((role) => (
              <div key={role.title} className="surface p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <role.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold">{role.title}</h3>
                <ul className="mt-3 space-y-2.5">
                  {role.points.map((point) => (
                    <li
                      key={point}
                      className="flex items-start gap-2.5 text-sm text-muted-foreground"
                    >
                      <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <SectionHeading
          eyebrow="Capabilities"
          title="Everything needed to run a cleaner job search"
          description="No scattered spreadsheets, no guessing whether a resume fits, no lost application context."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: FileText,
              title: "Resume management",
              text: "Upload PDF, DOCX, TXT or MD resumes with secure private storage, parsing and a primary resume selection.",
            },
            {
              icon: Sparkles,
              title: "AI resume evaluation",
              text: "Score a resume against a specific opportunity with strengths, gaps and concrete improvement suggestions.",
            },
            {
              icon: Target,
              title: "Recommendations",
              text: "Surface relevant published roles using skills and profile signals, with matched and missing skill context.",
            },
            {
              icon: LineChart,
              title: "Skill-gap plans",
              text: "See what a target role requires, how ready you are, and a focused learning plan for the gaps that matter.",
            },
            {
              icon: MessageSquareText,
              title: "Interview preparation",
              text: "Generate role-focused practice questions, answer with structure, and review scored feedback.",
            },
            {
              icon: Search,
              title: "Job discovery",
              text: "Search and filter published jobs by location, work mode, employment type, experience level and skills.",
            },
            {
              icon: Send,
              title: "Application tracking",
              text: "Follow every application through a consistent pipeline with event history and status notifications.",
            },
            {
              icon: BarChart3,
              title: "Recruitment analytics",
              text: "Understand pipeline health, unique applicants and top-performing roles within your own hiring scope.",
            },
            {
              icon: Users,
              title: "Administration",
              text: "Manage users, verify companies, moderate jobs and monitor platform activity from one workspace.",
            },
          ].map((feature) => (
            <FeatureCard key={feature.title} {...feature} />
          ))}
        </div>
        <div className="mt-8 text-center">
          <Button asChild variant="outline">
            <Link to="/features">
              See the full feature breakdown <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container py-16 lg:py-20">
          <SectionHeading
            eyebrow="How it works"
            title="A clear path from profile to progress"
            description="Simple, deliberate steps that keep the process transparent."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            <StepCard
              step={1}
              title="Build a real profile"
              description="Add your headline, education, experience and skills. Upload a resume and see how complete your profile is."
            />
            <StepCard
              step={2}
              title="Discover and apply"
              description="Search published roles, review recommendations, check skill fit, and apply with the right resume."
            />
            <StepCard
              step={3}
              title="Track and improve"
              description="Follow status changes, prepare for interviews, and use resume and skill feedback to strengthen the next application."
            />
          </div>
          <div className="mt-8 text-center">
            <Button asChild variant="outline">
              <Link to="/how-it-works">
                Walk through each role <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="surface flex flex-col p-7">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">
              For students
            </span>
            <h2 className="mt-2 text-xl font-bold tracking-tight">
              Make every application more intentional.
            </h2>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
              Keep your profile current, understand how your resume reads, and focus on roles where
              your skills already have a foundation.
            </p>
            <Button asChild className="mt-5 self-start">
              <Link to="/for-students">Explore the student experience</Link>
            </Button>
          </div>
          <div className="surface flex flex-col p-7">
            <span className="text-xs font-semibold uppercase tracking-widest text-primary">
              For recruiters
            </span>
            <h2 className="mt-2 text-xl font-bold tracking-tight">
              Run a pipeline that stays understandable.
            </h2>
            <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
              Publish roles, review structured applications, move candidates through defined
              transitions and see where your hiring attention is needed.
            </p>
            <Button asChild className="mt-5 self-start">
              <Link to="/for-recruiters">Explore the recruiter workspace</Link>
            </Button>
          </div>
        </div>
      </section>

      <CTASection
        title="Start with a profile, not a guess."
        description="Create a free student or recruiter account and use CareerSphere against real opportunities and real pipelines."
      />
    </div>
  );
}
