import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Building2, Check, Loader2, User } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/store/AppStore";
import { authApi, backendRoleToFrontend } from "@/lib/authApi";
import { consumePendingAuthRedirect } from "@/lib/authRedirect";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/language";

const GoogleAuthCallback = () => {
  const t = useT();
  const navigate = useNavigate();
  const { setRole } = useApp();
  const [authenticatedUser, setAuthenticatedUser] = useState<{ role?: string; roleSelected?: boolean } | null>(null);
  const [selectedRole, setSelectedRole] = useState<"job_seeker" | "employer">("job_seeker");
  const [savingRole, setSavingRole] = useState(false);

  useEffect(() => {
    let active = true;

    authApi.checkAuth()
      .then((response) => {
        if (!response.user || !response.token) {
          throw new Error(t("Google sign-in did not return an authenticated session."));
        }

        if (!active) return;
        const role = backendRoleToFrontend(response.user.role);
        if (response.user.roleSelected === false) {
          setAuthenticatedUser(response.user);
          return;
        }
        setRole(role);
        navigate(consumePendingAuthRedirect(role), { replace: true });
      })
      .catch((error: unknown) => {
        if (!active) return;
        toast.error(error instanceof Error ? error.message : t("Unable to complete Google sign-in."));
        navigate("/login", { replace: true });
      });

    return () => {
      active = false;
    };
  }, [navigate, setRole, t]);

  const handleRoleContinue = async () => {
    setSavingRole(true);
    try {
      const response = await authApi.selectRole(selectedRole);
      if (!response.user) throw new Error(t("Role selection did not return an authenticated user."));
      const role = backendRoleToFrontend(response.user.role);
      setRole(role);
      toast.success(selectedRole === "employer" ? t("Employer workspace ready.") : t("Job seeker workspace ready."));
      navigate(consumePendingAuthRedirect(role), { replace: true });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : t("Failed to save your account role."));
    } finally {
      setSavingRole(false);
    }
  };

  if (authenticatedUser) {
    return (
      <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
        <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} />
        <div className="w-full max-w-xl rounded-3xl border border-border/70 bg-card p-6 shadow-[var(--shadow-elevated)] sm:p-8">
          <div className="mb-6 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl gold-gradient text-primary-foreground">
              <Check className="h-7 w-7" />
            </div>
            <h1 className="text-2xl font-bold">{t("Choose how you will use GoldHire")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("Select your account role before opening the dashboard.")}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setSelectedRole("job_seeker")}
              className={cn(
                "rounded-2xl border p-5 text-left transition",
                selectedRole === "job_seeker"
                  ? "border-primary bg-primary/5 shadow-[var(--shadow-gold)]"
                  : "border-border hover:border-primary/50"
              )}
            >
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                <User className="h-5 w-5" />
              </div>
              <p className="font-semibold">{t("Job Seeker")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("Find jobs, apply, and build your career.")}</p>
              {selectedRole === "job_seeker" && <Check className="mt-3 h-4 w-4 text-primary" />}
            </button>

            <button
              type="button"
              onClick={() => setSelectedRole("employer")}
              className={cn(
                "rounded-2xl border p-5 text-left transition",
                selectedRole === "employer"
                  ? "border-primary bg-primary/5 shadow-[var(--shadow-gold)]"
                  : "border-border hover:border-primary/50"
              )}
            >
              <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                <Building2 className="h-5 w-5" />
              </div>
              <p className="font-semibold">{t("Employer")}</p>
              <p className="mt-1 text-xs text-muted-foreground">{t("Post jobs and manage candidate applications.")}</p>
              {selectedRole === "employer" && <Check className="mt-3 h-4 w-4 text-primary" />}
            </button>
          </div>

          <Button className="mt-6 w-full" size="lg" onClick={handleRoleContinue} disabled={savingRole}>
            {savingRole ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            {t("Continue to dashboard")}
          </Button>
        </div>
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-background">
      <div className="flex items-center gap-3 text-sm text-muted-foreground" role="status">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t("Completing Google sign-in...")}
      </div>
    </main>
  );
};

export default GoogleAuthCallback;
