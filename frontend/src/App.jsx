import { BrowserRouter, Routes, Route } from "react-router-dom";
import { RealtimeProvider } from "@neon/realtime-react";
import { realtimeClient } from "./lib/realtimeClient";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import HospitalQuickRail from "./components/HospitalQuickRail";
import Home from "./pages/Home";
import AllDoctors from "./pages/AllDoctors";
import DoctorBooking from "./pages/DoctorBooking";
import BookAppointment from "./pages/BookAppointment";
import MyAppointments from "./pages/MyAppointments";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import About from "./pages/About";
import Contact from "./pages/Contact";
import LobbyDisplay from "./pages/LobbyDisplay";
import DoctorQueueMobile from "./pages/DoctorQueueMobile";
import InstallAppBanner from "./components/InstallAppBanner";
import MobileBottomNav from "./components/MobileBottomNav";

export default function App() {
  const content = (
    <AuthProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <div className="min-h-screen flex flex-col bg-[#F5F8FC] pb-20 md:pb-0">
          <Navbar />
          <InstallAppBanner />
          <HospitalQuickRail />
          <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 py-4">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/doctors" element={<AllDoctors />} />
              <Route path="/doctors/:speciality" element={<AllDoctors />} />
              <Route path="/book-appointment" element={<BookAppointment />} />
              <Route path="/appointment/:doctorId" element={<DoctorBooking />} />
              <Route path="/queue-display/:doctorId" element={<LobbyDisplay />} />
              <Route path="/doctor-queue" element={<DoctorQueueMobile />} />
              <Route path="/my-appointments" element={<MyAppointments />} />
              <Route path="/my-profile" element={<Profile />} />
              <Route path="/login" element={<Login />} />
              <Route path="/patient-login" element={<Login />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
            </Routes>
          </main>
          <div className="bg-white border-t border-gray-200">
            <div className="mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8">
              <Footer />
            </div>
          </div>
          <MobileBottomNav />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );

  if (!realtimeClient) return content;

  return <RealtimeProvider client={realtimeClient}>{content}</RealtimeProvider>;
}
