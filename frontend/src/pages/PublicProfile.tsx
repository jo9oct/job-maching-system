import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  Briefcase,
  ExternalLink,
  Eye,
  Flag,
  FileImage,
  FileText,
  FolderGit2,
  GraduationCap,
  Languages,
  MapPin,
  Sparkles,
  Trophy,
  UserRound,
} from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { ReportContentDialog } from "@/components/reports/ReportContentDialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { DEFAULT_PROFILE_AVATAR, DEFAULT_PROFILE_COVER, getPreferredProfileImage } from "@/lib/profileMedia";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { JobCard } from "@/components/jobs/JobCard";
import { PostCard } from "@/components/feed/PostCard";
import { jobApi } from "@/lib/jobApi";
import type { Job } from "@/lib/mockData";
import { backendPostToFrontend, postApi } from "@/lib/postApi";
import type { Post } from "@/lib/mockData";
import {
  userApi,
  type EmployerProfileData,
  type JobSeekerProfileData,
  type PublicProfileData,
  type UserLocation,
} from "@/lib/userApi";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";

type PublicProfileRecord = NonNullable<PublicProfileData["profile"]>;
type ProfileRole = "job_seeker" | "employer";

const isJobSeekerProfile = (
  profile: PublicProfileRecord | null
): profile is JobSeekerProfileData =>
  Boolean(profile && "skills" in profile);

const isEmployerProfile = (
  profile: PublicProfileRecord | null
): profile is EmployerProfileData =>
  Boolean(profile && "companyName" in profile);

const safeHttpUrl = (value?: string | null): string | null => {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:"
      ? url.toString()
      : null;
  } catch {
    return null;
  }
};

const formatDate = (value?: string | Date | null): string => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleDateString(undefined, { month: "short", year: "numeric" });
};

const formatLocation = (
  location?: UserLocation | string | null
): string => {
  if (typeof location === "string") return location;
  return [location?.city, location?.country].filter(Boolean).join(", ");
};

const ReadOnlySection = ({
  title,
  icon,
  children,
}: {
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) => {
  const t = useT();
  return (
    <section className="card-elevated p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
        <span className="text-primary">{icon}</span>
        {t(title)}
      </h2>
      {children}
    </section>
  );
};

const DetailGrid = ({
  items,
}: {
  items: Array<[string, string | number | boolean | null | undefined]>;
}) => {
  const t = useT();
  const visibleItems = items.filter(
    ([, value]) => value !== undefined && value !== null && value !== ""
  );
  if (!visibleItems.length) {
    return <p className="text-sm text-muted-foreground">{t("No information added.")}</p>;
  }

  return (
    <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {visibleItems.map(([label, value]) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs text-muted-foreground">{t(label)}</dt>
          <dd className="mt-1 break-words text-sm font-medium">
            {typeof value === "boolean" ? (value ? t("Yes") : t("No")) : value}
          </dd>
        </div>
      ))}
    </dl>
  );
};

const EmptyList = ({ label }: { label: string }) => {
  const t = useT();
  const emptyPhrases: Record<string, string> = {
    "career summary": "No career summary added.",
    experience: "No experience added.",
    education: "No education added.",
    skills: "No skills added.",
    certifications: "No certifications added.",
    projects: "No projects added.",
    achievements: "No achievements added.",
    documents: "No documents added.",
    languages: "No languages added.",
    interests: "No interests added.",
    "company description": "No company description added.",
    "online profiles": "No online profiles added.",
  };
  return <p className="text-sm text-muted-foreground">{t(emptyPhrases[label] || "No information added.")}</p>;
};

