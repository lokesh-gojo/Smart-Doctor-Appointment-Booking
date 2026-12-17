import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { isFirebaseConfigured } from "../config/firebase";

export default function Login() {
  const { isAuthenticated, login, loginWithGoogle, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectPath = location.state?.from || "/";

  const [mode, setMode] = useState("login"); // "login" | "signup"
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectPath, { replace: true });
    }
  }, [isAuthenticated, navigate, redirectPath]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      if (mode === "signup") {
        await register({ name, email, password, phone });
      } else {
        await login(email, password);
      }
      navigate(redirectPath, { replace: true });
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      const detail = apiErrors ? Object.values(apiErrors)[0] : "";
      setError(detail || err.response?.data?.message || "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemoPatient = () => {
    setMode("login");
    setEmail("patient@mediqueue.com");
    setPassword("Patient@123");
    setError("");
  };

  const handleGoogleSignIn = async () => {
    setSubmitting(true);
    setError("");
    try {
      await loginWithGoogle();
      navigate(redirectPath, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Google sign-in failed"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center py-8">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 w-full max-w-md p-8 border border-gray-200 rounded-2xl text-gray-700 text-sm shadow-lg bg-white"
      >
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">
            {mode === "signup" ? "Create Account" : "Patient Login"}
          </h1>
          <p className="text-gray-500 mt-1">
            {mode === "signup"
              ? "Sign up to book appointments and track your live queue token."
              : "Log in to manage bookings and view real-time wait times."}
          </p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        {mode === "signup" && (
          <>
            <div>
              <label className="block text-gray-700 font-medium mb-1">
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Aarav Verma"
                className="border border-gray-300 rounded-lg w-full p-2.5 focus:outline-none focus:border-primary"
              />
            </div>

            <div>
              <label className="block text-gray-700 font-medium mb-1">
                Phone Number
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="border border-gray-300 rounded-lg w-full p-2.5 focus:outline-none focus:border-primary"
              />
            </div>
          </>
        )}

        <div>
          <label className="block text-gray-700 font-medium mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="patient@mediqueue.com"
            className="border border-gray-300 rounded-lg w-full p-2.5 focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block text-gray-700 font-medium mb-1">Password</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="border border-gray-300 rounded-lg w-full p-2.5 focus:outline-none focus:border-primary"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary hover:bg-primary-hover text-white w-full py-2.5 rounded-lg text-base font-medium transition-colors disabled:opacity-50 mt-1"
        >
          {submitting
            ? "Please wait..."
            : mode === "signup"
            ? "Create account"
            : "Login"}
        </button>

        {mode === "login" && (
          <button
            type="button"
            onClick={fillDemoPatient}
            className="border border-[#C9D8FF] bg-soft-tint text-primary py-2 rounded-lg text-xs font-medium hover:bg-primary hover:text-white transition-colors"
          >
            Fill Demo Patient Credentials (patient@mediqueue.com)
          </button>
        )}

        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-gray-200" />
          <span className="shrink mx-3 text-xs text-gray-400">or</span>
          <div className="flex-grow border-t border-gray-200" />
        </div>

        <button
          type="button"
          disabled={submitting || !isFirebaseConfigured}
          onClick={handleGoogleSignIn}
          title={
            isFirebaseConfigured
              ? "Sign in with Google"
              : "Add VITE_FIREBASE_* keys in frontend/.env to enable"
          }
          className="flex items-center justify-center gap-2.5 border border-gray-300 bg-white hover:bg-gray-50 text-gray-700 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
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

        <p className="text-center text-gray-600 pt-1">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className="text-primary underline font-medium"
              >
                Login here
              </button>
            </>
          ) : (
            <>
              Create a new account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setError("");
                }}
                className="text-primary underline font-medium"
              >
                Click here
              </button>
            </>
          )}
        </p>
      </form>
    </div>
  );
}
