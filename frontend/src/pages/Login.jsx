import { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { isAuthenticated, login, register } = useAuth();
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
