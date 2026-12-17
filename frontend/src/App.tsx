import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes, useLocation } from "react-router-dom";
import { lazy, Suspense, type ReactNode } from "react";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppStoreProvider } from "@/store/AppStore";
import { Navigate } from "react-router-dom";
import { useApp } from "@/store/AppStore";
import { getRoleHome } from "@/lib/authRedirect";
import { tokenStorage } from "@/lib/authApi";

const Landing = lazy(() => import("./pages/Landing.tsx"));
const PublicContact = lazy(() => import("./pages/PublicContact.tsx"));
const Feedback = lazy(() => import("./pages/Feedback.tsx"));
const PublicPricing = lazy(() => import("./pages/PublicPricing.tsx"));
const PublicInfoPage = lazy(() =>
  import("./pages/PublicInfo.tsx").then((module) => ({ default: module.PublicInfoPage })),
);
const Feed = lazy(() => import("./pages/Index.tsx"));
const Jobs = lazy(() => import("./pages/Jobs.tsx"));
const JobDetails = lazy(() => import("./pages/JobDetails.tsx"));
const Profile = lazy(() => import("./pages/Profile.tsx"));
const PublicProfile = lazy(() => import("./pages/PublicProfile.tsx"));
const Applications = lazy(() => import("./pages/Applications.tsx"));
const Messages = lazy(() => import("./pages/Messages.tsx"));
const Notifications = lazy(() => import("./pages/Notifications.tsx"));
const Saved = lazy(() => import("./pages/Saved.tsx"));
const Network = lazy(() => import("./pages/Network.tsx"));
const Settings = lazy(() => import("./pages/Settings.tsx"));
const Login = lazy(() => import("./pages/Login.tsx"));
const Signup = lazy(() => import("./pages/Signup.tsx"));
const ResetPassword = lazy(() => import("./pages/ResetPassword.tsx"));
const GoogleAuthCallback = lazy(() => import("./pages/GoogleAuthCallback.tsx"));
const Employer = lazy(() => import("./pages/Employer.tsx"));
const CompanyProfile = lazy(() => import("./pages/CompanyProfile.tsx"));
const MyJobs = lazy(() => import("./pages/MyJobs.tsx"));
const Admin = lazy(() => import("./pages/Admin.tsx"));
const Search = lazy(() => import("./pages/Search.tsx"));
const MyMedia = lazy(() => import("./pages/MyMedia.tsx"));
const AdPaymentReturn = lazy(() => import("./pages/AdPaymentReturn.tsx"));
const SubscriptionPaymentReturn = lazy(() => import("./pages/SubscriptionPaymentReturn.tsx"));
const NotFound = lazy(() => import("./pages/NotFound.tsx"));
const MessagingWidget = lazy(() =>
  import("@/components/messages/MessagingWidget").then((module) => ({ default: module.MessagingWidget })),
);

const queryClient = new QueryClient();

// Hide the floating messenger on public/pre-login routes and in the admin console.
const HIDE_WIDGET_ON = ["/", "/login", "/signup"];
const WidgetGate = () => {
  const { pathname } = useLocation();
  if (
    !tokenStorage.get() ||
    HIDE_WIDGET_ON.includes(pathname) ||
    pathname === "/admin" ||
    pathname.startsWith("/admin/") ||
    pathname.startsWith("/reset-password/")
  ) return null;
  return <MessagingWidget />;
};

// Each role has its own workspace — no cross-entry between them.
const Guard = ({ allow, children }: { allow: Array<"user" | "employer" | "admin">; children: ReactNode }) => {
  const { role } = useApp();
  const location = useLocation();
  if (!tokenStorage.get()) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }
  if (role === "admin" && location.pathname !== "/admin" && !location.pathname.startsWith("/admin/")) {
    return <Navigate to="/admin" replace />;
  }
  if (!allow.includes(role)) return <Navigate to={getRoleHome(role)} replace />;
  return <>{children}</>;
};

const HomeRoute = () => {
  const { role } = useApp();
  if (tokenStorage.get() && role === "admin") return <Navigate to="/admin" replace />;
  return <Landing />;
};

