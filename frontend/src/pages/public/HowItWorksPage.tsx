import {
  ArrowRight,
  Bell,
  BriefcaseBusiness,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  FileText,
  GraduationCap,
  Lock,
  MessageSquareText,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StepCard } from "@/components/public/FeatureCard";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";

const studentSteps = [
  {
    icon: UserRound,
    title: "Create your profile",
    text: "Add your headline, education, experience, skills and links. The profile completeness score shows what is still missing.",
  },
  {
    icon: FileText,
    title: "Upload a resume",
    text: "Choose a PDF, DOCX, TXT or MD file. Mark one resume as primary so applications start from a deliberate choice.",
  },
  {
    icon: Search,
    title: "Find relevant roles",
    text: "Search published jobs and review recommendations based on your skills, with matched and missing skills made explicit.",
  },
  {
    icon: Send,
    title: "Apply with context",
    text: "Submit an application with the right resume and an optional cover letter, then follow every status change in one place.",
  },
];

const recruiterSteps = [
  {
    icon: BriefcaseBusiness,
    title: "Set up your company",
    text: "Create a company profile once, then attach each opportunity to it for consistent branding and context.",
  },
  {
    icon: ClipboardCheck,
    title: "Publish a role",
    text: "Draft the job description, requirements, location, compensation and required skills, then publish when ready.",
  },
  {
    icon: Users,
    title: "Review applicants",
    text: "Open each application with the student's profile context, selected resume and cover letter in one view.",
  },
  {
    icon: Bell,
    title: "Move the pipeline",
    text: "Advance candidates through defined stages. Each transition is recorded, and the applicant is notified.",
  },
];

const transparency = [
  {
    icon: Lock,
    title: "Sessions stay short-lived",
    text: "Access tokens live in memory only. Refresh happens through an HttpOnly cookie scoped to the authentication routes.",
  },
  {
    icon: ShieldCheck,
    title: "Permissions belong to the API",
    text: "Route guards improve the experience, but the backend is the authority for every role and object-level check.",
  },
  {
    icon: FileSearch,
    title: "AI is guidance",
    text: "Resume scoring, recommendations and interview feedback are inputs to your judgement — never automatic decisions.",
  },
];

function Journey({
  eyebrow,
  title,
  description,
  icon: Icon,
  steps,
  tone,
}: {
  eyebrow: string;
  title: string;
  description: string;
  icon: typeof GraduationCap;
  steps: { icon: typeof UserRound; title: string; text: string }[];
  tone: "student" | "recruiter";
}) {
  return (
    <section className="container py-16 lg:py-20">
      <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:items-start">
        <div className="lg:sticky lg:top-24">
          <span
            className={
              tone === "student"
                ? "grid h-12 w-12 place-items-center rounded-xl bg-primary/10 text-primary"
                : "grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600"
            }
          >
            <Icon className="h-6 w-6" aria-hidden />
          </span>
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-primary">
            {eyebrow}
          </p>
          <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">{title}</h2>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{description}</p>
          <Button asChild className="mt-6" variant={tone === "student" ? "default" : "outline"}>
            <Link to={tone === "student" ? "/register/student" : "/register/recruiter"}>
              {tone === "student" ? "Start as a student" : "Start as a recruiter"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {steps.map((step, index) => (
            <StepCard
              key={step.title}
              step={index + 1}
              title={step.title}
              description={step.text}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export function HowItWorksPage() {
  return (
    <div>
      <PageHero
        eyebrow="How it works"
        title={
          <>
            A transparent process, <span className="text-primary">from start to offer.</span>
          </>
        }
        description="CareerSphere keeps each step visible: what you added, what you applied to, and what happened next. Here is the actual workflow for each role."
      />

      <div className="border-y border-border bg-card">
        <Journey
          eyebrow="Student journey"
          title="Build, discover, apply, follow through."
          description="The student workflow is designed to keep decisions deliberate and progress visible."
          icon={GraduationCap}
          tone="student"
          steps={studentSteps}
        />
      </div>

      <Journey
        eyebrow="Recruiter journey"
        title="Publish, review, decide, communicate."
        description="Recruiters work from a defined pipeline rather than an inbox of disconnected messages."
        icon={BriefcaseBusiness}
        tone="recruiter"
        steps={recruiterSteps}
      />

      <section className="border-y border-border bg-card">
        <div className="container py-16 lg:py-20">
          <SectionHeading
            eyebrow="Supporting the workflow"
            title="Practical AI, applied where it helps"
            description="AI features are scoped to specific decisions and explain their reasoning instead of producing opaque verdicts."
          />
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Sparkles,
                title: "Resume evaluation",
                text: "An overall score with ATS, keyword, completeness and impact components, plus written strengths and suggestions.",
              },
              {
                icon: Target,
                title: "Skill-gap analysis",
                text: "Matched, weak and missing skills for a target role, with a learning plan and estimated effort.",
              },
              {
                icon: MessageSquareText,
                title: "Interview preparation",
                text: "Role-focused questions by category and difficulty, followed by scored feedback on your answers.",
              },
            ].map((item) => (
              <div key={item.title} className="surface p-6">
                <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <SectionHeading
          eyebrow="How we keep it trustworthy"
          title="Decisions stay with people"
          description="Security and role enforcement are part of the workflow, not an afterthought."
        />
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {transparency.map((item) => (
            <div
              key={item.title}
              className="flex gap-4 rounded-lg border border-border bg-card p-5"
            >
              <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
                <item.icon className="h-4 w-4" aria-hidden />
              </span>
              <div>
                <h3 className="text-sm font-semibold">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
        <ul className="mt-8 grid gap-3 text-sm text-muted-foreground sm:grid-cols-3">
          {[
            "No hidden application steps",
            "No invented profile data",
            "No automated hiring decisions",
          ].map((item) => (
            <li key={item} className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
              {item}
            </li>
          ))}
        </ul>
      </section>

      <CTASection
        title="See the workflow with your own account."
        description="Create a student or recruiter account and walk through the same steps described above against the live application."
        primaryLabel="Create a student account"
        secondaryLabel="Create a recruiter account"
        secondaryTo="/register/recruiter"
      />
    </div>
  );
}
