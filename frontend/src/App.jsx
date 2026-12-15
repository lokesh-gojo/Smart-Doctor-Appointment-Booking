import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Home from "./pages/Home";
import AllDoctors from "./pages/AllDoctors";
import DoctorBooking from "./pages/DoctorBooking";
import MyAppointments from "./pages/MyAppointments";
import Profile from "./pages/Profile";
import Login from "./pages/Login";
import About from "./pages/About";
import Contact from "./pages/Contact";
import LobbyDisplay from "./pages/LobbyDisplay";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="mx-4 sm:mx-[8%] lg:mx-[10%] min-h-screen flex flex-col">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/doctors" element={<AllDoctors />} />
              <Route path="/doctors/:speciality" element={<AllDoctors />} />
              <Route path="/appointment/:doctorId" element={<DoctorBooking />} />
              <Route path="/queue-display/:doctorId" element={<LobbyDisplay />} />
              <Route path="/my-appointments" element={<MyAppointments />} />
              <Route path="/my-profile" element={<Profile />} />
              <Route path="/login" element={<Login />} />
              <Route path="/about" element={<About />} />
              <Route path="/contact" element={<Contact />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
