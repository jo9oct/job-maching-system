import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Bell, CalendarDays, FileImage, Home, MessageSquare, Moon, Search, Settings, Sun, Users, LogOut, User, Crown, Globe, ChevronDown, Menu, LayoutDashboard, Briefcase } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { useTheme } from "@/components/providers/ThemeContext";
import { useApp } from "@/store/AppStore";
import { LANGUAGES, useLanguage } from "@/lib/language";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { authApi } from "@/lib/authApi";

const userNav = [
  { to: "/feed", label: "nav.home", icon: Home },
  { to: "/network", label: "nav.matches", icon: Users },
  { to: "/jobs", label: "nav.sessions", icon: CalendarDays },
  { to: "/messages", label: "nav.messages", icon: MessageSquare },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
];

// Employers get a Dashboard entry; "Home" shows the normal post feed (no Sessions).
const employerNav = [
  { to: "/employer", label: "nav.dashboard", icon: LayoutDashboard },
  { to: "/feed", label: "nav.home", icon: Home },
  { to: "/network", label: "nav.matches", icon: Users },
  { to: "/jobs", label: "side.browseJobs", icon: Briefcase },
  { to: "/my-jobs", label: "side.myJobs", icon: CalendarDays },
  { to: "/messages", label: "nav.messages", icon: MessageSquare },
  { to: "/notifications", label: "nav.notifications", icon: Bell },
];

// Administrators stay in the Admin Console.
const adminNav = [
  { to: "/admin", label: "nav.dashboard", icon: LayoutDashboard },
];

