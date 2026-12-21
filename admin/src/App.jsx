import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { StaffAuthProvider, useStaffAuth } from "./context/StaffAuthContext";
import Topbar from "./components/Topbar";
import Sidebar from "./components/Sidebar";
import StaffLogin from "./pages/StaffLogin";
import AdminDashboard from "./pages/Admin/AdminDashboard";
import AllAppointments from "./pages/Admin/AllAppointments";
import AddDoctor from "./pages/Admin/AddDoctor";
import DoctorsList from "./pages/Admin/DoctorsList";
import DoctorDashboard from "./pages/Doctor/DoctorDashboard";
import LiveQueueControl from "./pages/Doctor/LiveQueueControl";
import DoctorAppointments from "./pages/Doctor/DoctorAppointments";
import DoctorProfile from "./pages/Doctor/DoctorProfile";

function ProtectedLayout() {
  const { isAuthenticated, role, exchanging } = useStaffAuth();

  if (exchanging) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F8F9FD] p-4">
        <div className="px-6 py-5 rounded-2xl bg-white border border-gray-200 shadow-sm text-sm text-gray-700">
          Signing you in to the staff portal...
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <StaffLogin />;
  }

  return (
    <div className="min-h-screen bg-[#F8F9FD]">
      <Topbar />
      <div className="flex items-start">
        <Sidebar />
        <main className="flex-1 p-5 sm:p-8 min-w-0">
          <Routes>
            {role === "admin" ? (
              <>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/appointments" element={<AllAppointments />} />
                <Route path="/admin/add-doctor" element={<AddDoctor />} />
                <Route path="/admin/doctors-list" element={<DoctorsList />} />
                <Route
                  path="*"
                  element={<Navigate to="/admin/dashboard" replace />}
                />
              </>
            ) : (
              <>
                <Route path="/doctor/dashboard" element={<DoctorDashboard />} />
                <Route
                  path="/doctor/live-queue"
                  element={<LiveQueueControl />}
                />
                <Route
                  path="/doctor/appointments"
                  element={<DoctorAppointments />}
                />
                <Route path="/doctor/profile" element={<DoctorProfile />} />
                <Route
                  path="*"
                  element={<Navigate to="/doctor/dashboard" replace />}
                />
              </>
            )}
          </Routes>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <StaffAuthProvider>
      <BrowserRouter>
        <ProtectedLayout />
      </BrowserRouter>
    </StaffAuthProvider>
  );
}