const AuthenticatedRedirect = ({ children }: { children: ReactNode }) => {
  const { role } = useApp();
  if (tokenStorage.get()) return <Navigate to={getRoleHome(role)} replace />;
  return <>{children}</>;
};

const AppRoutes = () => (
  <Routes>
    <Route path="/" element={<HomeRoute />} />
    <Route path="/about" element={<PublicInfoPage page="about" />} />
    <Route path="/how-it-works" element={<PublicInfoPage page="how" />} />
    <Route path="/pricing" element={<PublicPricing />} />
    <Route path="/contact" element={<PublicContact />} />
    <Route path="/feedback" element={<Feedback />} />
    <Route path="/privacy" element={<PublicInfoPage page="privacy" />} />
    <Route path="/terms" element={<PublicInfoPage page="terms" />} />
    <Route path="/cookies" element={<PublicInfoPage page="cookies" />} />
    <Route path="/faq" element={<PublicInfoPage page="faq" />} />
    <Route path="/help" element={<PublicInfoPage page="help" />} />
    <Route path="/login" element={<AuthenticatedRedirect><Login /></AuthenticatedRedirect>} />
    <Route path="/signup" element={<AuthenticatedRedirect><Signup /></AuthenticatedRedirect>} />
    <Route path="/auth/callback" element={<GoogleAuthCallback />} />
    <Route path="/reset-password/:token" element={<ResetPassword />} />
    <Route path="/payment/return" element={<Guard allow={["employer"]}><AdPaymentReturn /></Guard>} />
    <Route path="/subscription/payment/return" element={<Guard allow={["user", "employer"]}><SubscriptionPaymentReturn /></Guard>} />

    {/* Feed + shared job-seeker surfaces (employers and admins can browse the feed too) */}
    <Route path="/feed" element={<Guard allow={["user", "employer", "admin"]}><Feed /></Guard>} />
    <Route path="/applications" element={<Guard allow={["user", "employer"]}><Applications /></Guard>} />
    <Route path="/saved" element={<Guard allow={["user", "employer"]}><Saved /></Guard>} />

    {/* Shared job-seeker + employer + admin viewing surfaces */}
    <Route path="/jobs" element={<Jobs />} />
    <Route path="/jobs/:id" element={<JobDetails />} />
    <Route path="/profile" element={<Guard allow={["user", "employer", "admin"]}><Profile /></Guard>} />
    <Route path="/profile/:userId" element={<Guard allow={["user", "employer", "admin"]}><PublicProfile /></Guard>} />
    <Route path="/messages" element={<Guard allow={["user", "employer", "admin"]}><Messages /></Guard>} />
    <Route path="/notifications" element={<Guard allow={["user", "employer", "admin"]}><Notifications /></Guard>} />
    <Route path="/network" element={<Guard allow={["user", "employer", "admin"]}><Network /></Guard>} />
    <Route path="/settings" element={<Guard allow={["user", "employer", "admin"]}><Settings /></Guard>} />
    <Route path="/search" element={<Guard allow={["user", "employer", "admin"]}><Search /></Guard>} />
    <Route path="/my-media" element={<Guard allow={["user", "employer"]}><MyMedia /></Guard>} />

    {/* Employer-only */}
    <Route path="/employer" element={<Guard allow={["employer"]}><Employer /></Guard>} />
    <Route path="/company-profile" element={<Guard allow={["employer"]}><CompanyProfile /></Guard>} />
    <Route path="/my-jobs" element={<Guard allow={["employer"]}><MyJobs /></Guard>} />

    {/* Admin-only */}
    <Route path="/admin" element={<Guard allow={["admin"]}><Admin /></Guard>} />
    <Route path="/admin/:section" element={<Guard allow={["admin"]}><Admin /></Guard>} />

    <Route path="*" element={<NotFound />} />
  </Routes>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <AppStoreProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <Suspense fallback={<div className="p-6" role="status">Loading page...</div>}>
              <AppRoutes />
            </Suspense>
            <Suspense fallback={null}>
              <WidgetGate />
            </Suspense>
          </BrowserRouter>
        </TooltipProvider>
      </AppStoreProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
