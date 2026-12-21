import axios from "axios";

const axiosClient = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:4000",
  headers: {
    "Content-Type": "application/json",
  },
});

axiosClient.interceptors.request.use((config) => {
  const token = localStorage.getItem("mq_staff_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

axiosClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("mq_staff_token");
      localStorage.removeItem("mq_staff_role");
      localStorage.removeItem("mq_staff_profile");
      window.dispatchEvent(new Event("mq:staff-unauthorized"));
    }
    return Promise.reject(error);
  }
);

export default axiosClient;
