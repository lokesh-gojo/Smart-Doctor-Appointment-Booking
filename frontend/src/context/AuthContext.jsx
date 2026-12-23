import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { signInWithPopup, signOut } from "firebase/auth";
import axiosClient from "../api/axiosClient";
import brandConfig from "../config/brandConfig";
import { auth, googleProvider, isFirebaseConfigured } from "../config/firebase";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("mq_patient_token") || "");
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem("mq_patient_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);

  const fetchDoctors = useCallback(async (speciality = "") => {
    setLoadingDoctors(true);
    try {
      const params = speciality ? { speciality } : {};
      const res = await axiosClient.get("/api/doctors", { params });
      setDoctors(res.data?.data?.doctors || []);
      return res.data?.data?.doctors || [];
    } catch (err) {
      console.error("Failed to fetch doctors:", err);
      return [];
    } finally {
      setLoadingDoctors(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = localStorage.getItem("mq_patient_token");
    if (!activeToken) {
      setUser(null);
      return null;
    }
    try {
      const res = await axiosClient.get("/api/users/me");
      const profile = res.data?.data?.user || null;
      setUser(profile);
      if (profile) {
        localStorage.setItem("mq_patient_user", JSON.stringify(profile));
      }
      return profile;
    } catch {
      setToken("");
      setUser(null);
      localStorage.removeItem("mq_patient_token");
      localStorage.removeItem("mq_patient_user");
      return null;
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  useEffect(() => {
    if (token) {
      refreshProfile();
    }
  }, [token, refreshProfile]);

  useEffect(() => {
    const onUnauthorized = () => {
      setToken("");
      setUser(null);
    };
    window.addEventListener("mq:patient-unauthorized", onUnauthorized);
    return () => window.removeEventListener("mq:patient-unauthorized", onUnauthorized);
  }, []);

  const login = async (email, password) => {
    const res = await axiosClient.post("/api/auth/login", { email, password });
    const { token: jwt, user: loggedUser } = res.data.data;
    localStorage.setItem("mq_patient_token", jwt);
    localStorage.setItem("mq_patient_user", JSON.stringify(loggedUser));
    setToken(jwt);
    setUser(loggedUser);
    return loggedUser;
  };

  const unifiedLogin = async (email, password, role = "patient") => {
    const res = await axiosClient.post("/api/auth/unified-login", {
      email,
      password,
      role,
    });
    const data = res.data.data;
    if (data.role === "patient") {
      localStorage.setItem("mq_patient_token", data.token);
      localStorage.setItem("mq_patient_user", JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
      return { role: "patient", user: data.user };
    }
    return {
      role: data.role,
      token: data.token,
      handoffCode: data.handoffCode,
      profile: data.doctor || data.admin,
    };
  };

  const loginWithGoogle = async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      throw new Error("Add VITE_FIREBASE_* keys to frontend/.env to enable Google Sign-In");
    }
    const cred = await signInWithPopup(auth, googleProvider);
    const idToken = await cred.user.getIdToken();
    const res = await axiosClient.post("/api/auth/firebase-login", { idToken });
    const { token: jwt, user: loggedUser } = res.data.data;
    localStorage.setItem("mq_patient_token", jwt);
    localStorage.setItem("mq_patient_user", JSON.stringify(loggedUser));
    setToken(jwt);
    setUser(loggedUser);
    return loggedUser;
  };

  const register = async ({ name, email, password, phone }) => {
    const res = await axiosClient.post("/api/auth/register", {
      name,
      email,
      password,
      phone,
    });
    const { token: jwt, user: createdUser } = res.data.data;
    localStorage.setItem("mq_patient_token", jwt);
    localStorage.setItem("mq_patient_user", JSON.stringify(createdUser));
    setToken(jwt);
    setUser(createdUser);
    return createdUser;
  };

  const updateProfile = async (payload) => {
    const res = await axiosClient.patch("/api/users/me", payload);
    const updatedUser = res.data.data.user;
    localStorage.setItem("mq_patient_user", JSON.stringify(updatedUser));
    setUser(updatedUser);
    return updatedUser;
  };

  const logout = () => {
    localStorage.removeItem("mq_patient_token");
    localStorage.removeItem("mq_patient_user");
    if (auth) {
      signOut(auth).catch(() => {});
    }
    setToken("");
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAuthenticated: Boolean(token && user),
        doctors,
        loadingDoctors,
        currencySymbol: brandConfig.currencySymbol,
        fetchDoctors,
        login,
        unifiedLogin,
        loginWithGoogle,
        register,
        logout,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
