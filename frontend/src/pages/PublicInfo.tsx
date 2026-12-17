import { Link } from "react-router-dom";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { useT } from "@/lib/language";

type PublicInfoKey = "about" | "how" | "faq" | "help" | "privacy" | "terms" | "cookies";

type PageSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

const pageDetails: Record<PublicInfoKey, { title: string; description: string; sections: PageSection[] }> = {
  about: {
    title: "About GoldHire",
    description: "Learn about GoldHire, a job-matching platform connecting job seekers and employers.",
    sections: [
      {
        heading: "Our platform",
        paragraphs: [
          "GoldHire brings job seekers and employers together through public job listings, candidate profiles, applications, and career tools. Job seekers can explore opportunities and employers can manage recruitment through their workspaces.",
        ],
      },
      {
        heading: "Mission and vision",
        paragraphs: [
          "Our mission is to make it easier for people to discover relevant work and for employers to find candidates whose skills fit their roles.",
          "Our vision is a job marketplace where useful information, clear communication, and skill-focused discovery support better hiring decisions.",
        ],
      },
      {
        heading: "Goals and benefits",
        paragraphs: ["GoldHire is designed to help people make progress through each step of the hiring process."],
        bullets: [
          "Browse and search published jobs before creating an account.",
          "Build a job-seeker profile and manage applications after signing in.",
          "Give employers tools to publish vacancies and review applicants.",
          "Support professional networking and community features.",
          "Offer optional AI-assisted features when enabled by the platform and available under the user's plan.",
        ],
      },
    ],
  },
  how: {
    title: "How GoldHire Works",
    description: "See how job seekers, employers, and community members use GoldHire.",
    sections: [
      {
        heading: "For job seekers",
        paragraphs: ["Browse public vacancies, search by role or location, and open a listing to review its requirements."],
        bullets: [
          "Create an account to build your profile and save your application information.",
          "Apply through the platform and follow application updates from your account.",
          "Use profile matching and optional AI tools according to your plan and the platform's AI settings.",
        ],
      },
      {
        heading: "For employers",
        paragraphs: ["Create an employer account and company profile, then publish roles according to your plan and any review requirements."],
        bullets: [
          "Describe the role, requirements, work mode, and application deadline clearly.",
          "Review applications and manage candidate status from the employer workspace.",
          "Use screening and ranking tools only when they are enabled and available for your plan.",
        ],
      },
      {
        heading: "Networking and community",
        paragraphs: [
          "Signed-in members can use the platform's networking, messaging, and community tools. These tools are account-based and do not expose private messages or profile documents to public visitors.",
        ],
      },
    ],
  },
  faq: {
    title: "Frequently Asked Questions",
    description: "Answers about GoldHire accounts, applications, employers, AI, plans, and payments.",
    sections: [],
  },
  help: {
    title: "Help and Support",
    description: "Find help with GoldHire accounts, job applications, subscriptions, and payments.",
    sections: [
      {
        heading: "Account assistance",
        paragraphs: [
          "Use the login page to sign in or the password recovery option if you cannot access your account. Keep your password private and use the same verified email address when contacting support.",
        ],
      },
      {
        heading: "Job application assistance",
        paragraphs: [
          "Review the job requirements and application deadline before submitting. If an application is missing or its status is unclear, check the Applications area after signing in.",
        ],
      },
      {
        heading: "Subscription and payment assistance",
        paragraphs: [
          "Check your subscription status and payment history in your account settings. A Pro plan is activated after payment verification; advertising campaign payments are separate from subscription payments.",
        ],
      },
      {
        heading: "Contact support",
        paragraphs: [
          "The support contact address has not been confirmed for this public page. Please have the platform operator configure a verified support address or contact submission endpoint before launch.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy Policy",
    description: "How GoldHire handles account, profile, application, messaging, and payment-related information.",
    sections: [
      {
        heading: "Information collected",
        paragraphs: [
          "Depending on the features you use, GoldHire processes account details such as your name, email address, role, and authentication information; profile information you provide; job listings and applications; messages and community activity; and technical information needed to operate the service.",
          "If you upload a resume or other file, the file and related metadata are processed to provide the requested platform feature. Do not upload information you are not authorized to share.",
        ],
      },
      {
        heading: "How information is used",
        paragraphs: [
          "Information is used to create and secure accounts, display profiles and job listings to the intended audience, deliver applications and messages, provide matching and subscription features, process payments, support platform administration, and maintain service reliability.",
          "When an AI feature is enabled, relevant profile, resume, or job information may be sent to the AI provider configured for that feature to produce the requested result. Do not use an AI feature for information you do not have permission to submit.",
        ],
      },
      {
        heading: "Storage and protection",
        paragraphs: [
          "The application stores platform records in its configured database and uses configured file-storage and payment providers for applicable features. The operator should document the actual hosting locations, provider terms, and retention periods before publishing this policy.",
          "Access controls and security measures are used to protect information, but no internet service can promise absolute security.",
        ],
      },
      {
        heading: "Sharing",
        paragraphs: [
          "Job application information is shared with the employer for the role you apply to. Information may also be processed by configured service providers that support hosting, file storage, payments, email, or enabled AI features. The platform does not make private messages or resumes public as part of public job browsing.",
        ],
      },
      {
        heading: "Cookies and tracking",
        paragraphs: [
          "The app uses browser storage and session mechanisms needed for authentication, theme, language, and platform operation. The application also records advertising campaign interactions where those features are used. See the Cookie Policy for current details.",
        ],
      },
      {
        heading: "Your choices and data retention",
        paragraphs: [
          "You can review and update information through your account where those controls are available. For access, correction, export, or deletion requests, use the verified support channel once configured. Some records may need to be retained for account, security, payment, or operational purposes; the operator must confirm specific retention periods and applicable legal requirements.",
        ],
      },
      {
        heading: "Operator details",
        paragraphs: [
          "Data controller/operator legal name, registered address, jurisdiction, and verified privacy contact: [To be provided by the platform owner].",
          "This policy is informational product copy, not a statement of legal compliance. Have it reviewed and completed for the operator's actual practices before publication.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    description: "Terms for using GoldHire as a job seeker, employer, advertiser, or community member.",
    sections: [
      {
        heading: "Accounts and responsibilities",
        paragraphs: [
          "Provide accurate account information, keep your sign-in credentials private, and promptly secure your account if you believe it has been accessed without permission. You are responsible for activity performed through your account.",
        ],
      },
      {
        heading: "Acceptable use",
        paragraphs: [
          "Use GoldHire lawfully and respectfully. Do not impersonate another person, interfere with the service, scrape or misuse personal information, distribute malware, or use the platform to harass, deceive, or discriminate against others.",
        ],
      },
      {
        heading: "Job seekers and employers",
        paragraphs: [
          "Job seekers are responsible for the accuracy of their profiles, resumes, and applications and should share only information they choose to provide.",
          "Employers are responsible for the accuracy and legitimacy of their company information, job listings, selection criteria, and communications. Listings must describe genuine opportunities and must not request unlawful payments or sensitive information unrelated to recruitment.",
        ],
      },
      {
        heading: "Listings, messages, and community",
        paragraphs: [
          "The platform may moderate or remove listings or content that violate these terms or platform rules. Messages and community features are intended for professional use; do not send spam, threats, or deceptive requests.",
        ],
      },
      {
        heading: "AI features",
        paragraphs: [
          "AI-generated matches, rankings, summaries, and suggestions can be incomplete or inaccurate. They are decision-support tools, not guarantees of employment or a substitute for independent review. Users remain responsible for hiring and application decisions.",
        ],
      },
      {
        heading: "Subscriptions, advertising, and payments",
        paragraphs: [
          "Free and Pro features, limits, prices, and durations are shown on the Pricing page and may be changed by the platform operator. Usage allowances reset on the first day of each calendar month (UTC), as configured by the service.",
          "Subscription charges and advertising campaign charges are separate. A Pro subscription does not pay for an advertising campaign. Subscription activation depends on payment verification; expiration or cancellation may change access to paid features without deleting account data.",
          "Refund, renewal, and dispute terms must follow the actual checkout disclosures and applicable provider requirements; the operator should publish any additional policy before accepting payment.",
        ],
      },
      {
        heading: "Suspension, termination, and liability",
        paragraphs: [
          "Access may be limited or suspended for suspected abuse, security risks, unlawful activity, or material violations of these terms. The platform is provided subject to availability and without a guarantee that listings, AI output, or hiring outcomes will be accurate or uninterrupted.",
          "The operator's legal identity, governing law, liability limits, and dispute process must be completed and reviewed for the relevant jurisdiction before these terms are treated as final.",
        ],
      },
    ],
  },
  cookies: {
    title: "Cookie Policy",
    description: "Information about essential browser storage, functional preferences, and advertising measurement on GoldHire.",
    sections: [
      {
        heading: "Essential storage",
        paragraphs: [
          "GoldHire uses browser storage and session mechanisms to support authentication and core operation. Clearing these may sign you out or reset application preferences.",
        ],
      },
      {
        heading: "Functional preferences",
        paragraphs: [
          "The application remembers functional preferences such as theme and language using browser storage so they can be applied on later visits.",
        ],
      },
      {
        heading: "Analytics and advertising",
        paragraphs: [
          "The application includes advertising placements and records campaign interaction events when ads are used. A separate third-party analytics cookie integration was not identified in the frontend configuration reviewed for this page. The operator should re-check configured providers before publication.",
        ],
      },
      {
        heading: "Managing preferences",
        paragraphs: [
          "There is currently no in-app cookie preference panel for non-essential cookies. You can manage or clear browser storage through your browser settings; doing so may affect sign-in and saved preferences. Add an in-app consent control if non-essential cookies or trackers are introduced.",
        ],
      },
    ],
  },
};

const faqItems = [
  ["How do I create an account?", "Choose Sign Up and register as a job seeker or employer. Some actions, including applying, require an account."],
  ["Can I browse jobs without signing in?", "Yes. Published public job listings and their details can be browsed before registration. Applying and account tools require sign-in."],
  ["How do job applications work?", "Open a listing, review its requirements and deadline, then sign in or register to submit an application."],
  ["How do employers use GoldHire?", "Employers create a company profile, publish vacancies within their plan limits, and manage applications from the employer workspace."],
  ["Are AI features always available?", "No. AI access depends on the relevant plan feature, the Admin setting, and the configured AI provider. AI results may be inaccurate and should be reviewed."],
  ["What is the difference between Free and Pro?", "Free includes core job-seeking and employer functionality with configured limits. Pro adds advanced matching and selected AI, messaging, and advertising features. See Pricing for current limits and prices."],
  ["When do usage limits reset?", "Monthly usage allowances reset on the first day of each calendar month in UTC, including for yearly Pro subscriptions."],
  ["How are subscription and advertising payments handled?", "Subscription payment and advertising campaign payment are separate flows. Subscription access is activated after payment verification."],
  ["How can I secure my account?", "Use a unique password, do not share sign-in codes, and sign out on shared devices. Contact the platform operator through its verified support channel if you suspect account access."],
];

export const PublicInfoPage = ({ page }: { page: PublicInfoKey }) => {
  const t = useT();
  const content = pageDetails[page];

  return (
    <PublicLayout title={`${content.title} | GoldHire`} description={content.description}>
      <article className="mx-auto max-w-4xl">
        <div className="mb-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">GoldHire</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{t(content.title)}</h1>
          <p className="mt-3 max-w-3xl text-base leading-relaxed text-muted-foreground">{t(content.description)}</p>
        </div>

        {(page === "privacy" || page === "terms" || page === "cookies") && (
          <div className="mb-6 flex gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <p className="text-muted-foreground">
              {t("Draft policy: the platform owner must confirm the marked business, contact, jurisdiction, provider, and retention details before publication.")}
            </p>
          </div>
        )}

        {page === "faq" ? (
          <div className="space-y-3">
            {faqItems.map(([question, answer]) => (
              <details key={question} className="card-elevated group p-5">
                <summary className="cursor-pointer list-none pr-6 font-semibold marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {t(question)}
                    <span className="text-primary transition-transform group-open:rotate-90">›</span>
                  </span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{t(answer)}</p>
              </details>
            ))}
          </div>
        ) : (
          <div className="space-y-6">
            {content.sections.map((section) => (
              <section key={section.heading} className="card-elevated p-5 sm:p-6">
                <h2 className="text-lg font-semibold">{t(section.heading)}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="mt-3 text-sm leading-relaxed text-muted-foreground">
                    {t(paragraph)}
                  </p>
                ))}
                {section.bullets && (
                  <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
                    {section.bullets.map((bullet) => <li key={bullet}>{t(bullet)}</li>)}
                  </ul>
                )}
              </section>
            ))}
          </div>
        )}

        {(page === "about" || page === "help") && (
          <Button asChild className="mt-8">
            <Link to={page === "about" ? "/how-it-works" : "/contact"}>
              {t(page === "about" ? "See how it works" : "Contact Us")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}
      </article>
    </PublicLayout>
  );
};
