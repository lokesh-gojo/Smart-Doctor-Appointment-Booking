import { createContext, useContext, useEffect, useRef, useState } from "react";
import axiosClient from "../api/axiosClient";
import brandConfig from "../config/brandConfig";

const StaffAuthContext = createContext(null);

function extractHandoffFromHash() {
  const rawHash = window.location.hash || "";
  if (!rawHash.startsWith("#")) return "";
  const params = new URLSearchParams(rawHash.slice(1));
  return params.get("handoff") || "";
}

export function StaffAuthProvider({ children }) {
  const [token, setToken] = useState(
    () => localStorage.getItem("mq_staff_token") || ""
  );
  const [role, setRole] = useState(
    () => localStorage.getItem("mq_staff_role") || ""
  );
  const [profile, setProfile] = useState(() => {
    try {
      const saved = localStorage.getItem("mq_staff_profile");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [exchanging, setExchanging] = useState(() =>
    Boolean(extractHandoffFromHash())
  );
  const [handoffError, setHandoffError] = useState("");
  const handoffStartedRef = useRef(false);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken("");
      setRole("");
      setProfile(null);
    };
    window.addEventListener("mq:staff-unauthorized", onUnauthorized);
    return () => window.removeEventListener("mq:staff-unauthorized", onUnauthorized);
  }, []);

  useEffect(() => {
    const handoffCode = extractHandoffFromHash();
    if (!handoffCode || handoffStartedRef.current) return;
    handoffStartedRef.current = true;

    // Immediately strip the handoff code from the URL bar
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}${window.location.search}`
    );

    setExchanging(true);
    setHandoffError("");
    axiosClient
      .post("/api/auth/exchange-handoff", { handoffCode })
      .then((res) => {
        const data = res.data?.data;
        if (!data?.token || !data?.role) {
          throw new Error("Invalid session handoff response");
        }
        const nextProfile = data.role === "admin" ? data.admin : data.doctor;
        localStorage.setItem("mq_staff_token", data.token);
        localStorage.setItem("mq_staff_role", data.role);
        localStorage.setItem("mq_staff_profile", JSON.stringify(nextProfile));
        setToken(data.token);
        setRole(data.role);
        setProfile(nextProfile);
      })
      .catch((err) => {
        setHandoffError(
          err.response?.data?.message ||
            "Session handoff expired. Please log in again."
        );
      })
      .finally(() => {
        setExchanging(false);
      });
  }, []);

  const adminLogin = async (email, password) => {
    const res = await axiosClient.post("/api/auth/admin-login", {
      email,
      password,
    });
    const { token: jwt, admin } = res.data.data;
    localStorage.setItem("mq_staff_token", jwt);
    localStorage.setItem("mq_staff_role", "admin");
    localStorage.setItem("mq_staff_profile", JSON.stringify(admin));
    setToken(jwt);
    setRole("admin");
    setProfile(admin);
    return admin;
  };

  const doctorLogin = async (email, password) => {
    const res = await axiosClient.post("/api/auth/doctor-login", {
      email,
      password,
    });
    const { token: jwt, doctor } = res.data.data;
    localStorage.setItem("mq_staff_token", jwt);
    localStorage.setItem("mq_staff_role", "doctor");
    localStorage.setItem("mq_staff_profile", JSON.stringify(doctor));
    setToken(jwt);
    setRole("doctor");
    setProfile(doctor);
    return doctor;
  };

  const updateStoredProfile = (nextProfile) => {
    setProfile(nextProfile);
    localStorage.setItem("mq_staff_profile", JSON.stringify(nextProfile));
  };

  const logout = () => {
    localStorage.removeItem("mq_staff_token");
    localStorage.removeItem("mq_staff_role");
    localStorage.removeItem("mq_staff_profile");
    setToken("");
    setRole("");
    setProfile(null);
  };

  return (
    <StaffAuthContext.Provider
      value={{
        token,
        role,
        profile,
        exchanging,
        handoffError,
        isAuthenticated: Boolean(token && role),
        currencySymbol: brandConfig.currencySymbol,
        adminLogin,
        doctorLogin,
        updateStoredProfile,
        logout,
      }}
    >
      {children}
    </StaffAuthContext.Provider>
  );
}

export function useStaffAuth() {
  const ctx = useContext(StaffAuthContext);
  if (!ctx) {
    throw new Error("useStaffAuth must be used inside StaffAuthProvider");
  }
  return ctx;
}
