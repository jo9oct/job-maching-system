import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, MailCheck, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { useToast } from "@/hooks/use-toast";
import { useApp } from "@/store/AppStore";
import { authApi, backendRoleToFrontend, getGoogleAuthUrl } from "@/lib/authApi";
import { REGEXP_ONLY_DIGITS } from "input-otp";
import { getPostLoginDestination, savePendingAuthRedirect } from "@/lib/authRedirect";
import { useT } from "@/lib/language";

const Login = () => {
  const t = useT();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { setRole } = useApp();
  const [showPwd, setShowPwd] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotLinkSent, setForgotLinkSent] = useState(false);

  const [isAwaitingVerification, setIsAwaitingVerification] = useState(false);
  const [verifyEmail, setVerifyEmail] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const verificationAttemptRef = useRef(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast({ title: t("Validation error"), description: t("Please enter your email and password."), variant: "destructive" });
      return;
    }

    setIsLoading(true);
    try {
      const res = await authApi.login({ email, password });
      const mappedRole = backendRoleToFrontend(res.user?.role);
      setRole(mappedRole);

      toast({
        title: t("Welcome back!"),
        description: res.message || `${t("Signed in as")} ${res.user?.firstName || "user"}.`,
      });

      navigate(getPostLoginDestination(location.state, mappedRole), { replace: true });
    } catch (err: unknown) {
      if (err && typeof err === "object" && "code" in err && err.code === "EMAIL_NOT_VERIFIED") {
        setVerifyEmail(email.trim());
        setVerifyCode("");
        setIsAwaitingVerification(true);
        toast({
          title: t("Email verification required"),
          description: t("Enter the 6-digit code sent to your email before signing in."),
          variant: "destructive",
        });
        return;
      }
      toast({
        title: t("Login failed"),
        description: err instanceof Error ? err.message : t("Invalid email or password."),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) {
      toast({ title: t("Email required"), description: t("Please enter your registered email address."), variant: "destructive" });
      return;
    }

    setForgotLoading(true);
    try {
      const res = await authApi.forgotPassword({ email: forgotEmail });
      toast({
        title: t("Reset link sent"),
        description: res.message || t("Check your email for a password reset link."),
      });
      setForgotLinkSent(true);
    } catch (err: unknown) {
      toast({
        title: t("Request failed"),
        description: err instanceof Error ? err.message : t("Failed to process forgot password request."),
        variant: "destructive",
      });
    } finally {
      setForgotLoading(false);
    }
  };

  const handleVerifySubmit = async (code: string) => {
    if (!/^\d{6}$/.test(code) || verificationAttemptRef.current) {
      return;
    }

    verificationAttemptRef.current = true;
    setVerifyLoading(true);
    try {
      const res = await authApi.verifyEmail({ email: verifyEmail, verificationCode: code });
      toast({ title: t("Email Verified"), description: res.message || t("Your account email is verified!") });
      setIsAwaitingVerification(false);
      if (res.user?.role) {
        const mapped = backendRoleToFrontend(res.user.role);
        setRole(mapped);
        navigate(getPostLoginDestination(location.state, mapped), { replace: true });
      }
    } catch (err: unknown) {
      toast({
        title: t("Verification failed"),
        description: err instanceof Error ? err.message : t("Failed to verify email."),
        variant: "destructive",
      });
      setVerifyCode("");
    } finally {
      verificationAttemptRef.current = false;
      setVerifyLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!verifyEmail) {
      toast({ title: t("Email required"), description: t("Please enter your email to receive a new code."), variant: "destructive" });
      return;
    }

    setResendLoading(true);
    setVerifyCode("");
    try {
      const res = await authApi.resendVerificationCode(verifyEmail);
      toast({ title: t("Code Resent"), description: res.message || `${t("A new code was dispatched to")} ${verifyEmail}` });
    } catch (err: unknown) {
      toast({ title: t("Resend failed"), description: err instanceof Error ? err.message : t("Unable to resend verification code."), variant: "destructive" });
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
      <div className="mx-auto flex min-h-screen max-w-md items-center px-4 py-12">
        <div className="w-full animate-scale-in">
          <div className="card-elevated p-8">
            <Link to="/" className="mb-6 inline-flex items-center gap-2">
              <img src="/favicon.png" alt="" className="h-10 w-10 rounded-xl object-cover" />
              <span className="text-lg font-bold">GoldHire</span>
            </Link>
            {isAwaitingVerification ? (
              <div className="text-center">
                <div className="mx-auto mb-4 grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                  <MailCheck className="h-5 w-5" />
                </div>
                <h2 className="text-2xl font-bold">{t("Verify your email")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {t("Enter the 6-digit code sent to your inbox. Verification starts automatically.")}
                </p>
                <div className="mt-6 flex justify-center">
                  <InputOTP
                    maxLength={6}
                    pattern={REGEXP_ONLY_DIGITS}
                    value={verifyCode}
                    onChange={(value) => {
                      setVerifyCode(value);
                      if (value.length === 6) {
                        void handleVerifySubmit(value);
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
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={resendLoading}
                  className="mt-5 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline disabled:opacity-50"
                >
                  {resendLoading && <Loader2 className="h-3 w-3 animate-spin" />}
                  {t("Resend code")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setVerifyCode("");
                    setIsAwaitingVerification(false);
                  }}
                  className="mt-4 block w-full text-sm text-muted-foreground hover:text-foreground"
                >
                  {t("Back to sign in")}
                </button>
              </div>
            ) : isForgotPassword ? (
              <div>
                <h2 className="text-2xl font-bold">{t("Forgot password?")}</h2>
                {forgotLinkSent ? (
                  <div className="mt-4 space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {t("If an account matches")} <strong>{forgotEmail}</strong>, {t("a password reset link has been sent. Check your inbox and spam folder.")}
                    </p>
                    <Button type="button" variant="outline" className="w-full" onClick={() => setIsForgotPassword(false)}>
                      {t("Back to sign in")}
                    </Button>
                  </div>
                ) : (
                  <>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {t("Enter your account email and we’ll send you a secure password reset link.")}
                    </p>
                    <form onSubmit={handleForgotSubmit} className="mt-6 space-y-4">
                      <div>
                        <Label htmlFor="forgot-email">{t("Email")}</Label>
                        <Input
                          id="forgot-email"
                          type="email"
                          autoComplete="email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          required
                          className="mt-1.5"
                        />
                      </div>
                      <Button type="submit" size="lg" disabled={forgotLoading} className="w-full font-semibold">
                        {forgotLoading ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            {t("Sending link...")}
                          </>
                        ) : (
                          t("Send reset link")
                        )}
                      </Button>
                    </form>
                    <button
                      type="button"
                      onClick={() => setIsForgotPassword(false)}
                      className="mt-5 block w-full text-center text-sm text-muted-foreground hover:text-foreground"
                    >
                      {t("Back to sign in")}
                    </button>
                  </>
                )}
              </div>
            ) : (
              <>
            <h2 className="text-2xl font-bold">{t("Welcome back")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">{t("Sign in to continue your career journey.")}</p>

            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="email">{t("Email")}</Label>
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t("name@example.com")}
                  required
                  className="mt-1.5"
                />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="pwd">{t("Password")}</Label>
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      setForgotLinkSent(false);
                      setIsForgotPassword(true);
                    }}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {t("Forgot password?")}
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Input
                    id="pwd"
                    type={showPwd ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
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
              <Button type="submit" size="lg" disabled={isLoading} className="w-full font-semibold glow-gold">
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("Signing in...")}
                  </>
                ) : (
                  t("Sign in")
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
              onClick={() => {
                savePendingAuthRedirect(location.state);
                window.location.assign(getGoogleAuthUrl());
              }}
            >
              <span aria-hidden="true" className="mr-2 font-bold text-blue-600">G</span>
              {t("Continue with Google")}
            </Button>

            {/* Quick Demo Sign In */}
            <div className="mt-5 border-t border-border/60 pt-4">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2.5 text-center">
                {t("Quick Demo Credentials")}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs px-2 truncate hover:border-primary/50"
                  onClick={() => {
                    setEmail("candidate@goldhire.app");
                    setPassword("Password123!");
                  }}
                >
                  {t("Candidate")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs px-2 truncate hover:border-primary/50"
                  onClick={() => {
                    setEmail("employer@goldhire.app");
                    setPassword("Password123!");
                  }}
                >
                  {t("Employer")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs px-2 truncate hover:border-primary/50 font-medium text-primary"
                  onClick={() => {
                    setEmail("admin@goldhire.app");
                    setPassword("Password123!");
                  }}
                >
                  {t("Admin")}
                </Button>
              </div>
            </div>

            <p className="mt-5 text-center text-sm text-muted-foreground">
              {t("New to GoldHire?")}{" "}
              <Link to="/signup" state={location.state} className="font-semibold text-primary hover:underline">
                {t("Create account")}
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

export default Login;
