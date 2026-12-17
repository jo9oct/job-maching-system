import { useEffect, type ReactNode } from "react";
import { Link, NavLink } from "react-router-dom";
import { Menu, Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useTheme } from "@/components/providers/ThemeContext";
import { useLanguage } from "@/lib/language";
import { useApp } from "@/store/AppStore";
import { tokenStorage } from "@/lib/authApi";
import { getRoleHome } from "@/lib/authRedirect";

const publicLinks = [
  { to: "/", label: "Home", end: true },
  { to: "/jobs", label: "Find Jobs" },
  { to: "/about", label: "About Us" },
  { to: "/how-it-works", label: "How It Works" },
  { to: "/pricing", label: "Pricing" },
  { to: "/contact", label: "Contact Us" },
];

const footerSections = [
  {
    title: "Platform",
    links: [
      ["About Us", "/about"],
      ["How It Works", "/how-it-works"],
      ["Find Jobs", "/jobs"],
      ["Pricing", "/pricing"],
    ],
  },
  {
    title: "Support",
    links: [
      ["FAQ", "/faq"],
      ["Help Center", "/help"],
      ["Contact Us", "/contact"],
      ["Feedback", "/feedback"],
    ],
  },
  {
    title: "Legal",
    links: [
      ["Privacy Policy", "/privacy"],
      ["Terms & Conditions", "/terms"],
      ["Cookie Policy", "/cookies"],
    ],
  },
  {
    title: "Account",
    links: [
      ["Login", "/login"],
      ["Sign Up", "/signup"],
    ],
  },
];

type Props = {
  children: ReactNode;
  title: string;
  description: string;
};

export const PublicLayout = ({ children, title, description }: Props) => {
  const { theme, toggleTheme } = useTheme();
  const { code, t } = useLanguage();
  const { role } = useApp();
  const authenticated = Boolean(tokenStorage.get());

  useEffect(() => {
    document.title = title;
    let descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (!descriptionMeta) {
      descriptionMeta = document.createElement("meta");
      descriptionMeta.name = "description";
      document.head.appendChild(descriptionMeta);
    }
    descriptionMeta.content = description;
  }, [code, description, title]);

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
      isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6">
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="md:hidden" aria-label={t("Open menu")}>
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-80">
              <SheetHeader>
                <SheetTitle className="text-left">{t("GoldHire")}</SheetTitle>
                <SheetDescription className="sr-only">{t("Navigate to a public page or account.")}</SheetDescription>
              </SheetHeader>
              <nav className="mt-6 flex flex-col gap-1" aria-label={t("Public navigation")}>
                {publicLinks.map(({ to, label, end }) => (
                  <SheetClose asChild key={to}>
                    <NavLink to={to} end={end} className={navClass}>
                      {t(label)}
                    </NavLink>
                  </SheetClose>
                ))}
                <div className="my-2 border-t border-border" />
                <SheetClose asChild>
                  <Link className={navClass({ isActive: false })} to="/login">{t("Login")}</Link>
                </SheetClose>
                <SheetClose asChild>
                  <Link className={navClass({ isActive: false })} to="/signup">{t("Sign Up")}</Link>
                </SheetClose>
              </nav>
            </SheetContent>
          </Sheet>

          <Link to="/" className="flex shrink-0 items-center gap-2" aria-label={t("GoldHire home")}>
            <img src="/favicon.png" alt="" className="h-9 w-9 rounded-xl object-cover" />
            <span className="text-lg font-bold tracking-tight">GoldHire</span>
          </Link>

          <nav className="ml-auto hidden items-center gap-1 md:flex" aria-label={t("Public navigation")}>
            {publicLinks.map(({ to, label, end }) => (
              <NavLink key={to} to={to} end={end} className={navClass}>
                {t(label)}
              </NavLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2 md:ml-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={t("Toggle theme")}
              title={t("Toggle theme")}
            >
              {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {authenticated ? (
              <Button asChild size="sm" className="hidden sm:inline-flex">
                <Link to={getRoleHome(role)}>{t("Open workspace")}</Link>
              </Button>
            ) : (
              <>
                <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
                  <Link to="/login">{t("Login")}</Link>
                </Button>
                <Button asChild size="sm" className="font-semibold">
                  <Link to="/signup">{t("Sign Up")}</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="app-content mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:py-12">
        {children}
      </main>

      <footer className="border-t border-border bg-card/60">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-1">
              <Link to="/" className="flex items-center gap-2">
                <img src="/favicon.png" alt="" className="h-9 w-9 rounded-xl object-cover" />
                <span className="text-lg font-bold">GoldHire</span>
              </Link>
              <p className="mt-3 max-w-xs text-sm text-muted-foreground">
                {t("Connecting job seekers and employers through skill-first job matching.")}
              </p>
            </div>
            {footerSections.map((section) => (
              <div key={section.title}>
                <h2 className="text-sm font-semibold">{t(section.title)}</h2>
                <ul className="mt-3 space-y-2">
                  {section.links.map(([label, path]) => (
                    <li key={path}>
                      <Link to={path} className="text-sm text-muted-foreground transition-colors hover:text-primary">
                        {t(label)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <div className="mt-8 border-t border-border pt-5 text-xs text-muted-foreground">
            © {new Date().getFullYear()} GoldHire. {t("All rights reserved.")}
          </div>
        </div>
      </footer>
    </div>
  );
};
