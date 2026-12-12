import {
  ArrowRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  LineChart,
  Send,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";

const capabilities = [
  {
    icon: Building2,
    title: "Company profiles",
    text: "Keep your company description, industry, size, location and website in one place, attached to every role.",
  },
  {
    icon: FileCheck2,
    title: "Job lifecycle control",
    text: "Draft roles privately, publish when ready and close them when filled. Only published roles appear in search.",
  },
  {
    icon: ClipboardList,
    title: "Applicant detail",
    text: "Review the student's profile, selected resume and cover letter together with the role they applied for.",
  },
  {
    icon: Send,
    title: "Defined pipeline",
    text: "Move candidates through applied, screening, interview, offer, hired or rejected with a recorded reason.",
  },
  {
    icon: BarChart3,
    title: "Hiring analytics",
    text: "See applications, unique applicants, hires, match scores and your top roles — scoped to your own company.",
  },
  {
    icon: Bell,
    title: "Automatic updates",
    text: "Applicants are notified when you move their application, so expectations stay aligned.",
  },
];

const pipeline = [
  { label: "Applied", note: "Candidate submits a resume and optional cover letter." },
  { label: "Screening", note: "You review fit against the role requirements." },
  { label: "Interview", note: "Progress candidates you want to speak with." },
  { label: "Offer", note: "Record the offer stage without losing history." },
  { label: "Hired", note: "Close the loop and reflect it in your analytics." },
];

export function ForRecruitersPage() {
  return (
    <div>
      <PageHero
        eyebrow="For recruiters"
        title={
          <>
            Hire from a pipeline, <span className="text-primary">not a pile of tabs.</span>
          </>
        }
        description="CareerSphere gives recruiters a focused workspace for company details, published roles, applicant review and stage tracking — with analytics limited to the roles you actually manage."
        actions={
          <>
            <Button asChild size="lg">
              <Link to="/register/recruiter">
                Create your recruiter account <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/for-students">See the student experience</Link>
            </Button>
          </>
        }
      >
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { icon: BriefcaseBusiness, label: "Draft, publish, close" },
            { icon: Users, label: "Applicant context in one view" },
            { icon: LineChart, label: "Scoped hiring analytics" },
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
          eyebrow="Capabilities"
          title="The parts of hiring that need structure"
          description="No invented candidate scores beyond what the platform actually calculates, and no automated rejection."
        />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((item) => (
            <div key={item.title} className="surface p-6">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <item.icon className="h-5 w-5" aria-hidden />
              </span>
              <h3 className="mt-4 text-base font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-border bg-card">
        <div className="container py-16 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <SectionHeading
                eyebrow="Pipeline"
                title="Every stage is explicit"
                description="Applications move through the same defined statuses, so reporting and communication stay consistent."
                align="left"
              />
              <ol className="mt-8 space-y-3">
                {pipeline.map((stage, index) => (
                  <li key={stage.label} className="flex gap-4">
                    <div className="flex flex-col items-center">
                      <span className="grid h-8 w-8 place-items-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                        {index + 1}
                      </span>
                      {index < pipeline.length - 1 ? (
                        <span className="mt-1 h-full w-px flex-1 bg-border" aria-hidden />
                      ) : null}
                    </div>
                    <div className="pb-5">
                      <p className="text-sm font-semibold">{stage.label}</p>
                      <p className="mt-0.5 text-sm text-muted-foreground">{stage.note}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="surface p-6">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden />
                <p className="text-sm font-semibold">Operational boundaries</p>
              </div>
              <ul className="mt-4 space-y-3">
                {[
                  "You can only manage companies and roles you own.",
                  "Applicant analytics are scoped to your own positions.",
                  "Rejected and withdrawn applications keep their history.",
                  "Students see status changes; private notes stay internal.",
                  "Administrators can moderate platform-wide activity.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      <section className="container py-16 lg:py-20">
        <div className="surface flex flex-col gap-6 p-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-2xl">
            <h2 className="text-xl font-bold tracking-tight">Already have a recruiter account?</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Sign in to manage your company, publish roles and review applications from your
              recruiter workspace.
            </p>
          </div>
          <Button asChild size="lg">
            <Link to="/login">
              Sign in <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>

      <CTASection
        title="Publish your first role with a clear process."
        description="Create a recruiter account, add your company details and draft an opportunity before deciding to publish it."
        primaryLabel="Create a recruiter account"
        primaryTo="/register/recruiter"
        secondaryLabel="I'm a student"
        secondaryTo="/for-students"
      />
    </div>
  );
}
