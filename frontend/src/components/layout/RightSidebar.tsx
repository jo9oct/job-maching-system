import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell, BookOpen, Briefcase, Building2, Crown, MapPin, Megaphone, MessageCircle, Search, Sparkles, TrendingUp, UserPlus, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { trendingSkills } from "@/lib/mockData";
import { useApp } from "@/store/AppStore";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { AdSlot } from "@/components/ads/AdSlot";
import { toast } from "sonner";
import { userApi } from "@/lib/userApi";
import { useT } from "@/lib/language";
import { DEFAULT_PROFILE_COVER } from "@/lib/profileMedia";

export type RightVariant = "feed" | "jobs" | "profile" | "companyProfile" | "messages" | "network" | "applications" | "notifications" | "saved" | "employer" | "admin";

export const RightSidebar = ({ variant = "feed" }: { variant?: RightVariant }) => {
  const { isVip } = useApp();
  const t = useT();
  return (
    <aside className="hidden w-full max-w-[320px] shrink-0 xl:block">
      <div className="sticky top-20 space-y-4">
        {renderForVariant(variant)}
        {variant !== "admin" && <AdSlot compact placement="sidebar" />}
        {!isVip && variant !== "admin" && (
          <div className="card-elevated relative overflow-hidden p-5 bg-gradient-to-br from-primary/15 via-card to-card">
            <Badge className="mb-2 bg-muted text-[10px] text-muted-foreground" variant="secondary">
              <Megaphone className="mr-1 h-3 w-3" />{t("Sponsored")}
            </Badge>
            <Sparkles className="absolute right-4 top-4 h-16 w-16 text-primary/10" />
            <h3 className="text-base font-bold leading-tight">{t("Become a GoldHire VIP")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{t("Get featured in employer searches and instant 80%+ match alerts.")}</p>
            <VipUpgradeDialog trigger={<Button size="sm" className="mt-3 w-full font-semibold hover:bg-primary/90"><Crown className="mr-1.5 h-4 w-4" />{t("Upgrade →")}</Button>} />
          </div>
        )}
        <p className="text-center text-[10px] text-muted-foreground">© 2026 GoldHire · {t("About")} · {t("Help")} · {t("Privacy")}</p>
      </div>
    </aside>
  );
};

const renderForVariant = (v: RightVariant) => {
  switch (v) {
    case "jobs": return <JobsSide />;
    case "profile": return <ProfileSide />;
    case "companyProfile": return <CompanyProfileSide />;
    case "messages": return <MessagesSide />;
    case "network": return <NetworkSide />;
    case "applications": return <ApplicationsSide />;
    case "notifications": return <NotifSide />;
    case "saved": return <SavedSide />;
    case "employer": return <EmployerSide />;
    case "admin": return <AdminSide />;
    case "feed":
    default: return <FeedSide />;
  }
};

/* ---------- variants ---------- */

const Card = ({ children }: { children: React.ReactNode }) => <div className="card-elevated p-4">{children}</div>;
const CardTitle = ({ icon, title }: { icon: React.ReactNode; title: React.ReactNode }) => (
  <div className="mb-3 flex items-center gap-2"><span className="text-primary">{icon}</span><h3 className="text-sm font-semibold">{title}</h3></div>
);

const FeedSide = () => {
  const { notifications } = useApp();
  const t = useT();
  return (
    <>
      <Card>
        <CardTitle icon={<TrendingUp className="h-4 w-4" />} title={t("Trending Skills")} />
        <ul className="space-y-2.5">
          {trendingSkills.map((s) => (
            <li key={s.name} className="flex items-center justify-between text-sm">
              <span className="font-medium"># {s.name}</span><span className="text-xs font-semibold text-success">{s.growth}</span>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <h3 className="mb-3 text-sm font-semibold">{t("Recent Activity")}</h3>
        <ul className="space-y-3">
          {notifications.slice(0, 3).map((n) => (
            <li key={n.id} className="flex gap-2.5 text-xs">
              <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-primary" />
              <div className="min-w-0"><p className="font-medium leading-snug">{n.title}</p><p className="text-muted-foreground">{n.time}</p></div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
};

const JobsSide = () => {
  const t = useT();
  const navigate = useNavigate();
  const [followedCompanies, setFollowedCompanies] = useState<string[]>([]);
  const [isLoadingFollowedCompanies, setIsLoadingFollowedCompanies] = useState(true);
  const [savingCompany, setSavingCompany] = useState<string | null>(null);
  const savedSearches = [
    { label: "Frontend · Remote", params: { q: "Frontend", workMode: "remote" } },
    { label: "Internship · Berlin", params: { employmentType: "Internship", location: "Berlin" } },
    { label: "React Native · Worldwide", params: { q: "React Native", workMode: "remote" } },
  ];
  const companies = ["Acme Studios", "Vertex Cloud", "Quanta Labs", "Orbit Apps"];

  useEffect(() => {
    let cancelled = false;
    void userApi.getMyProfile()
      .then(({ user }) => {
        if (!cancelled) setFollowedCompanies(user.followedCompanies || []);
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : t("Could not load followed companies."));
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingFollowedCompanies(false);
      });

    return () => {
      cancelled = true;
    };
  }, [t]);

  const toggleCompanyFollow = async (company: string) => {
    const isFollowing = followedCompanies.includes(company);
    const nextFollowedCompanies = isFollowing
      ? followedCompanies.filter((name) => name !== company)
      : [...followedCompanies, company];

    setSavingCompany(company);
    try {
      const updatedUser = await userApi.updateUser({
        followedCompanies: nextFollowedCompanies,
      });
      setFollowedCompanies(updatedUser.followedCompanies || nextFollowedCompanies);
      toast.success(isFollowing ? `${t("Unfollowed")} ${company}.` : `${t("Following")} ${company}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Could not update followed companies."));
    } finally {
      setSavingCompany(null);
    }
  };

  return (
    <>
      <Card>
        <CardTitle icon={<Search className="h-4 w-4" />} title={t("Saved searches")} />
        <ul className="space-y-2 text-sm">
          {savedSearches.map(({ label, params }) => (
            <li key={label} className="flex items-center justify-between">
              <span className="truncate">{t(label)}</span>
              <button
                className="text-xs font-semibold text-primary hover:underline"
                onClick={() => {
                  const search = new URLSearchParams(params).toString();
                  navigate({ pathname: "/jobs", search: `?${search}` });
                }}
              >
                {t("Run")}
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardTitle icon={<Building2 className="h-4 w-4" />} title={t("Top hiring companies")} />
        <ul className="space-y-3">
          {companies.map((c) => {
            const isFollowing = followedCompanies.includes(c);
            return (
              <li key={c} className="flex items-center gap-3 text-sm">
                <Avatar className="h-8 w-8 rounded-md"><AvatarImage src={`https://api.dicebear.com/7.x/shapes/svg?seed=${c}`} /><AvatarFallback className="rounded-md">{c[0]}</AvatarFallback></Avatar>
                <span className="flex-1 truncate">{c}</span>
                <Button
                  size="sm"
                  variant={isFollowing ? "secondary" : "ghost"}
                  className={`h-7 text-xs text-primary ${isFollowing ? "hover:bg-secondary/80" : "hover:bg-accent hover:text-accent-foreground"}`}
                  disabled={isLoadingFollowedCompanies || savingCompany !== null}
                  onClick={() => void toggleCompanyFollow(c)}
                >
                  {isLoadingFollowedCompanies
                    ? t("Loading...")
                    : savingCompany === c
                      ? t("Saving...")
                      : isFollowing
                        ? t("Following")
                        : `+ ${t("Follow")}`}
                </Button>
              </li>
            );
          })}
        </ul>
      </Card>
      <Card>
        <CardTitle icon={<MapPin className="h-4 w-4" />} title={t("Jobs near you")} />
        <p className="text-xs text-muted-foreground">{t("12 new openings within 25km of San Francisco this week.")}</p>
      </Card>
    </>
  );
};

const ProfileSide = () => {
  const { candidate } = useApp();
  const t = useT();
  const score = Math.min(100, 30 + candidate.skills.length * 4 + candidate.experience.length * 8 + candidate.education.length * 6 + candidate.certifications.length * 5);
  return (
    <>
      <Card>
        <CardTitle icon={<Sparkles className="h-4 w-4" />} title={t("Profile strength")} />
        <p className="mb-2 text-xs text-muted-foreground">{t(score >= 80 ? "All-star" : score >= 60 ? "Advanced" : "Intermediate")} — {t("keep going!")}</p>
        <Progress value={score} />
        <ul className="mt-3 space-y-1.5 text-xs text-muted-foreground">
          <li>✓ {t("Profile photo")}</li>
          <li>{candidate.experience.length ? "✓" : "•"} {t("Add experience")}</li>
          <li>{candidate.certifications.length ? "✓" : "•"} {t("Add certifications")}</li>
        </ul>
      </Card>
      <Card>
        <CardTitle icon={<Users className="h-4 w-4" />} title={t("Who viewed you")} />
        <p className="text-2xl font-bold text-primary">{candidate.profileViews}</p>
        <p className="text-xs text-muted-foreground">{t("in the last 90 days")}</p>
      </Card>
    </>
  );
};

const MessagesSide = () => {
  const t = useT();
  return (
  <Card>
    <CardTitle icon={<MessageCircle className="h-4 w-4" />} title={t("Messaging tips")} />
    <ul className="space-y-2 text-xs text-muted-foreground">
      <li>· {t("Personalize your first message — mention something specific.")}</li>
      <li>· {t("Keep it under 5 sentences.")}</li>
      <li>· {t("Always end with a clear question.")}</li>
    </ul>
  </Card>
  );
};

const NetworkSide = () => {
  const { incomingRequests, acceptRequest, declineRequest } = useApp();
  const t = useT();
  return (
    <Card>
      <CardTitle icon={<UserPlus className="h-4 w-4" />} title={<>{t("Invitations")} ({incomingRequests.length})</>} />
      {incomingRequests.length === 0 && <p className="text-xs text-muted-foreground">{t("No pending invites.")}</p>}
      <ul className="space-y-3">
        {incomingRequests.slice(0, 3).map((r) => (
          <li key={r.name} className="flex items-center gap-2">
            <Avatar className="h-9 w-9"><AvatarImage src={r.avatar} /><AvatarFallback>{r.name[0]}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{r.name}</p><p className="truncate text-[11px] text-muted-foreground">{r.role}</p></div>
            <Button size="icon" variant="ghost" className="h-7 w-7 hover:bg-accent hover:text-accent-foreground" title={t("Accept")} aria-label={t("Accept")} onClick={async () => { await acceptRequest(r.connectionId || r.name); toast.success(`${t("Connected with")} ${r.name}`); }}>✓</Button>
            <Button size="icon" variant="ghost" className="h-7 w-7 text-muted-foreground hover:bg-accent hover:text-accent-foreground" title={t("Decline")} aria-label={t("Decline")} onClick={async () => { await declineRequest(r.connectionId || r.name); toast.success(t("Invitation declined")); }}>✕</Button>
          </li>
        ))}
      </ul>
    </Card>
  );
};

const ApplicationsSide = () => {
  const { applications } = useApp();
  const t = useT();
  const buckets: Record<string, number> = {};
  applications.forEach((a) => { buckets[a.status] = (buckets[a.status] || 0) + 1; });
  return (
    <Card>
      <CardTitle icon={<Briefcase className="h-4 w-4" />} title={t("Application pipeline")} />
      <ul className="space-y-2 text-sm">
        {Object.entries(buckets).map(([k, v]) => (
          <li key={k} className="flex justify-between"><span className="text-muted-foreground">{k}</span><span className="font-semibold text-primary">{v}</span></li>
        ))}
      </ul>
    </Card>
  );
};

const NotifSide = () => {
  const t = useT();
  return (
  <Card>
    <CardTitle icon={<Bell className="h-4 w-4" />} title={t("Notification settings")} />
    <p className="text-xs text-muted-foreground">{t("Manage what you receive in")} <Link to="/settings" className="font-semibold text-primary hover:underline">{t("Settings")}</Link>.</p>
  </Card>
  );
};

const SavedSide = () => {
  const t = useT();
  return (
  <Card>
    <CardTitle icon={<BookOpen className="h-4 w-4" />} title={t("Saved tip")} />
    <p className="text-xs text-muted-foreground">{t("Saved jobs are private — only you can see them. Apply soon: most postings close within 14 days.")}</p>
  </Card>
  );
};

const EmployerSide = () => {
  const t = useT();
  return (
  <>
    <Card>
      <CardTitle icon={<TrendingUp className="h-4 w-4" />} title={t("Boost your job")} />
      <p className="text-xs text-muted-foreground">{t("Featured jobs get 4× more applicants on average.")}</p>
      <Button size="sm" className="mt-3 w-full hover:bg-primary/90" onClick={() => toast.success(t("Boost activated (demo)"))}>{t("Boost now")}</Button>
    </Card>
  </>
  );
};

const CompanyProfileSide = () => {
  const { employerProfile } = useApp();
  const t = useT();
  const profileItems = [
    { label: "Company name", complete: Boolean(employerProfile.companyName.trim()) },
    { label: "Industry", complete: Boolean(employerProfile.industry.trim()) },
    { label: "Description", complete: Boolean(employerProfile.description.trim()) },
    { label: "Company logo", complete: Boolean(employerProfile.logoUrl.trim()) },
    { label: "Cover image", complete: Boolean(employerProfile.coverImageUrl?.trim()) },
    { label: "Location", complete: Boolean(employerProfile.location.city || employerProfile.location.country) },
  ];
  const completion = Math.round(
    (profileItems.filter((item) => item.complete).length / profileItems.length) * 100
  );

  return (
    <>
      <Card>
        <CardTitle icon={<Building2 className="h-4 w-4" />} title={t("Company profile strength")} />
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{t("Profile completeness")}</span>
          <span className="font-semibold text-primary">{completion}%</span>
        </div>
        <Progress value={completion} />
        <ul className="mt-3 space-y-2 text-xs text-muted-foreground">
          {profileItems.map((item) => (
            <li key={item.label} className="flex items-center gap-2">
              <span className={item.complete ? "text-success" : "text-muted-foreground"}>
                {item.complete ? "✓" : "○"}
              </span>
              {t(item.label)}
            </li>
          ))}
        </ul>
      </Card>
      <Card>
        <CardTitle icon={<Users className="h-4 w-4" />} title={t("Company presence")} />
        <p className="text-xs leading-relaxed text-muted-foreground">
          {t("Keep your company details current to help candidates learn about your organization before applying.")}
        </p>
      </Card>
    </>
  );
};

const AdminSide = () => {
  const t = useT();
  return (
  <Card>
    <CardTitle icon={<Sparkles className="h-4 w-4" />} title={t("Quick actions")} />
    <p className="text-xs text-muted-foreground">{t("Use the admin sidebar on the left for full controls.")}</p>
  </Card>
  );
};