const JobSeekerDetails = ({ profile }: { profile: JobSeekerProfileData }) => {
  const t = useT();
  const professional = profile.professionalInfo;
  const preferredSalary = profile.expectedSalary;
  const salaryRange =
    preferredSalary?.min != null || preferredSalary?.max != null
      ? `${preferredSalary.min ?? t("Any")} – ${preferredSalary.max ?? t("Any")} ${preferredSalary.currency || ""}`.trim()
      : "";

  return (
    <div className="space-y-4">
      <ReadOnlySection title="Career summary" icon={<FileText className="h-4 w-4" />}>
        {profile.professionalSummary || professional?.careerSummary ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {profile.professionalSummary || professional?.careerSummary}
          </p>
        ) : (
          <EmptyList label="career summary" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Professional information" icon={<Briefcase className="h-4 w-4" />}>
        <DetailGrid
          items={[
            ["Company", professional?.company],
            ["Department", professional?.department],
            ["Employee ID", professional?.employeeId],
            ["Manager", professional?.manager],
            ["Joining date", professional?.joiningDate],
            ["Employment type", professional?.employmentType],
            ["Work status", professional?.workStatus],
            ["Email", professional?.email],
            ["Phone", professional?.phone],
          ]}
        />
      </ReadOnlySection>

      <ReadOnlySection title="Experience" icon={<Briefcase className="h-4 w-4" />}>
        {profile.experience?.length ? (
          <div className="space-y-5">
            {profile.experience.map((item, index) => (
              <article key={`${item.company}-${item.position}-${index}`} className="border-l-2 border-primary/30 pl-4">
                <h3 className="font-semibold">{item.position}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[item.company, item.location, formatDate(item.startDate)]
                    .filter(Boolean)
                    .join(" · ")}
                  {" – "}
                  {item.current ? t("Present") : formatDate(item.endDate) || "—"}
                </p>
                {item.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">
                    {item.description}
                  </p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyList label="experience" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Education" icon={<GraduationCap className="h-4 w-4" />}>
        {profile.education?.length ? (
          <div className="space-y-5">
            {profile.education.map((item, index) => (
              <article key={`${item.institution}-${item.degree}-${index}`} className="border-l-2 border-primary/30 pl-4">
                <h3 className="font-semibold">{item.institution}</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {[item.degree, item.fieldOfStudy, formatDate(item.startDate)]
                    .filter(Boolean)
                    .join(" · ")}
                  {" – "}
                  {formatDate(item.endDate) || "—"}
                </p>
                {item.description && (
                  <p className="mt-2 whitespace-pre-wrap text-sm">{item.description}</p>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyList label="education" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Skills" icon={<Sparkles className="h-4 w-4" />}>
        {profile.skills?.length || profile.extractedSkills?.length ? (
          <div className="flex flex-wrap gap-2">
            {[...new Set([...(profile.skills || []), ...(profile.extractedSkills || [])])].map((skill) => (
              <Badge key={skill} variant="secondary">{skill}</Badge>
            ))}
          </div>
        ) : (
          <EmptyList label="skills" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Certifications" icon={<Award className="h-4 w-4" />}>
        {profile.certifications?.length ? (
          <div className="space-y-4">
            {profile.certifications.map((item, index) => {
              const credentialUrl = safeHttpUrl(item.credentialUrl);
              return (
                <article key={`${item.name}-${index}`} className="flex gap-3">
                  <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{item.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[
                        item.issuer || item.issuingOrganization,
                        formatDate(item.issueDate),
                        item.credentialId,
                      ].filter(Boolean).join(" · ") || t("Certification")}
                    </p>
                    {item.expiryDate && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {t("Expires")} {formatDate(item.expiryDate)}
                      </p>
                    )}
                    {credentialUrl && (
                      <a href={credentialUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-primary hover:underline">
                        {t("View credential")} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyList label="certifications" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Projects" icon={<FolderGit2 className="h-4 w-4" />}>
        {profile.projects?.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {profile.projects.map((item, index) => {
              const liveUrl = safeHttpUrl(item.url || item.link);
              const repoUrl = safeHttpUrl(item.repo);
              return (
                <article key={`${item.name || item.title}-${index}`} className="rounded-lg border p-4">
                  <h3 className="font-semibold">{item.name || item.title || t("Project")}</h3>
                  {(item.desc || item.description) && (
                    <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                      {item.desc || item.description}
                    </p>
                  )}
                  <DetailGrid
                    items={[
                      ["Role", item.role],
                      ["Technologies", item.tech || item.tags?.join(", ")],
                      ["Year", item.year],
                    ]}
                  />
                  {(liveUrl || repoUrl) && (
                    <div className="mt-3 flex flex-wrap gap-4 text-xs">
                      {liveUrl && <a href={liveUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{t("Project")} <ExternalLink className="h-3 w-3" /></a>}
                      {repoUrl && <a href={repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{t("Repository")} <ExternalLink className="h-3 w-3" /></a>}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyList label="projects" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Achievements" icon={<Trophy className="h-4 w-4" />}>
        {profile.achievements?.length ? (
          <div className="space-y-4">
            {profile.achievements.map((item, index) => (
              <article key={`${item.title}-${index}`} className="flex gap-3">
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div>
                  <h3 className="font-medium">{item.title}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {[
                      item.kind || item.badge,
                      item.organization,
                      item.year || formatDate(item.issueDate),
                    ].filter(Boolean).join(" · ")}
                  </p>
                  {(item.detail || item.description) && (
                    <p className="mt-2 whitespace-pre-wrap text-sm">{item.detail || item.description}</p>
                  )}
                </div>
              </article>
            ))}
          </div>
        ) : (
          <EmptyList label="achievements" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Documents and resume" icon={<FileText className="h-4 w-4" />}>
        {profile.documents?.length || profile.resume ? (
          <div className="space-y-3">
            {profile.resume && (
              <DocumentRow
                name={profile.resume.originalName || t("Resume")}
                kind="Resume"
                date={formatDate(profile.resume.uploadedAt)}
                url={profile.resume.url}
              />
            )}
            {profile.documents?.map((item, index) => (
              <DocumentRow
                key={`${item.name || item.title}-${index}`}
                name={item.name || item.title || t("Document")}
                kind={item.kind || item.type || t("Document")}
                date={item.added || formatDate(item.uploadedAt)}
                url={item.url}
              />
            ))}
          </div>
        ) : (
          <EmptyList label="documents" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Languages" icon={<Languages className="h-4 w-4" />}>
        {profile.languages?.length ? (
          <div className="flex flex-wrap gap-2">
            {profile.languages.map((language) => <Badge key={language} variant="secondary">{language}</Badge>)}
          </div>
        ) : (
          <EmptyList label="languages" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Interests" icon={<Sparkles className="h-4 w-4" />}>
        {profile.interests?.length ? (
          <div className="flex flex-wrap gap-2">
            {profile.interests.map((interest) => <Badge key={interest} variant="secondary">{interest}</Badge>)}
          </div>
        ) : (
          <EmptyList label="interests" />
        )}
      </ReadOnlySection>

      <ReadOnlySection title="Career preferences" icon={<Briefcase className="h-4 w-4" />}>
        <DetailGrid
          items={[
            ["Open to work", profile.openToWork],
            ["Preferred job types", profile.preferredJobTypes?.join(", ")],
            ["Work modes", profile.preferredWorkModes?.join(", ")],
            ["Preferred locations", profile.preferredLocations?.join(", ")],
            ["Expected salary", salaryRange],
          ]}
        />
      </ReadOnlySection>

      <ReadOnlySection title="Online profiles" icon={<ExternalLink className="h-4 w-4" />}>
        <ProfileLinkList
          links={[
            ["Portfolio", profile.portfolioUrl],
            ["GitHub", profile.githubUrl],
            ["LinkedIn", profile.linkedinUrl],
          ]}
        />
      </ReadOnlySection>
    </div>
  );
};

const EmployerDetails = ({ profile }: { profile: EmployerProfileData }) => {
  const t = useT();
  const website = safeHttpUrl(profile.website);
  const location = formatLocation(profile.location);

  return (
    <div className="space-y-4">
      <ReadOnlySection title="Company" icon={<Briefcase className="h-4 w-4" />}>
        <DetailGrid
          items={[
            ["Company name", profile.companyName],
            ["Industry", profile.industry],
            ["Company size", profile.companySize],
            ["Founded", profile.foundedYear],
            ["Verified", profile.verified],
            ["Location", location],
          ]}
        />
        {website && (
          <a href={website} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1 text-sm text-primary hover:underline">
            {t("Company website")} <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </ReadOnlySection>
      <ReadOnlySection title="Company description" icon={<FileText className="h-4 w-4" />}>
        {profile.description || profile.companyDescription ? (
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {profile.description || profile.companyDescription}
          </p>
        ) : (
          <EmptyList label="company description" />
        )}
      </ReadOnlySection>
    </div>
  );
};

const ProfileLinkList = ({
  links,
}: {
  links: Array<[string, string | undefined]>;
}) => {
  const t = useT();
  const visibleLinks = links.flatMap(([label, value]) => {
    const url = safeHttpUrl(value);
    return url ? [{ label, url }] : [];
  });
  if (!visibleLinks.length) return <EmptyList label="online profiles" />;

  return (
    <div className="flex flex-wrap gap-4">
      {visibleLinks.map(({ label, url }) => (
        <a key={label} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
          {t(label)} <ExternalLink className="h-3.5 w-3.5" />
        </a>
      ))}
    </div>
  );
};

const DocumentRow = ({
  name,
  kind,
  date,
  url,
}: {
  name: string;
  kind: string;
  date: string;
  url?: string | null;
}) => {
  const t = useT();
  const documentUrl = safeHttpUrl(url);
  return (
    <div className="flex items-center gap-3 rounded-lg border px-3 py-2">
      <FileText className="h-4 w-4 shrink-0 text-primary" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="text-xs text-muted-foreground">
          {[kind, date].filter(Boolean).join(" · ")}
        </p>
      </div>
      {documentUrl && (
        <a href={documentUrl} target="_blank" rel="noopener noreferrer" className="inline-flex shrink-0 items-center gap-1 text-xs text-primary hover:underline">
          {t("Open")} <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </div>
  );
};

const PublicProfile = () => {
  const t = useT();
  const { userId } = useParams();
  const { authUserId } = useApp();
  const [profile, setProfile] = useState<PublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedProfileRole, setSelectedProfileRole] = useState<ProfileRole>("job_seeker");
  const [activityPosts, setActivityPosts] = useState<Post[]>([]);
  const [activityJobs, setActivityJobs] = useState<Job[]>([]);
  const [activityLoading, setActivityLoading] = useState(false);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setProfile(null);

    if (!userId) {
      setLoading(false);
      setError(t("Profile not found."));
      return () => {
        active = false;
      };
    }

    userApi
      .getPublicProfile(userId)
      .then((result) => {
        if (active) {
          setProfile(result);
          setSelectedProfileRole(result.role === "employer" ? "employer" : "job_seeker");
        }
      })
      .catch((requestError: unknown) => {
        if (active) {
          setError(
            requestError instanceof Error
              ? requestError.message
              : t("Unable to load this profile.")
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [userId, t]);

  const fullName = profile
    ? `${profile.firstName} ${profile.lastName}`.trim()
    : "";
  const location = formatLocation(profile?.location);
  const assignedRoles: string[] = profile
    ? (profile.roles?.length ? profile.roles : [profile.role === "user" ? "job_seeker" : profile.role])
    : [];
  const hasBothProfileRoles =
    assignedRoles.includes("job_seeker") && assignedRoles.includes("employer");
  const profileHasEmployer = assignedRoles.includes("employer");
  const profileRole: ProfileRole =
    hasBothProfileRoles
      ? selectedProfileRole
      : assignedRoles.includes("employer")
        ? "employer"
        : "job_seeker";
  const jobSeekerProfile = profile?.jobSeekerProfile
    ?? (profile && isJobSeekerProfile(profile.profile) ? profile.profile : null);
  const employerProfile = profile?.employerProfile
    ?? (profile && isEmployerProfile(profile.profile) ? profile.profile : null);
  const isEmployerView = profileRole === "employer";
  const title = isEmployerView
    ? employerProfile?.companyName || fullName
    : fullName;
  const subtitle = isEmployerView
    ? fullName
    : profile?.headline || profile?.role || "";
  const image = isEmployerView
    ? getPreferredProfileImage(employerProfile?.companyLogo, profile?.profileImage, profile?.avatarUrl)
    : getPreferredProfileImage(profile?.profileImage, profile?.avatarUrl);
  const coverImage = isEmployerView
    ? employerProfile?.companyCoverImage
    : profile?.coverImage || profile?.cover;

  useEffect(() => {
    if (!userId || !profile) {
      setActivityPosts([]);
      setActivityJobs([]);
      return;
    }

    let active = true;
    setActivityLoading(true);
    setActivityError(null);
    Promise.all([
      postApi.getPosts({ authorId: userId, page: 1, limit: 10, sortBy: "recent" }),
      profileHasEmployer
        ? jobApi.searchJobs({ employer: userId, status: "open", page: 1, limit: 10 })
        : Promise.resolve({ jobs: [] as Job[] }),
    ])
      .then(([postResponse, jobResponse]) => {
        if (!active) return;
        setActivityPosts((postResponse.data?.posts || []).map(backendPostToFrontend));
        setActivityJobs(jobResponse.jobs);
      })
      .catch((requestError: unknown) => {
        if (!active) return;
        setActivityError(
          requestError instanceof Error
            ? requestError.message
            : t("Unable to load this user's posts and jobs.")
        );
      })
      .finally(() => {
        if (active) setActivityLoading(false);
      });

    return () => {
      active = false;
    };
  }, [profile, profileHasEmployer, userId, t]);

  return (
    <AppLayout rightVariant="profile">
      <div className="space-y-4">
        <Button asChild variant="ghost" size="sm">
          <Link to="/network">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("Back to network")}
          </Link>
        </Button>

        {loading ? (
          <div className="card-elevated p-8 text-center text-sm text-muted-foreground">
            {t("Loading profile...")}
          </div>
        ) : error ? (
          <div role="alert" className="card-elevated p-8 text-center text-sm text-destructive">
            {error}
          </div>
        ) : profile ? (
          <>
            {hasBothProfileRoles && (
              <div className="card-elevated flex flex-wrap items-center justify-between gap-3 p-4">
                <p className="text-sm font-medium">{t("View profile as")}</p>
                <div role="group" aria-label={t("Profile type")} className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={profileRole === "job_seeker" ? "default" : "outline"}
                    aria-pressed={profileRole === "job_seeker"}
                    onClick={() => setSelectedProfileRole("job_seeker")}
                  >
                    {t("Candidate")}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={profileRole === "employer" ? "default" : "outline"}
                    aria-pressed={profileRole === "employer"}
                    onClick={() => setSelectedProfileRole("employer")}
                  >
                    {t("Employer")}
                  </Button>
                </div>
              </div>
            )}

            <section className="card-elevated overflow-hidden">
              <div className="relative h-28 bg-gradient-to-r from-primary/20 via-primary/5 to-transparent">
                <img
                  src={coverImage || DEFAULT_PROFILE_COVER}
                  alt={coverImage ? `${title} cover` : t("Default profile cover")}
                  className="h-full w-full object-cover"
                />
              </div>
              <div className="px-6 pb-6">
                <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
                  <Avatar className="h-20 w-20 border-4 border-card">
                    <AvatarImage src={image || DEFAULT_PROFILE_AVATAR} alt={fullName || t("Profile photo")} />
                    <AvatarFallback className="overflow-hidden">
                      <img
                        src={DEFAULT_PROFILE_AVATAR}
                        alt={fullName || t("Profile photo")}
                        className="h-full w-full object-cover"
                      />
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex items-center gap-2">
                    {authUserId && userId !== authUserId && (
                      <Button type="button" size="sm" variant="outline" onClick={() => setReportOpen(true)}>
                        <Flag className="mr-2 h-4 w-4" />{t("Report profile")}
                      </Button>
                    )}
                    <div className="flex items-center gap-2 rounded-lg border bg-card px-4 py-3">
                      <Eye className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">{t("Profile views")}</span>
                      <span className="font-bold tabular-nums">{profile.profileViews}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-4">
                  <h1 className="text-2xl font-bold">{title}</h1>
                  <p className="mt-1 text-muted-foreground">
                    {subtitle}
                  </p>
                  {location && (
                    <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                      {location}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {!isEmployerView && profile.bio && (
              <ReadOnlySection title="About" icon={<FileText className="h-4 w-4" />}>
                <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                  {profile.bio}
                </p>
              </ReadOnlySection>
            )}

            {isEmployerView
              ? employerProfile
                ? <EmployerDetails profile={employerProfile} />
                : hasBothProfileRoles && (
                  <ReadOnlySection title="Employer profile" icon={<Briefcase className="h-4 w-4" />}>
                    <p className="text-sm text-muted-foreground">{t("This employer profile has not been completed yet.")}</p>
                  </ReadOnlySection>
                )
              : jobSeekerProfile
                ? <JobSeekerDetails profile={jobSeekerProfile} />
                : hasBothProfileRoles && (
                  <ReadOnlySection title="Candidate profile" icon={<UserRound className="h-4 w-4" />}>
                    <p className="text-sm text-muted-foreground">{t("This candidate profile has not been completed yet.")}</p>
                  </ReadOnlySection>
                )}

            <ReadOnlySection title="Posts & media" icon={<FileImage className="h-4 w-4" />}>
              {activityLoading ? (
                <p className="text-sm text-muted-foreground">{t("Loading posts...")}</p>
              ) : activityError ? (
                <p role="alert" className="text-sm text-destructive">{activityError}</p>
              ) : activityPosts.length ? (
                <div className="space-y-4">
                  {activityPosts.map((post) => <PostCard key={post.id} post={post} />)}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">{t("No public posts or media yet.")}</p>
              )}
            </ReadOnlySection>

            {profileHasEmployer && (
              <ReadOnlySection title="Open jobs" icon={<Briefcase className="h-4 w-4" />}>
                {activityLoading ? (
                  <p className="text-sm text-muted-foreground">{t("Loading jobs...")}</p>
                ) : activityError ? (
                  <p role="alert" className="text-sm text-destructive">{activityError}</p>
                ) : activityJobs.length ? (
                  <div className="space-y-4">
                    {activityJobs.map((job) => <JobCard key={job.id} job={job} />)}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">{t("No open jobs are listed.")}</p>
                )}
              </ReadOnlySection>
            )}
            {userId && (
              <ReportContentDialog
                open={reportOpen}
                onOpenChange={setReportOpen}
                targetType="user"
                targetId={userId}
                targetTitle={`Profile of ${title}`}
              />
            )}
          </>
        ) : null}
      </div>
    </AppLayout>
  );
};

export default PublicProfile;
