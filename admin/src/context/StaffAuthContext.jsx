import { createContext, useContext, useState } from "react";
import axiosClient from "../api/axiosClient";
import brandConfig from "../config/brandConfig";

const StaffAuthContext = createContext(null);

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
