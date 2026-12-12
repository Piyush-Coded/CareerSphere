import {
  ArrowRight,
  Bell,
  BookOpenCheck,
  CheckCircle2,
  FileText,
  GraduationCap,
  LineChart,
  Search,
  Send,
  Sparkles,
  Target,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";

const outcomes = [
  {
    icon: Sparkles,
    title: "Know how your resume reads",
    text: "See an overall evaluation with ATS, keyword, completeness and impact scores — plus concrete suggestions you can act on.",
  },
  {
    icon: Target,
    title: "Understand skill fit",
    text: "For any target role, see which skills you already match, which need work, and which are missing entirely.",
  },
  {
    icon: Search,
    title: "Spend time on relevant roles",
    text: "Recommendations use your skills and profile signals so your search starts from a smaller, more relevant set.",
  },
  {
    icon: Send,
    title: "Never lose application context",
    text: "Every application keeps its resume, cover letter and full status history in one place.",
  },
];

const workflow = [
  {
    title: "Complete your profile",
    text: "Add education, experience, skills and links. A completeness score keeps the profile honest and useful.",
    icon: GraduationCap,
  },
  {
    title: "Keep resumes organised",
    text: "Upload several versions, choose one as primary, and download your own files whenever you need them.",
    icon: FileText,
  },
  {
    title: "Prepare before applying",
    text: "Run a resume evaluation and a skill-gap analysis for the role so you know what to emphasise.",
    icon: BookOpenCheck,
  },
  {
    title: "Apply and follow through",
    text: "Track status changes and notifications, and practice interviews for the roles that progress.",
    icon: Bell,
  },
];

export function ForStudentsPage() {
  return (
    <div>
      <PageHero
        eyebrow="For students"
        title={
          <>
            Present yourself clearly. <span className="text-primary">Apply with intent.</span>
          </>
        }
        description="CareerSphere gives you a structured profile, a real resume workflow and honest feedback on where you stand — so you can focus on opportunities that fit instead of applying blindly."
        actions={
          <>
            <Button asChild size="lg">
              <Link to="/register/student">
                Create your free account <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/how-it-works">See the full workflow</Link>
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: FileText, label: "Multiple resumes, one primary" },
            { icon: LineChart, label: "Profile completeness tracking" },
            { icon: Bell, label: "Status notifications" },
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
        <SectionHeading
          eyebrow="What you get"
          title="Feedback that points at something specific"
          description="Instead of a single opaque score, each AI feature breaks down what it measured."
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {outcomes.map((item) => (
            <div key={item.title} className="surface flex gap-4 p-6">
              <span className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <div>
                <h3 className="text-base font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
            <div>
              <SectionHeading
                eyebrow="Your workflow"
                title="Four steps you can repeat"
                description="A consistent routine beats a burst of applications with no follow-through."
                align="left"
              />
              <div className="mt-6 rounded-lg border border-border bg-background p-5">
                <p className="text-sm font-semibold">A note on AI feedback</p>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Evaluations and recommendations are guidance. They never submit applications,
                  change your profile, or make decisions on your behalf.
                </p>
              </div>
            </div>
            <ol className="space-y-3">
              {workflow.map((step, index) => (
                <li key={step.title} className="surface flex gap-4 p-5">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
                    {index + 1}
                  </span>
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold">
                      <step.icon className="h-4 w-4 text-primary" aria-hidden />
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {step.text}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div>
            <SectionHeading
              eyebrow="Built around you"
              title="Your data, your decisions"
              description="Your profile and resumes are private to you. Recruiters only see what you attach to an application."
              align="left"
            />
          </div>
          <ul className="grid gap-3">
            {[
              "Your access token never touches localStorage or sessionStorage.",
              "Resume downloads require an authorised session.",
              "You choose which resume accompanies each application.",
              "AI suggestions are visible only to you.",
              "Status history is recorded, not silently overwritten.",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-sm text-muted-foreground">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <CTASection
        title="Start with the profile you actually have."
        description="Create a student account, complete your profile and use real feedback to decide what to improve next."
        primaryLabel="Create a student account"
        primaryTo="/register/student"
        secondaryLabel="I'm hiring instead"
        secondaryTo="/for-recruiters"
      />
    </div>
  );
}
