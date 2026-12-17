import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Eye, EyeOff, User as UserIcon, Building2, Check, MailCheck, Loader2, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { toast } from "sonner";
import { useApp } from "@/store/AppStore";
import { authApi, backendRoleToFrontend, getGoogleAuthUrl } from "@/lib/authApi";
import { cn } from "@/lib/utils";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { getPostLoginDestination, savePendingAuthRedirect } from "@/lib/authRedirect";
import { useT } from "@/lib/language";

const roleOptions = [
  {
    id: "user" as const,
    icon: UserIcon,
    title: "I'm a Candidate",
    desc: "I'm looking for jobs and want to grow my career.",
    perks: ["Build a skill-based profile", "AI job matches", "Apply with one click"],
  },
  {
    id: "employer" as const,
    icon: Building2,
    title: "I'm an Employer",
    desc: "I want to post jobs and hire talented graduates.",
    perks: ["Post jobs in seconds", "AI-ranked candidates", "Employer dashboard & analytics"],
  },
];

const Signup = () => {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { setRole, systemSettings, systemSettingsLoading } = useApp();
  const [showPwd, setShowPwd] = useState(false);
  const [picked, setPicked] = useState<"user" | "employer">("user");
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    userName: "",
    email: "",
    phone: "",
    password: "",
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isAwaitingVerification, setIsAwaitingVerification] = useState(false);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const verificationAttemptRef = useRef(false);
  const registrationClosed = systemSettings.registrationOpen === false;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (registrationClosed) {
      toast.error(t("New account registration is currently disabled."));
      return;
    }
    if (!form.firstName.trim() || !form.lastName.trim() || !form.email.trim()) {
      toast.error(t("Please fill all required name and email fields."));
      return;
    }
    if (form.password.length < 8) {
      toast.error(t("Password must be at least 8 characters."));
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.register({
        firstName: form.firstName,
        lastName: form.lastName,
        userName: form.userName || undefined,
        email: form.email,
        phone: form.phone || undefined,
        password: form.password,
        role: picked,
      });

      setRole(picked);
      const requiresEmailVerification = res.data?.requiresEmailVerification
        ?? res.requiresEmailVerification
        ?? systemSettings.emailVerificationRequired !== false;
      if (!requiresEmailVerification) {
        toast.success(t("Account created successfully. Email verification is not required."));
        navigate(getPostLoginDestination(location.state, picked), { replace: true });
        return;
      }
      toast.success(t("Account registered successfully!"), {
        description: res.message || t("A verification code has been dispatched to your email."),
      });
      setVerifyCode("");
      setIsAwaitingVerification(true);
    } catch (err: unknown) {
      const alreadyExists = err instanceof Error
        && "code" in err
        && err.code === "ACCOUNT_EXISTS_AUTH_REQUIRED";
      toast.error(
        alreadyExists
          ? t("This email already has an account. Sign in, then add the other workspace from your account menu.")
          : err instanceof Error
            ? err.message
            : t("Registration failed. Please check your details.")
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyConfirm = async (code: string) => {
    if (code.length !== 6 || verificationAttemptRef.current) {
      return;
    }

    verificationAttemptRef.current = true;
    setVerifyLoading(true);
    try {
      const res = await authApi.verifyEmail({
        email: form.email,
        verificationCode: code,
      });
      toast.success(t("Email verified successfully! Welcome to GoldHire."), {
        description: res.message,
      });
      setIsAwaitingVerification(false);
      navigate(getPostLoginDestination(location.state, picked), { replace: true });
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Verification failed. Please check the code."));
      setVerifyCode("");
    } finally {
      verificationAttemptRef.current = false;
      setVerifyLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!form.email) {
      toast.error(t("Account email is missing."));
      return;
    }

    setResendLoading(true);
    try {
      const res = await authApi.resendVerificationCode(form.email);
      toast.success(res.message || `New verification code dispatched to ${form.email}`);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : t("Failed to resend code."));
    } finally {
      setResendLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="absolute inset-0 -z-10" style={{ background: "var(--gradient-hero)" }} />
      <div className="absolute -left-40 top-20 -z-10 h-96 w-96 rounded-full bg-primary/30 blur-[120px]" />
      <Link to="/" className="absolute left-4 top-4 z-10 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" />
        {t("Back")}
      </Link>

      <div className="mx-auto grid min-h-screen max-w-5xl items-center gap-8 px-4 py-12 lg:grid-cols-[1.1fr_1fr]">
        {/* Role picker */}
        <div className="animate-fade-in">
          <Link to="/" className="mb-6 inline-flex items-center gap-2">
            <img src="/favicon.png" alt="" className="h-10 w-10 rounded-xl object-cover" />
            <span className="text-lg font-bold">GoldHire</span>
          </Link>
          <h1 className="text-3xl font-bold">{t("Create your account")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("First, select your role. You can switch between candidate and employer anytime.")}
          </p>
          {registrationClosed && (
            <p role="status" className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-900 dark:text-amber-200">
              {t("New account registration is currently closed. Please try again later.")}
            </p>
          )}

          <div className="mt-5 space-y-3">
            {roleOptions.map((r) => {
              const active = picked === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setPicked(r.id)}
                  className={cn(
                    "w-full rounded-2xl border p-5 text-left transition",
                    active
                      ? "border-primary bg-primary/5 shadow-[var(--shadow-gold)]"
                      : "border-border hover:border-primary/50",
                  )}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={cn(
                        "grid h-11 w-11 shrink-0 place-items-center rounded-xl",
                        active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      <r.icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-semibold">{t(r.title)}</p>
                        {active && <Check className="h-5 w-5 text-primary" />}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{t(r.desc)}</p>
                      <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                        {r.perks.map((p) => (
                          <li key={p} className="flex items-center gap-1.5">
                            <Check className="h-3 w-3 text-primary" />
                            {t(p)}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Form */}
        <div className="animate-scale-in">
          <div className="card-elevated p-6">
            {isAwaitingVerification ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setVerifyCode("");
                    setIsAwaitingVerification(false);
                  }}
                  className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"
                >
                  <ArrowLeft className="h-4 w-4" />
                  {t("Back to registration")}
                </button>
                <div className="mb-4 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <MailCheck className="h-5 w-5" />
                </div>
                <h2 className="text-xl font-bold">{t("Verify your email")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("Enter the 6-digit code sent to")} <strong>{form.email}</strong>. {t("Verification will start automatically.")}
                </p>
                <div className="mt-6 flex justify-center">
                  <InputOTP
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    value={verifyCode}
                    onChange={(value) => {
                      setVerifyCode(value);
                      if (value.length === 6) {
                        void handleVerifyConfirm(value);
                      }
                    }}
                    disabled={verifyLoading}
                    aria-label={t("6-digit email verification code")}
                  >
                    <InputOTPGroup className="gap-2">
                      {Array.from({ length: 6 }, (_, index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="h-12 w-11 rounded-md border bg-background text-lg font-semibold"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>
                </div>
                {verifyLoading && (
                  <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted-foreground" role="status">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("Verifying code...")}
                  </p>
                )}
                <div className="mt-5 text-center">
                  <button
                    type="button"
                    onClick={handleResendCode}
                    disabled={resendLoading}
                    className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline disabled:opacity-50"
                  >
                    {resendLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                    {t("Resend code")}
                  </button>
                </div>
              </>
            ) : (
              <>
            <h2 className="text-xl font-bold">
              {t("Sign up as")} <span className="text-primary">{t(picked === "user" ? "Candidate" : "Employer")}</span>
            </h2>
            <form onSubmit={submit} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="first-name">{t("First name *")}</Label>
                  <Input
                    id="first-name"
                    className="mt-1"
                    placeholder={t("e.g. Alex")}
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="last-name">{t("Last name *")}</Label>
                  <Input
                    id="last-name"
                    className="mt-1"
                    placeholder={t("e.g. Morgan")}
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="signup-email">{t("Email address *")}</Label>
                <Input
                  id="signup-email"
                  className="mt-1"
                  type="email"
                  placeholder={t("name@example.com")}
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="signup-username">{t("Username (Optional)")}</Label>
                  <Input
                    id="signup-username"
                    className="mt-1"
                    placeholder="alexmorgan"
                    value={form.userName}
                    onChange={(e) => setForm({ ...form, userName: e.target.value })}
                  />
                </div>
                <div>
                  <Label htmlFor="signup-phone">{t("Phone number")}</Label>
                  <Input
                    id="signup-phone"
                    className="mt-1"
                    placeholder="+251 91 123 4567"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="signup-pwd">{t("Password *")}</Label>
                  <span className="text-[11px] text-muted-foreground">{t("Min 8 characters")}</span>
                </div>
                <div className="relative mt-1">
                  <Input
                    id="signup-pwd"
                    type={showPwd ? "text" : "password"}
                    placeholder="••••••••"
                    minLength={8}
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPwd((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={isLoading || registrationClosed || systemSettingsLoading}
                className="w-full font-semibold glow-gold mt-2"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("Creating account...")}
                  </>
                ) : (
                  t("Create account & continue")
                )}
              </Button>
            </form>
            <div className="my-4 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" />
              <span>{t("or")}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="w-full font-semibold"
              disabled={registrationClosed || systemSettingsLoading}
              onClick={() => {
                savePendingAuthRedirect(location.state);
                window.location.assign(getGoogleAuthUrl());
              }}
            >
              <span aria-hidden="true" className="mr-2 font-bold text-blue-600">G</span>
              {t("Continue with Google")}
            </Button>
            <p className="mt-4 text-center text-sm text-muted-foreground">
              {t("Already have an account?")}{" "}
              <Link to="/login" state={location.state} className="font-semibold text-primary hover:underline">
                {t("Sign in")}
              </Link>
            </p>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Signup;
