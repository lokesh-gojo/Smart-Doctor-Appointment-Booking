import { useNavigate } from "react-router-dom";
import HeroBanner from "../components/HeroBanner";
import SpecialityMenu from "../components/SpecialityMenu";
import DoctorCard from "../components/DoctorCard";
import { useAuth } from "../context/AuthContext";
import { assetUrl } from "../utils/assetUrl";

export default function Home() {
  const { doctors, loadingDoctors, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const topDoctors = doctors.slice(0, 10);

  return (
    <div>
      <HeroBanner />
      <SpecialityMenu />

      {/* Top Doctors to Book */}
      <section className="flex flex-col items-center gap-4 my-16 text-[#262626]">
        <h2 className="text-3xl font-medium">Top Doctors to Book</h2>
        <p className="sm:w-1/3 text-center text-sm text-gray-600">
          Simply browse through our extensive list of trusted doctors.
        </p>

        {loadingDoctors ? (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-5">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div
                key={idx}
                className="h-72 rounded-xl bg-soft-tint/50 animate-pulse border border-[#C8DCEB]"
              />
            ))}
          </div>
        ) : (
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-5 gap-y-6">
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
          className="bg-soft-tint text-[#0B3B8C] font-medium px-12 py-3 rounded-full mt-10 hover:bg-primary hover:text-white transition-colors border border-[#C8DCEB]"
        >
          more
        </button>
      </section>

      {/* Bottom CTA Banner */}
      <section className="flex flex-col md:flex-row bg-gradient-to-br from-[#0B3B8C] via-[#094C86] to-[#0A6680] rounded-2xl px-6 sm:px-10 md:px-14 lg:px-12 my-20 overflow-hidden shadow-lg">
        <div className="flex-1 py-8 sm:py-10 md:py-16 lg:py-20 lg:pl-5">
          <div className="text-xl sm:text-2xl md:text-3xl lg:text-5xl font-semibold text-white leading-tight">
            <p>Book Appointment</p>
            <p className="mt-3">With 100+ Trusted Doctors</p>
          </div>
          <button
            type="button"
            onClick={() => {
              navigate(isAuthenticated ? "/doctors" : "/login");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="bg-white text-sm sm:text-base text-[#595959] px-8 py-3 rounded-full mt-6 hover:scale-105 transition-all"
          >
            {isAuthenticated ? "Browse Doctors" : "Create account"}
          </button>
        </div>

        <div className="hidden md:flex md:w-1/2 lg:w-[340px] relative items-end justify-end">
          <img
            src={assetUrl("/images/doctors/doc2.jpg")}
            alt="Trusted specialist"
            className="w-72 h-72 object-cover object-top rounded-t-2xl shadow-lg"
          />
        </div>
      </section>
    </div>
  );
}
