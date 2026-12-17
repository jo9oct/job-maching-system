import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Award, Briefcase, Edit, ExternalLink, FileText, FileUp, FolderGit2, GraduationCap, Heart, IdCard, Languages, Loader2, Mail, MapPin, Phone, Plus, Sparkles, ThumbsUp, Trash2, Trophy, X } from "lucide-react";
import { AppLayout } from "@/components/layout/AppLayout";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EditProfileDialog } from "@/components/profile/EditProfileDialog";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { CoverUpload } from "@/components/profile/CoverUpload";
import {
  AddCertificationDialog, AddEducationDialog, AddExperienceDialog, AddSkillDialog,
  AddInterestDialog, AddLanguageDialog, AddProjectDialog, AddAchievementDialog,
  AddDocumentDialog, EditProfessionalDialog, EditCertMetaDialog,
} from "@/components/profile/ProfileDialogs";
import { useApp } from "@/store/AppStore";
import { useT } from "@/lib/language";
import { hasOpenAi } from "@/lib/integrations";
import { parseResume } from "@/lib/ai";
import { toast } from "sonner";
import { tokenStorage } from "@/lib/authApi";
import { userApi } from "@/lib/userApi";

const Profile = () => {
  const {
    role, employerProfile,
    candidate, applications, updateCandidate, addSkill, addInterest, addLanguage, addCertification,
    removeSkill, removeExperience, removeEducation, removeCertification, removeInterest, removeLanguage,
    projects, removeProject, achievements, removeAchievement, documents, addDocument, removeDocument,
    skillMeta, endorseSkill, certMeta, professional, profileCompletion,
    posts, comments, savedPostIds, uploadMediaFile,
  } = useApp();
  const t = useT();
  const isAuthenticated = Boolean(tokenStorage.get());
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsing, setParsing] = useState(false);
  const [uploadingResume, setUploadingResume] = useState(false);
  const [profileViews, setProfileViews] = useState(candidate.profileViews);
  useEffect(() => {
    setProfileViews(candidate.profileViews);
  }, [candidate.profileViews]);
  useEffect(() => {
    if (!isAuthenticated) return;

    let active = true;
    let errorNotified = false;
    const refreshProfileViews = async () => {
      try {
        const count = await userApi.getMyProfileViews();
        if (active) setProfileViews(count);
      } catch {
        if (active && !errorNotified) {
          errorNotified = true;
          toast.error(t("Unable to refresh profile views."));
        }
      }
    };

    void refreshProfileViews();
    const intervalId = window.setInterval(() => {
      void refreshProfileViews();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, t]);
  const interests = (candidate as { interests?: string[] }).interests ?? [];
  const languages = (candidate as { languages?: string[] }).languages ?? [];
  const myComments = Object.values(comments).flat().filter((c) => c.author === candidate.name || c.author === "Alex Morgan").length;
  const myPosts = posts.filter((p) => p.author === candidate.name || p.author === "Alex Morgan" || (p.authorId && candidate.name.toLowerCase().includes("alex"))).length;

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    if (!isAuthenticated) {
      toast.error(t("Sign in to upload and save a resume to your profile."));
      return;
    }

    setUploadingResume(true);
    try {
      const uploaded = await uploadMediaFile(f);
      await addDocument({
        name: f.name,
        kind: "CV/Resume",
        url: uploaded.url,
        added: new Date().toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
      });
      toast.success(t("Resume uploaded and saved to your profile."));
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not upload and save the resume."));
      return;
    } finally {
      setUploadingResume(false);
    }

    if (!hasOpenAi() || !(f.type === "text/plain" || /\.txt$/i.test(f.name))) return;

    setParsing(true);
    try {
      const data = await parseResume(await f.text());
      data.skills.forEach(addSkill);
      data.interests.forEach(addInterest);
      data.languages.forEach(addLanguage);
      data.certifications.forEach(addCertification);
      if (data.summary) await updateCandidate({ bio: data.summary });
      toast.success(t("Resume parsed with AI"), { description: t("Skills, interests, languages & summary added to your profile.") });
    } catch (error) {
      toast.error(error instanceof Error ? `${t("Resume saved, but parsing failed:")} ${error.message}` : t("Resume saved, but parsing failed."));
    } finally {
      setParsing(false);
    }
  };

  return (
    <AppLayout rightVariant="profile">
      <div className="space-y-4">
        {!isAuthenticated && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-4 text-sm">
            {t("You are viewing a demo profile. Changes are not saved to an account until you sign in.")}{" "}
            <Link to="/login" className="font-semibold text-primary hover:underline">{t("Sign in")}</Link>
          </div>
        )}
        {/* ---------------- Header ---------------- */}
        <div className="card-elevated overflow-hidden">
          <CoverUpload />
          <div className="px-6 pb-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="-mt-14"><AvatarUpload size="lg" /></div>
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept=".pdf,.doc,.docx,.txt" onChange={onUpload} className="hidden" disabled={uploadingResume || parsing} />
                <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploadingResume || parsing}>
                  {uploadingResume || parsing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileUp className="mr-2 h-4 w-4" />}
                  {uploadingResume ? t("Uploading...") : parsing ? t("profile.parsing") : t("profile.uploadResume")}
                </Button>
                <Button variant="outline" asChild>
                  <a href={`mailto:${professional.email}`}><Mail className="mr-2 h-4 w-4" />{t("profile.contact")}</a>
                </Button>
                <EditProfileDialog trigger={<Button><Edit className="mr-2 h-4 w-4" />{t("common.edit")}</Button>} />
              </div>
            </div>
            <div className="mt-4">
              <h1 className="text-2xl font-bold">{candidate.name}</h1>
              <p className="text-base text-muted-foreground">{candidate.title}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span className="flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{professional.company}</span>
                <span className="flex items-center gap-1"><IdCard className="h-3.5 w-3.5" />{professional.department}</span>
                <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{candidate.location}</span>
                <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{professional.email}</span>
                <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{professional.phone}</span>
              </div>
              <div className="mt-4 max-w-md">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">{t("profile.completion")}</span>
                  <span className="font-semibold text-primary">{profileCompletion}%</span>
                </div>
                <Progress value={profileCompletion} className="mt-1.5 h-2" />
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {role === "employer" ? (
                  <>
                    <Badge className="bg-primary/15 text-primary hover:bg-primary/20"><Briefcase className="mr-1 h-3 w-3" />{t("Actively Hiring")}</Badge>
                    <Badge variant="secondary">{employerProfile?.industry || t("Technology Employer")}</Badge>
                    <Badge variant="secondary">{employerProfile?.companySize || t("Verified Company")}</Badge>
                  </>
                ) : role === "admin" ? (
                  <>
                    <Badge className="bg-amber-500/15 text-amber-600 border border-amber-500/30"><Sparkles className="mr-1 h-3 w-3" />{t("System Administrator")}</Badge>
                    <Badge variant="secondary">{t("Platform Oversight")}</Badge>
                    <Badge variant="secondary">{t("Full Access")}</Badge>
                  </>
                ) : (
                  <>
                    <Badge className="bg-primary/15 text-primary hover:bg-primary/20"><Sparkles className="mr-1 h-3 w-3" />{t("profile.openToWork")}</Badge>
                    <Badge variant="secondary">{t("profile.availableNow")}</Badge>
                    <Badge variant="secondary">{professional.employmentType}</Badge>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <Stat label={t("side.profileViews")} value={profileViews} />
          {role === "employer" ? (
            <Stat label={t("Employer Status")} value={t("Verified Recruiter")} />
          ) : role === "admin" ? (
            <Stat label={t("Platform Role")} value={t("Admin Oversight")} />
          ) : (
            <Stat label={t("profile.applicationsSent")} value={applications.length} />
          )}
          <Stat label={t("side.searchAppearances")} value={candidate.searchAppearances} />
        </div>

        {/* ---------------- About ---------------- */}
        <Section title={t("profile.about")} icon={<FileText className="h-4 w-4 text-primary" />} actionEl={<EditProfileDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Edit className="mr-1 h-4 w-4" />{t("common.edit")}</Button>} />}>
          <p className="text-sm leading-relaxed">{candidate.bio}</p>
          {professional.careerSummary && (
            <>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("profile.careerSummary")}</p>
              <p className="mt-1 text-sm leading-relaxed">{professional.careerSummary}</p>
            </>
          )}
        </Section>

        {/* ---------------- Professional information ---------------- */}
        <Section
          title={t("profile.professional")}
          icon={<IdCard className="h-4 w-4 text-primary" />}
          actionEl={<EditProfessionalDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Edit className="mr-1 h-4 w-4" />{t("profile.editInfo")}</Button>} />}
        >
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t("profile.employeeId")} value={professional.employeeId} />
            <Field label={t("profile.department")} value={professional.department} />
            <Field label={t("profile.manager")} value={professional.manager} />
            <Field label={t("profile.joining")} value={professional.joiningDate} />
            <Field label={t("profile.employmentType")} value={professional.employmentType} />
            <Field label={t("profile.workStatus")} value={professional.workStatus} />
            <Field label={t("profile.company")} value={professional.company} />
            <Field label={t("profile.email")} value={professional.email} />
            <Field label={t("profile.phone")} value={professional.phone} />
          </dl>
        </Section>

        {/* ---------------- Experience ---------------- */}
        <Section
          title={t("profile.experience")}
          icon={<Briefcase className="h-4 w-4 text-primary" />}
          actionEl={<AddExperienceDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addExperience")}</Button>} />}
        >
          <div className="space-y-4">
            {candidate.experience.map((e, i) => (
              <div key={i} className="group flex gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted"><Briefcase className="h-4 w-4 text-muted-foreground" /></div>
                <div className="flex-1">
                  <p className="font-semibold">{e.role}{i === 0 && <Badge variant="secondary" className="ml-2 align-middle text-[10px]">{professional.workStatus}</Badge>}</p>
                  <p className="text-sm text-muted-foreground">{e.company} · {e.years}</p>
                  <p className="mt-1 text-sm">{e.desc}</p>
                </div>
                <button aria-label={t("common.remove")} onClick={() => { removeExperience(i); toast.success(t("Experience removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </div>
            ))}
            {candidate.experience.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Education ---------------- */}
        <Section
          title={t("profile.education")}
          icon={<GraduationCap className="h-4 w-4 text-primary" />}
          actionEl={<AddEducationDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addEducation")}</Button>} />}
        >
          <div className="space-y-4">
            {candidate.education.map((e, i) => (
              <div key={i} className="group flex gap-3">
                <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted"><GraduationCap className="h-4 w-4 text-muted-foreground" /></div>
                <div className="flex-1">
                  <p className="font-semibold">{e.school}</p>
                  <p className="text-sm text-muted-foreground">{e.degree} · {e.years}</p>
                  {e.gpa && <p className="text-sm text-primary">{e.gpa}</p>}
                </div>
                <button aria-label={t("common.remove")} onClick={() => { removeEducation(i); toast.success(t("Education removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </div>
            ))}
            {candidate.education.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Skills ---------------- */}
        <Section
          title={t("profile.skills")}
          icon={<Sparkles className="h-4 w-4 text-primary" />}
          actionEl={<AddSkillDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addSkill")}</Button>} />}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {candidate.skills.map((s) => {
              const meta = skillMeta[s];
              return (
                <div key={s} className="group flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                  <div className="flex-1">
                    <p className="text-sm font-medium">{s}</p>
                    <p className="text-xs text-muted-foreground">{meta?.level ?? t("Intermediate")} · {meta?.endorsements ?? 0} {t("endorsements")}</p>
                  </div>
                  <Button variant="ghost" size="sm" className="text-primary" onClick={() => { endorseSkill(s); toast.success(`${t("Endorsed")} ${s}`); }}>
                    <ThumbsUp className="mr-1 h-3.5 w-3.5" />{t("profile.endorse")}
                  </Button>
                  <button aria-label={t("common.remove")} onClick={() => { removeSkill(s); toast.success(`${t("Removed")} ${s}`); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><X className="h-4 w-4 text-muted-foreground" /></button>
                </div>
              );
            })}
            {candidate.skills.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Certifications ---------------- */}
        <Section
          title={t("profile.certifications")}
          icon={<Award className="h-4 w-4 text-primary" />}
          actionEl={<AddCertificationDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addCertification")}</Button>} />}
        >
          <ul className="space-y-3">
            {candidate.certifications.map((c) => {
              const m = certMeta[c];
              return (
                <li key={c} className="group flex items-start gap-3">
                  <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                  <div className="flex-1">
                    <p className="text-sm font-medium">{c}</p>
                    <p className="text-xs text-muted-foreground">
                      {[m?.org, m?.issued, m?.credId].filter(Boolean).join(" · ") || t("Add issuing organization & date")}
                    </p>
                    {m?.url && <a href={m.url} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-xs text-primary hover:underline">{t("Credential")} <ExternalLink className="h-3 w-3" /></a>}
                  </div>
                  <EditCertMetaDialog name={c} trigger={<Button variant="ghost" size="sm" className="text-primary">{t("common.edit")}</Button>} />
                  <button aria-label={t("common.remove")} onClick={() => { removeCertification(c); toast.success(t("Removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><X className="h-4 w-4 text-muted-foreground" /></button>
                </li>
              );
            })}
            {candidate.certifications.length === 0 && <Empty t={t} />}
          </ul>
        </Section>

        {/* ---------------- Projects ---------------- */}
        <Section
          title={t("profile.projects")}
          icon={<FolderGit2 className="h-4 w-4 text-primary" />}
          actionEl={<AddProjectDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addProject")}</Button>} />}
        >
          <div className="grid gap-3 sm:grid-cols-2">
            {projects.map((p, i) => (
              <div key={`${p.name}-${i}`} className="group rounded-lg border border-border p-3">
                <div className="flex items-start justify-between gap-2">
                  <p className="font-semibold">{p.name}</p>
                  <button aria-label={t("common.remove")} onClick={() => { removeProject(i); toast.success(t("Project removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
                </div>
                {p.desc && <p className="mt-1 text-sm text-muted-foreground">{p.desc}</p>}
                {p.tech && <p className="mt-2 text-xs"><span className="text-muted-foreground">{t("profile.techUsed")}: </span>{p.tech}</p>}
                <div className="mt-2 flex gap-3 text-xs">
                  {p.url && <a href={p.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{t("Live")} <ExternalLink className="h-3 w-3" /></a>}
                  {p.repo && <a href={p.repo} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline">{t("GitHub")} <ExternalLink className="h-3 w-3" /></a>}
                </div>
              </div>
            ))}
            {projects.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Achievements ---------------- */}
        <Section
          title={t("profile.achievements")}
          icon={<Trophy className="h-4 w-4 text-primary" />}
          actionEl={<AddAchievementDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addAchievement")}</Button>} />}
        >
          <ul className="space-y-3">
            {achievements.map((a, i) => (
              <li key={`${a.title}-${i}`} className="group flex items-start gap-3">
                <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{a.title}</p>
                  <p className="text-xs text-muted-foreground">{[a.kind, a.year].filter(Boolean).join(" · ")}</p>
                  {a.detail && <p className="mt-1 text-sm">{a.detail}</p>}
                </div>
                <button aria-label={t("common.remove")} onClick={() => { removeAchievement(i); toast.success(t("Achievement removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </li>
            ))}
            {achievements.length === 0 && <Empty t={t} />}
          </ul>
        </Section>

        {/* ---------------- Documents ---------------- */}
        <Section
          title={t("profile.documents")}
          icon={<FileText className="h-4 w-4 text-primary" />}
          actionEl={<AddDocumentDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addDocument")}</Button>} />}
        >
          <ul className="space-y-2">
            {documents.map((d, i) => (
              <li key={`${d.name}-${i}`} className="group flex items-center gap-3 rounded-lg border border-border px-3 py-2">
                <FileText className="h-4 w-4 text-primary" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{d.name}</p>
                  <p className="text-xs text-muted-foreground">{d.kind} · {d.added}</p>
                </div>
                {d.url && <a href={d.url} target="_blank" rel="noreferrer" className="text-xs text-primary hover:underline">{t("Open")}</a>}
                <button aria-label={t("common.remove")} onClick={() => { removeDocument(i); toast.success(t("Document removed")); }} className="opacity-0 transition group-hover:opacity-70 hover:opacity-100"><Trash2 className="h-4 w-4 text-muted-foreground" /></button>
              </li>
            ))}
            {documents.length === 0 && <Empty t={t} />}
          </ul>
        </Section>

        {/* ---------------- Languages ---------------- */}
        <Section
          title={t("profile.languages")}
          icon={<Languages className="h-4 w-4 text-primary" />}
          actionEl={<AddLanguageDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addLanguage")}</Button>} />}
        >
          <div className="flex flex-wrap gap-2">
            {languages.map((s) => (
              <Badge key={s} variant="secondary" className="group rounded-full px-3 py-1 text-xs font-medium">
                {s}
                <button aria-label={t("common.remove")} onClick={() => { removeLanguage(s); toast.success(`${t("Removed")} ${s}`); }} className="ml-1.5 opacity-0 transition group-hover:opacity-70 hover:opacity-100"><X className="h-3 w-3" /></button>
              </Badge>
            ))}
            {languages.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Interests ---------------- */}
        <Section
          title={t("profile.interests")}
          icon={<Heart className="h-4 w-4 text-primary" />}
          actionEl={<AddInterestDialog trigger={<Button variant="ghost" size="sm" className="text-primary"><Plus className="mr-1 h-4 w-4" />{t("profile.addInterest")}</Button>} />}
        >
          <div className="flex flex-wrap gap-2">
            {interests.map((s) => (
              <Badge key={s} variant="secondary" className="group rounded-full px-3 py-1 text-xs font-medium">
                {s}
                <button aria-label={t("common.remove")} onClick={() => { removeInterest(s); toast.success(`${t("Removed")} ${s}`); }} className="ml-1.5 opacity-0 transition group-hover:opacity-70 hover:opacity-100"><X className="h-3 w-3" /></button>
              </Badge>
            ))}
            {interests.length === 0 && <Empty t={t} />}
          </div>
        </Section>

        {/* ---------------- Activity ---------------- */}
        <Section title={t("profile.activity")} icon={<Sparkles className="h-4 w-4 text-primary" />} actionEl={null}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label={t("profile.postsShared")} value={myPosts} />
            <Stat label={t("profile.commentsMade")} value={myComments} />
            <Stat label={t("profile.savedItems")} value={savedPostIds.length} />
          </div>
        </Section>
      </div>
    </AppLayout>
  );
};

const Empty = ({ t }: { t: (k: string) => string }) => <p className="text-sm text-muted-foreground">{t("common.none")}</p>;

const Field = ({ label, value }: { label: string; value: string }) => (
  <div>
    <dt className="text-xs uppercase tracking-wide text-muted-foreground">{label}</dt>
    <dd className="mt-0.5 text-sm font-medium">{value || "—"}</dd>
  </div>
);

const Stat = ({ label, value }: { label: string; value: number | string }) => (
  <div className="card-elevated p-5">
    <p className="text-sm text-muted-foreground">{label}</p>
    <p className="mt-1 text-3xl font-bold text-primary">{value}</p>
  </div>
);

const Section = ({ title, icon, actionEl, children }: { title: string; icon: React.ReactNode; actionEl?: React.ReactNode; children: React.ReactNode }) => (
  <div className="card-elevated p-6">
    <div className="mb-4 flex items-center justify-between">
      <h2 className="flex items-center gap-2 text-lg font-semibold">{icon}{title}</h2>
      {actionEl}
    </div>
    {children}
  </div>
);

export default Profile;
