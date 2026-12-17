import { Link, NavLink } from "react-router-dom";
import { Bell, Bookmark, Briefcase, Camera, FileImage, FileText, Home, LayoutDashboard, MessageCircle, MessageSquare, Settings, Sparkles, User, Crown } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useApp } from "@/store/AppStore";
import { VipUpgradeDialog } from "@/components/vip/VipUpgradeDialog";
import { AvatarUpload } from "@/components/profile/AvatarUpload";
import { useT } from "@/lib/language";
import { cn } from "@/lib/utils";
import { DEFAULT_PROFILE_AVATAR, DEFAULT_PROFILE_COVER } from "@/lib/profileMedia";

const userLinks = [
  { to: "/feed", label: "side.feed", icon: Home },
  { to: "/profile", label: "side.profile", icon: User },
  { to: "/applications", label: "side.applications", icon: FileText },
  { to: "/saved", label: "side.savedPosts", icon: Bookmark },
  { to: "/my-media", label: "My Media", icon: FileImage },
  { to: "/messages", label: "nav.messages", icon: MessageCircle },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
  { to: "/jobs", label: "side.browseJobs", icon: Briefcase },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
  { to: "/settings", label: "nav.settings", icon: Settings },
];

const employerLinks = [
  { to: "/employer", label: "nav.dashboard", icon: LayoutDashboard },
  { to: "/feed", label: "side.feed", icon: Home },
  { to: "/company-profile", label: "nav.companyProfile", icon: User },
  { to: "/applications", label: "side.applications", icon: FileText },
  { to: "/saved", label: "side.savedPosts", icon: Bookmark },
  { to: "/my-media", label: "My Media", icon: FileImage },
  { to: "/messages", label: "nav.messages", icon: MessageCircle },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
  { to: "/jobs", label: "side.browseJobs", icon: Briefcase },
  { to: "/my-jobs", label: "side.myJobs", icon: Briefcase },
  { to: "/feedback", label: "Feedback", icon: MessageSquare },
  { to: "/settings", label: "nav.settings", icon: Settings },
];

export const LeftSidebar = () => {
  const { candidate, employerProfile, isVip, role, liveConnections, incomingRequests } = useApp();
  const t = useT();
  const links = role === "employer" ? employerLinks : userLinks;
  const connectedCount = liveConnections.filter((c) => c.status === "accepted").length;
  const coverImage = role === "employer"
    ? employerProfile.coverImageUrl
    : candidate.cover;
  return (
    <aside className="hidden w-full max-w-[260px] shrink-0 lg:block">
      <div className="sticky top-20 space-y-4">
        <div className="card-elevated overflow-hidden">
          <div className="relative h-16 overflow-hidden bg-muted">
            <img
              src={coverImage || DEFAULT_PROFILE_COVER}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
          <div className="px-4 pb-4 pt-0">
            {role === "employer" ? (
              <Link
                to="/company-profile"
                aria-label={t("Edit company profile image")}
                className="group relative -mt-8 block h-16 w-16 overflow-hidden rounded-full ring-4 ring-card"
              >
                <img
                  src={employerProfile.logoUrl || candidate.avatar || DEFAULT_PROFILE_AVATAR}
                  alt={employerProfile.companyName || candidate.name || t("Profile photo")}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-0 grid place-items-center bg-black/55 opacity-0 transition group-hover:opacity-100">
                  <Camera className="h-5 w-5 text-white" />
                </span>
              </Link>
            ) : (
              <div className="-mt-8"><AvatarUpload /></div>
            )}
            <Link to="/profile" className="mt-2 block">
              <h3 className="font-semibold leading-tight hover:text-primary flex items-center gap-1.5">
                {candidate.name}
                {isVip && <Crown className="h-4 w-4 text-primary" />}
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">{candidate.title}</p>
            </Link>
            <div className="mt-3 space-y-1.5 border-t border-border pt-3 text-xs">
              <div className="flex justify-between"><span className="text-muted-foreground">{t("Profile views")}</span><span className="font-semibold text-primary">{candidate.profileViews}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">{t("Search appearances")}</span><span className="font-semibold text-primary">{candidate.searchAppearances}</span></div>
            </div>
          </div>
          {!isVip && (
            <div className="border-t border-border bg-gradient-to-br from-primary/15 to-transparent px-4 py-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" />
                <span className="text-xs font-medium">{t("Try VIP free for 7 days")}</span>
              </div>
              <VipUpgradeDialog trigger={<button className="mt-1 text-xs font-semibold text-primary hover:underline">{t("Upgrade now →")}</button>} />
            </div>
          )}
          {isVip && (
            <div className="border-t border-border bg-gradient-to-br from-primary/20 to-transparent px-4 py-3">
              <div className="flex items-center gap-2"><Crown className="h-4 w-4 text-primary" /><span className="text-xs font-semibold">{t("GoldHire VIP active")}</span></div>
              <p className="mt-0.5 text-[10px] text-muted-foreground">{t("Renews monthly · all perks unlocked")}</p>
            </div>
          )}
        </div>

        <nav className="card-elevated p-2">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" />{t(label)}
            </NavLink>
          ))}
        </nav>

        <Link to="/network" className="block card-elevated p-4 transition hover:border-primary/50">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">{t("My Network")}</h4>
            <Badge variant="secondary" className="bg-primary/15 text-primary">
              {connectedCount > 0 ? `+${connectedCount}` : "0"}
            </Badge>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {incomingRequests.length > 0
              ? `${incomingRequests.length} ${t(incomingRequests.length > 1 ? "pending invitations" : "pending invitation")}`
              : t("Expand your connections")}
          </p>
        </Link>
      </div>
    </aside>
  );
};