export const TopNav = () => {
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { unreadNotifCount, candidate, role, isVip, setRole, messages } = useApp();
  const { code: langCode, setLanguage, t } = useLanguage();
  const [q, setQ] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = role === "admin" ? adminNav : role === "employer" ? employerNav : userNav;
  const homePath = role === "admin" ? "/admin" : role === "employer" ? "/employer" : "/feed";
  const unreadMsgCount = messages.reduce((s, c) => s + (c.unread || 0), 0);
  const badgeFor = (to: string) => (to === "/notifications" ? unreadNotifCount : to === "/messages" ? unreadMsgCount : 0);

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const v = q.trim();
    if (!v) return;
    navigate(`/search?q=${encodeURIComponent(v)}`);
    setQ("");
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-background/95 backdrop-blur-xl">
      <div className="mx-auto flex h-[68px] max-w-7xl items-center gap-4 px-4 lg:gap-6">
        {/* Mobile menu */}
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full hover:bg-accent hover:text-accent-foreground lg:hidden" aria-label={t("Open menu")}>
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0">
            <nav className="mt-10 flex flex-col p-3">
              {navItems.map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                    isActive && "bg-primary/10 text-primary",
                  )}
                >
                  <Icon className="h-5 w-5" strokeWidth={1.8} />
                  <span className="flex-1">{t(label)}</span>
                  {badgeFor(to) > 0 && (
                    <span className="grid h-5 min-w-[20px] place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground">{badgeFor(to)}</span>
                  )}
                </NavLink>
              ))}
              {role !== "admin" && (
                <NavLink
                  to="/feedback"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                    isActive && "bg-primary/10 text-primary",
                  )}
                >
                  <MessageSquare className="h-5 w-5" strokeWidth={1.8} />
                  <span className="flex-1">{t("Feedback")}</span>
                </NavLink>
              )}
              {role !== "admin" && (
                <NavLink
                  to="/my-media"
                  onClick={() => setMenuOpen(false)}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
                    isActive && "bg-primary/10 text-primary",
                  )}
                >
                  <FileImage className="h-5 w-5" strokeWidth={1.8} />
                  <span className="flex-1">{t("My Media")}</span>
                </NavLink>
              )}
            </nav>
          </SheetContent>
        </Sheet>

        <Link to={homePath} className="flex shrink-0 items-center gap-3">
          <img src="/favicon.png" alt="" className="h-10 w-10 rounded-xl object-cover shadow-[var(--shadow-gold)]" />
          <span className="hidden text-[20px] font-bold tracking-tight sm:block">GoldHire</span>
        </Link>

        <form onSubmit={onSearch} className="relative hidden min-w-0 flex-1 md:block lg:max-w-[530px]">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t("nav.search")}
            className="h-11 rounded-full border border-border/70 bg-secondary/60 pl-11 text-[15px] placeholder:text-muted-foreground/80 focus-visible:ring-1 focus-visible:ring-primary/40"
          />
        </form>

        <nav className="ml-auto flex items-center gap-1">
          <div className="hidden items-center gap-1 lg:flex">
            {navItems.map(({ to, label, icon: Icon }) => {
              const badge = badgeFor(to);
              return (
                <NavLink
                  key={to}
                  to={to}
                  className={({ isActive }) => cn(
                    "relative flex h-[68px] items-center justify-center px-3 text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground",
                    isActive && "text-primary hover:text-primary",
                  )}
                >
                  {({ isActive }) => (
                    <div className="relative flex h-full w-fit flex-col items-center justify-center gap-1">
                      <span className="relative">
                        <Icon className="h-[21px] w-[21px]" strokeWidth={1.9} />
                        {badge > 0 && (
                          <span className="absolute -right-2.5 -top-2 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">{badge}</span>
                        )}
                      </span>
                      <span>{t(label)}</span>
                      {isActive && (
                        <span className="pointer-events-none absolute bottom-2.5 left-0 h-[10px] w-full rounded-b-full border-b-2 border-l-2 border-r-2 border-primary" />
                      )}
                    </div>
                  )}
                </NavLink>
              );
            })}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="h-10 w-10 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground" title={t("Language")}>
                <Globe className="h-5 w-5" strokeWidth={1.8} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-48">
              <DropdownMenuLabel>{t("nav.language")}</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {LANGUAGES.map((l) => (
                <DropdownMenuItem
                  key={l.code}
                  onClick={() => { setLanguage(l.code); toast.success(`${t("Language set to")} ${l.label}`); }}
                  className={cn("gap-2", langCode === l.code && "text-primary focus:text-primary")}
                >
                  <span>{l.flag}</span>
                  <span className="flex-1">{l.label}</span>
                  <span className="text-xs text-muted-foreground">{l.native}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant="ghost" size="icon" onClick={toggleTheme} className="h-10 w-10 rounded-full text-primary hover:bg-primary/10" title={t("Toggle theme")}>
            {theme === "dark" ? <Sun className="h-5 w-5" strokeWidth={1.8} /> : <Moon className="h-5 w-5" strokeWidth={1.8} />}
          </Button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="ml-0.5 flex items-center gap-1 rounded-full p-0.5 transition-colors hover:bg-muted">
                <span className="relative">
                  <Avatar className="h-9 w-9">
                    <AvatarImage src={candidate.avatar} />
                    <AvatarFallback className="gold-gradient text-sm font-bold text-primary-foreground">{candidate.name[0]}</AvatarFallback>
                  </Avatar>
                  {isVip && <Crown className="absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 text-primary" />}
                </span>
                <ChevronDown className="h-4 w-4 text-muted-foreground" />
              </button>
            </DropdownMenuTrigger>

            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel>
                <div className="flex items-center gap-3">
                  <Avatar className="h-10 w-10"><AvatarImage src={candidate.avatar} /><AvatarFallback>{candidate.name[0]}</AvatarFallback></Avatar>
                  <div>
                    <p className="text-sm font-semibold flex items-center gap-1">{candidate.name}{isVip && <Crown className="h-3.5 w-3.5 text-primary" />}</p>
                    <p className="text-xs font-normal text-muted-foreground capitalize">{role}{isVip ? " · VIP" : ""}</p>
                  </div>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              {role === "admin" && (
                <DropdownMenuItem onClick={() => navigate("/admin")} className="font-semibold text-primary">
                  <LayoutDashboard className="mr-2 h-4 w-4" />{t("Admin Console")}
                </DropdownMenuItem>
              )}
              {role === "employer" && (
                <DropdownMenuItem onClick={() => navigate("/employer")} className="font-semibold text-primary">
                  <LayoutDashboard className="mr-2 h-4 w-4" />{t("Employer Dashboard")}
                </DropdownMenuItem>
              )}
              {role === "user" && (
                <DropdownMenuItem onClick={() => navigate("/applications")}>
                  <CalendarDays className="mr-2 h-4 w-4" />{t("My Applications")}
                </DropdownMenuItem>
              )}
              {role !== "admin" && (
                <>
                  <DropdownMenuItem onClick={() => navigate(role === "employer" ? "/company-profile" : "/profile")}>
                    <User className="mr-2 h-4 w-4" />{t(role === "employer" ? "nav.companyProfile" : "nav.profile")}
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => navigate("/settings")}><Settings className="mr-2 h-4 w-4" />{t("nav.settings")}</DropdownMenuItem>
                </>
              )}
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onClick={async () => {
                  try {
                    await authApi.logout();
                  } catch {
                    // ignore
                  }
                  setRole("user");
                  toast.success(t("Logged out"));
                  navigate("/login");
                }}
                className="text-destructive focus:text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" />{t("nav.logout")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>
      </div>
    </header>
  );
};
