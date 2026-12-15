import { useNavigate } from "react-router-dom";
import HeroBanner from "../components/HeroBanner";
import SpecialityMenu from "../components/SpecialityMenu";
import DoctorCard from "../components/DoctorCard";
import { useAuth } from "../context/AuthContext";

export default function Home() {
  const { doctors, loadingDoctors, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const topDoctors = doctors.slice(0, 10);

  return (
    <div>
      <HeroBanner />
      <SpecialityMenu />

      {/* Top Doctors to Book */}
      <section className="flex flex-col items-center gap-4 my-10 text-gray-900">
        <h2 className="text-2xl sm:text-3xl font-semibold">Top Doctors to Book</h2>
        <p className="sm:w-1/2 text-center text-sm text-gray-600">
          Browse our trusted specialists and reserve your preferred time slot with real-time token tracking.
        </p>

        {loadingDoctors ? (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-5">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="h-64 rounded-xl bg-soft-tint/50 animate-pulse border border-[#C9D8FF]"
              />
            ))}
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 gap-y-6 pt-5">
            {topDoctors.map((doc) => (
              <DoctorCard key={doc._id} doctor={doc} />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            navigate("/doctors");
            window.scrollTo({ top: 0, behavior: "smooth" });
          }}
          className="bg-soft-tint text-gray-700 hover:bg-primary hover:text-white px-10 py-3 rounded-full mt-8 font-medium transition-colors"
        >
          More Doctors
        </button>
      </section>

      {/* Bottom CTA Banner */}
      <section className="flex flex-col md:flex-row items-center justify-between bg-primary rounded-2xl px-8 sm:px-12 lg:px-16 py-10 md:py-14 my-14 text-white gap-6">
        <div className="space-y-4 max-w-xl">
          <h3 className="text-2xl sm:text-3xl lg:text-4xl font-semibold leading-snug">
            Book Appointment <br /> With 10+ Verified Specialists
          </h3>
          <p className="text-white/85 text-sm">
            Skip the physical waiting room. Receive an instant token number and live wait-time alerts right from your phone.
          </p>
          <button
            type="button"
            onClick={() => {
              navigate(isAuthenticated ? "/doctors" : "/login");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="bg-white text-gray-800 text-sm font-medium px-8 py-3 rounded-full hover:scale-[1.02] transition-transform"
          >
            {isAuthenticated ? "Browse Doctors" : "Create account"}
          </button>
        </div>

        <div className="bg-white/10 border border-white/20 rounded-2xl p-6 w-full md:w-72 space-y-3">
          <p className="text-xs uppercase tracking-wider text-white/80">
            Zero Bottlenecks
          </p>
          <p className="text-lg font-semibold">Instant Slot Release</p>
          <p className="text-xs text-white/80 leading-relaxed">
            Cancelled appointments immediately free up the slot and automatically move waiting patients forward in the live queue.
          </p>
        </div>
      </section>
    </div>
  );
}
