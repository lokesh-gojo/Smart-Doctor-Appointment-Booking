import { useState } from "react";
import { useStaffAuth } from "../context/StaffAuthContext";
import brandConfig from "../config/brandConfig";

export default function StaffLogin() {
  const { adminLogin, doctorLogin, handoffError } = useStaffAuth();
  const [roleTab, setRoleTab] = useState("Admin"); // "Admin" | "Doctor"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      if (roleTab === "Admin") {
        await adminLogin(email, password);
      } else {
        await doctorLogin(email, password);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Invalid credentials");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F9FD] p-4">
      <form
        onSubmit={handleSubmit}
        className="flex flex-col gap-4 w-full max-w-md p-8 bg-white border border-gray-200 rounded-2xl shadow-lg text-sm text-gray-700"
      >
        <div className="flex justify-center mb-1">
          <img
            src="/images/mediqueue-logo.png"
            alt={`${brandConfig.appName} — Healthcare Queue Management`}
            className="h-24 w-auto object-contain"
          />
        </div>

        <h1 className="text-2xl font-semibold text-center text-gray-900">
          <span className="text-primary">{roleTab}</span> Login
        </h1>

        {(error || handoffError) && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs">
            {error || handoffError}
          </div>
        )}

        <div>
          <label className="block font-medium text-gray-700 mb-1">Email</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder={
              roleTab === "Admin"
                ? "admin@hospital.com"
                : "doctor@hospital.com"
            }
            className="w-full p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block font-medium text-gray-700 mb-1">
            Password
          </label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full p-2.5 border border-gray-300 rounded-lg focus:outline-none focus:border-primary"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary hover:bg-primary-hover text-white w-full py-2.5 rounded-lg text-base font-medium transition-colors disabled:opacity-50"
        >
          {submitting ? "Signing in..." : `Login as ${roleTab}`}
        </button>

        <p className="text-center text-gray-600 pt-1">
          {roleTab === "Admin" ? (
            <>
              Doctor Login?{" "}
              <button
                type="button"
                onClick={() => {
                  setRoleTab("Doctor");
                  setError("");
                }}
                className="text-primary underline font-medium"
              >
                Click here
              </button>
            </>
          ) : (
            <>
              Admin Login?{" "}
              <button
                type="button"
                onClick={() => {
                  setRoleTab("Admin");
                  setError("");
                }}
                className="text-primary underline font-medium"
              >
                Click here
              </button>
            </>
          )}
        </p>

        <p className="text-center text-xs text-gray-500 border-t border-gray-100 pt-3">
          Prefer one login for everyone?{" "}
          <a
            href={`${
              import.meta.env.VITE_PATIENT_PORTAL_URL || "http://localhost:5173"
            }/login`}
            className="text-primary underline font-medium"
          >
            Open Main Unified Login &rarr;
          </a>
        </p>
      </form>
    </div>
  );
}
