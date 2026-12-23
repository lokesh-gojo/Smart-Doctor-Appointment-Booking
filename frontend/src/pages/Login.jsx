import { useState, useEffect } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  ShieldCheck,
  Stethoscope,
  User,
  Lock,
  Eye,
  EyeOff,
  PhoneCall,
  Radio,
  Video,
  BadgeCheck,
  Award,
  FileBadge2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { isFirebaseConfigured } from "../config/firebase";
import brandConfig from "../config/brandConfig";
import { assetUrl } from "../utils/assetUrl";

const ROLE_OPTIONS = [
  {
    key: "patient",
    label: "Patient",
    idLabel: "Patient Email or UHID",
    placeholder: "you@example.com or MQ-2026-XXXXXX",
    icon: User,
  },
  {
    key: "doctor",
    label: "Doctor",
    idLabel: "Physician Email",
    placeholder: "doctor@hospital.com",
    icon: Stethoscope,
  },
  {
    key: "admin",
    label: "Admin",
    idLabel: "Administrator Email",
    placeholder: "admin@hospital.com",
    icon: ShieldCheck,
  },
];

export default function Login() {
  const { isAuthenticated, unifiedLogin, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const redirectPath = location.state?.from || "/";

  const adminPortalUrl = (
    import.meta.env.VITE_ADMIN_PORTAL_URL || "http://localhost:5174"
  ).replace(/\/$/, "");

  const requestedMode = searchParams.get("mode") === "signup" ? "signup" : "login";
  const [mode, setMode] = useState(requestedMode);
  const [roleTab, setRoleTab] = useState("patient");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setMode(searchParams.get("mode") === "signup" ? "signup" : "login");
  }, [searchParams]);

  useEffect(() => {
    if (isAuthenticated && mode === "login" && roleTab === "patient") {
      navigate(redirectPath, { replace: true });
    }
  }, [isAuthenticated, mode, roleTab, navigate, redirectPath]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    if (nextMode === "signup") {
      setSearchParams({ mode: "signup" }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  const completeUnifiedRedirect = (result) => {
    if (result.role === "patient") {
      navigate(redirectPath, { replace: true });
      return;
    }
    const isMobileOrPwa =
      window.innerWidth < 768 ||
      window.matchMedia("(display-mode: standalone)").matches ||
      window.navigator.standalone === true;
    const hasConfiguredAdminUrl = Boolean(import.meta.env.VITE_ADMIN_PORTAL_URL);

    if (result.role === "doctor" && (isMobileOrPwa || !hasConfiguredAdminUrl)) {
      localStorage.setItem("mq_doctor_token", result.token);
      localStorage.setItem("mq_doctor_user", JSON.stringify(result.profile));
      navigate("/doctor-queue", { replace: true });
      return;
    }
    const targetPath =
      result.role === "admin" ? "/admin/dashboard" : "/doctor/dashboard";
    window.location.href = `${adminPortalUrl}${targetPath}#handoff=${encodeURIComponent(
      result.handoffCode
    )}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      if (mode === "signup") {
        await register({ name, email, password, phone });
        navigate(redirectPath, { replace: true });
      } else {
        const result = await unifiedLogin(email, password, roleTab);
        completeUnifiedRedirect(result);
      }
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      const detail = apiErrors ? Object.values(apiErrors)[0] : "";
      setError(detail || err.response?.data?.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setError("");
    try {
      await loginWithGoogle();
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || "Google sign-in failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  const activeRoleMeta =
    ROLE_OPTIONS.find((r) => r.key === roleTab) || ROLE_OPTIONS[0];
  const showGoogleOption = mode === "signup" || roleTab === "patient";

  return (
    <div className="min-h-[78vh] flex items-center justify-center py-8 px-2 sm:px-4">
      <div className="w-full max-w-5xl rounded-3xl overflow-hidden shadow-2xl border border-gray-200 bg-white grid grid-cols-1 lg:grid-cols-12">
        {/* Left Brand & Clinical Trust Panel (MyChart / Mayo Clinic split-screen pattern) */}
        <section className="lg:col-span-5 bg-gradient-to-br from-[#0B3B8C] via-[#094C86] to-[#0A6680] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-white p-1.5 flex items-center justify-center shadow-md shrink-0">
                <img
                  src={assetUrl("/images/mediqueue-icon.png")}
                  alt={brandConfig.appName}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <p className="text-xl font-bold tracking-tight">
                  {brandConfig.appName}
                </p>
                <p className="text-[11px] uppercase tracking-wider text-sky-200 font-medium">
                  {brandConfig.subtitle}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-white/15 text-sky-100">
                <BadgeCheck className="w-3.5 h-3.5 text-emerald-300" />
                Unified Care Access Portal
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold leading-snug">
                Trusted Hospital Care, Connected in Real Time
              </h1>
              <p className="text-sm text-sky-100/90 leading-relaxed">
                Sign in with your Email or Hospital UHID for Patients, or your
                verified institutional email for Physicians and Administrators.
              </p>
            </div>

            <ul className="space-y-3.5 text-sm text-white/95">
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <FileBadge2 className="w-4 h-4 text-sky-200" />
                </div>
                <div>
                  <p className="font-semibold">Unique Health ID (UHID)</p>
                  <p className="text-xs text-sky-100/80">
                    Auto-generated patient identity linking OPD visits &amp; medical reports.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Radio className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <p className="font-semibold">Live Token Queue &amp; Alerts</p>
                  <p className="text-xs text-sky-100/80">
                    Real-time position, delay alerts &amp; instant Neon Realtime notifications.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                  <Video className="w-4 h-4 text-orange-300" />
                </div>
                <div>
                  <p className="font-semibold">In-Person &amp; Telemedicine</p>
                  <p className="text-xs text-sky-100/80">
                    Book face-to-face OPD or video consultations across 6 departments.
                  </p>
                </div>
              </li>
            </ul>
          </div>

          <div className="space-y-4 pt-4 border-t border-white/15">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium">
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" />
                NABH Standard
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-sky-100">
                <Award className="w-3.5 h-3.5" />
                ISO 27001
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/15 text-white/90">
                <Lock className="w-3.5 h-3.5" />
                Encrypted
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-sky-100/90">
              <PhoneCall className="w-4 h-4 text-emerald-300 shrink-0" />
              <div>
                <p className="font-semibold text-white">Need Assistance?</p>
                <p>OPD Helpline: {brandConfig.contact.helpline}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Functional Form Zone */}
        <section className="lg:col-span-7 p-7 sm:p-10 flex flex-col justify-center">
          <form onSubmit={handleSubmit} className="space-y-4 text-sm text-gray-700">
            {/* Segmented Mode Switch */}
            <div className="grid grid-cols-2 p-1 rounded-xl bg-gray-100 text-xs font-semibold">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`py-2.5 rounded-lg transition-colors ${
                  mode === "login"
                    ? "bg-white text-[#0B3B8C] shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                Sign In (All Portals)
              </button>
              <button
                type="button"
                onClick={() => switchMode("signup")}
                className={`py-2.5 rounded-lg transition-colors ${
                  mode === "signup"
                    ? "bg-white text-[#0B3B8C] shadow-sm"
                    : "text-gray-600 hover:text-gray-900"
                }`}
              >
                New Patient Registration
              </button>
            </div>

            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                {mode === "signup"
                  ? "Register for a Hospital UHID"
                  : "Portal Sign In"}
              </h2>
              <p className="text-xs sm:text-sm text-gray-500 mt-1">
                {mode === "signup"
                  ? "Create your account to receive an instant UHID and book appointments."
                  : "Select your portal role to sign in. Doctors and Admins open the Staff Console."}
              </p>
            </div>

            {/* Role Selector Tabs */}
            {mode === "login" && (
              <div className="grid grid-cols-3 gap-2">
                {ROLE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const isSelected = roleTab === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setRoleTab(opt.key);
                        setError("");
                      }}
                      className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-xl border text-xs font-semibold transition-colors ${
                        isSelected
                          ? "bg-[#EEF4F9] text-[#0B3B8C] border-[#0B3B8C]/40"
                          : "bg-white text-gray-600 border-gray-200 hover:border-gray-300"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium"
              >
                {error}
              </div>
            )}

            {mode === "signup" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-gray-700 font-medium mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Aarav Verma"
                    className="border border-gray-300 rounded-xl w-full px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
                  />
                </div>
                <div>
                  <label className="block text-gray-700 font-medium mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="border border-gray-300 rounded-xl w-full px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-gray-700 font-medium mb-1">
                {mode === "signup" ? "Email ID" : activeRoleMeta.idLabel}{" "}
                <span className="text-red-500">*</span>
              </label>
              <input
                type={
                  mode === "signup" || roleTab === "doctor" || roleTab === "admin"
                    ? "email"
                    : "text"
                }
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  mode === "signup"
                    ? "you@example.com"
                    : activeRoleMeta.placeholder
                }
                className="border border-gray-300 rounded-xl w-full px-3.5 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
              />
            </div>

            <div>
              <label className="block text-gray-700 font-medium mb-1">
                Password <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="border border-gray-300 rounded-xl w-full pl-3.5 pr-10 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0A6680]/30 focus:border-[#0A6680]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 rounded-xl bg-[#0A6680] hover:bg-[#085166] text-white text-sm sm:text-base font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting
                ? "Verifying credentials..."
                : mode === "signup"
                ? "Create Patient Account & Issue UHID"
                : `Sign In as ${activeRoleMeta.label}`}
            </button>

            {showGoogleOption && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-gray-200" />
                  <span className="shrink mx-3 text-[11px] text-gray-400 uppercase tracking-wider">
                    or continue as patient
                  </span>
                  <div className="flex-grow border-t border-gray-200" />
                </div>

                <button
                  type="button"
                  disabled={submitting || !isFirebaseConfigured}
                  onClick={handleGoogleSignIn}
                  className="w-full flex items-center justify-center gap-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                  <span>
                    {isFirebaseConfigured
                      ? "Continue with Google"
                      : "Continue with Google (Add Firebase keys in .env)"}
                  </span>
                </button>
              </>
            )}

            <p className="text-[11px] text-center text-gray-500 flex items-center justify-center gap-1.5 pt-2">
              <Lock className="w-3 h-3 text-[#0A6680]" />
              Safe &amp; encrypted session. Staff tokens use short-lived handoff verification.
            </p>
          </form>
        </section>
      </div>
    </div>
  );
}
