import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { authApi } from "@/lib/authApi";
import { useT } from "@/lib/language";

const ResetPassword = () => {
  const t = useT();
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (password.length < 6) {
      toast.error(t("Password must be at least 6 characters."));
      return;
    }
    if (password !== confirmPassword) {
      toast.error(t("Passwords do not match."));
      return;
    }

    setIsLoading(true);
    try {
      const response = await authApi.resetPassword({ token, newPassword: password });
      toast.success(response.message || t("Password reset successfully. You can now sign in."));
      navigate("/login", { replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t("Unable to reset your password."));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} />
      <div className="absolute -left-40 top-20 -z-10 h-96 w-96 rounded-full bg-primary/30 blur-[120px]" />
      <main className="mx-auto flex min-h-screen max-w-md items-center px-4 py-12">
        <div className="card-elevated w-full p-8">
          <Link to="/" className="mb-6 inline-flex items-center gap-2">
            <img src="/favicon.png" alt="" className="h-10 w-10 rounded-xl object-cover" />
            <span className="text-lg font-bold">GoldHire</span>
          </Link>
          <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <h1 className="text-2xl font-bold">{t("Choose a new password")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("Enter your new password and confirm it below.")}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <Label htmlFor="new-password">{t("New password")}</Label>
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="confirm-password">{t("Confirm password")}</Label>
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                minLength={6}
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                className="mt-1.5"
              />
            </div>
            <Button type="submit" size="lg" disabled={isLoading} className="w-full font-semibold glow-gold">
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("Updating password...")}
                </>
              ) : (
                t("Reset password")
              )}
            </Button>
          </form>
          <p className="mt-5 text-center text-sm text-muted-foreground">
            <Link to="/login" className="font-semibold text-primary hover:underline">
              {t("Back to sign in")}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;
