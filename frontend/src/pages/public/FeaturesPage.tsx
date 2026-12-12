import {
  ArrowRight,
  BarChart3,
  Bell,
  BriefcaseBusiness,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LineChart,
  Lock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Sparkles,
  Target,
  UserRound,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FeatureCard } from "@/components/public/FeatureCard";
import { CTASection, PageHero, SectionHeading } from "@/components/public/sections";

const groups = [
  {
    id: "students",
    eyebrow: "Student capabilities",
    title: "Tools that make a job search deliberate",
    description:
      "Everything a student needs to present themselves well and understand where they stand — without inventing experience they do not have.",
    icon: GraduationCap,
    features: [
      {
        icon: UserRound,
        title: "Structured profile",
        text: "Headline, bio, education, experience, skills and links in one consistent profile with a visible completeness score.",
      },
      {
        icon: FileText,
        title: "Resume library",
        text: "Upload PDF, DOCX, TXT or MD files, keep multiple versions, choose a primary resume and download your own copies securely.",
      },
      {
        icon: Sparkles,
        title: "Resume evaluation",
        text: "Receive an overall score plus ATS, keyword, completeness and impact breakdowns with specific strengths and suggestions.",
      },
      {
        icon: Target,
        title: "Skill-gap plans",
        text: "Compare your current skills against a target role and get a prioritised learning plan for the gaps that matter.",
      },
      {
        icon: Search,
        title: "Job discovery",
        text: "Filter published roles by location, remote work, employment type, experience level and skills.",
      },
      {
        icon: MessageSquareText,
        title: "Interview practice",
        text: "Generate role-focused questions, answer them, and review scored feedback with strengths and improvement areas.",
      },
    ],
  },
  {
    id: "recruiters",
    eyebrow: "Recruiter capabilities",
    title: "A hiring pipeline that stays readable",
    description:
      "Publish opportunities, review applications in context and keep every candidate moving through a defined process.",
    icon: BriefcaseBusiness,
    features: [
      {
        icon: BriefcaseBusiness,
        title: "Company profiles",
        text: "Maintain your company details once and attach every role to a single, consistent source of truth.",
      },
      {
        icon: FileCheck2,
        title: "Job lifecycle",
        text: "Create drafts, publish when ready, close roles when filled, and keep a clear record of what is live.",
      },
      {
        icon: Users,
        title: "Applicant review",
        text: "See each applicant's profile context, chosen resume and cover letter alongside the role they applied for.",
      },
      {
        icon: LayoutDashboard,
        title: "Consistent stages",
        text: "Move candidates through applied, screening, interview, offer, hired or rejected with an auditable event trail.",
      },
      {
        icon: BarChart3,
        title: "Scoped analytics",
        text: "Track views, applications, unique applicants and hires only for the roles you are responsible for.",
      },
      {
        icon: Bell,
        title: "Status notifications",
        text: "Students are notified when an application moves, reducing manual follow-up and missed updates.",
      },
    ],
  },
  {
    id: "platform",
    eyebrow: "Platform capabilities",
    title: "A foundation built for trust",
    description:
      "The shared layer that keeps accounts, permissions and records consistent across all three roles.",
    icon: ShieldCheck,
    features: [
      {
        icon: Lock,
        title: "Session security",
        text: "Short-lived access tokens stay in memory while refresh sessions use HttpOnly cookies with rotation and revocation.",
      },
      {
        icon: ShieldCheck,
        title: "Role-based access",
        text: "Student, recruiter and administrator permissions are enforced by the API on every request, not just in the interface.",
      },
      {
        icon: LineChart,
        title: "Operational visibility",
        text: "Administrators can review platform totals, account status, company verification and job moderation.",
      },
    ],
  },
];

export function FeaturesPage() {
  return (
    <div>
      <PageHero
        eyebrow="Features"
        title={
          <>
            One cohesive platform, <span className="text-primary">no disconnected tools.</span>
          </>
        }
        description="CareerSphere combines the practical pieces of a career journey — profiles, resumes, discovery, applications and hiring pipelines — into a single, consistent product."
        actions={
          <>
            <Button asChild size="lg">
              <Link to="/register/student">
                Create a student account <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/for-recruiters">See the recruiter workspace</Link>
            </Button>
          </>
        }
      >
        <div className="flex flex-wrap justify-center gap-2 lg:justify-start">
          {[
            "Profiles",
            "Resumes",
            "AI guidance",
            "Applications",
            "Recruiter pipelines",
            "Administration",
          ].map((item) => (
            <Badge key={item} variant="outline" className="bg-card px-3 py-1">
              {item}
            </Badge>
          ))}
        </div>
      </PageHero>

      {groups.map((group, index) => (
        <section
          key={group.id}
          id={group.id}
          className={index % 2 === 1 ? "border-y border-border bg-card" : "bg-background"}
        >
          <div className="container py-16 lg:py-20">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  {group.eyebrow}
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
                  {group.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                  {group.description}
                </p>
              </div>
              <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary sm:grid">
                <group.icon className="h-6 w-6" aria-hidden />
              </span>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {group.features.map((feature) => (
                <FeatureCard key={feature.title} {...feature} />
              ))}
            </div>
          </div>
        </section>
      ))}

      <section className="container py-16">
        <SectionHeading
          eyebrow="What is not claimed"
          title="Real capability, honestly described"
          description="CareerSphere does not publish fabricated statistics, testimonials or partnerships. The features above describe the product that exists in this repository."
        />
      </section>

      <CTASection
        title="Explore the platform from your own role."
        description="Create an account to see the workspace that matches how you work — student, recruiter or administrator."
        primaryLabel="Create a student account"
        secondaryLabel="Create a recruiter account"
        secondaryTo="/register/recruiter"
      />
    </div>
  );
}
