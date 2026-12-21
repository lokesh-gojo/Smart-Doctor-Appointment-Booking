import { ArrowRight, ShieldCheck, Video } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { assetUrl } from "../utils/assetUrl";

export default function HeroBanner() {
  const navigate = useNavigate();

  return (
    <section className="flex flex-col md:flex-row flex-wrap bg-gradient-to-br from-[#0B3B8C] via-[#094C86] to-[#0A6680] rounded-2xl px-6 md:px-10 lg:px-14 overflow-hidden shadow-lg">
      {/* Left Content */}
      <div className="md:w-1/2 flex flex-col items-start justify-center gap-4 py-10 m-auto md:py-[5.5vw]">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider px-3 py-1 rounded-full bg-white/15 text-emerald-200 border border-white/15">
          <ShieldCheck className="w-3.5 h-3.5" />
          NABH Accredited &bull; Live OPD Token Queue
        </span>

        <h1 className="text-3xl md:text-4xl lg:text-5xl text-white font-bold leading-tight">
          Book Hospital Appointment <br /> With Trusted Specialists
        </h1>

        <div className="flex flex-col md:flex-row items-start md:items-center gap-3 text-white text-sm font-light">
          <div className="flex -space-x-2.5 shrink-0">
            {[
              assetUrl("/images/doctors/doc1.jpg"),
              assetUrl("/images/doctors/doc2.jpg"),
              assetUrl("/images/doctors/doc7.jpg"),
            ].map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`Doctor ${idx + 1}`}
                className="w-10 h-10 rounded-full object-cover border-2 border-[#0B3B8C] bg-soft-tint"
              />
            ))}
          </div>
          <p className="text-sky-100/95 leading-relaxed max-w-md">
            Instant UHID registration, Face-to-Face OPD &amp; Telemedicine slots,
            and real-time queue token tracking with live alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 mt-2">
          <button
            type="button"
            onClick={() => navigate("/book-appointment")}
            className="flex items-center gap-2 bg-white px-7 py-3 rounded-full text-[#0B3B8C] text-sm font-semibold hover:bg-sky-50 transition-colors shadow-sm"
          >
            Book Appointment
            <ArrowRight className="w-4 h-4 text-[#0B3B8C]" />
          </button>
          <button
            type="button"
            onClick={() => navigate("/book-appointment?type=TELEMEDICINE")}
            className="flex items-center gap-2 bg-[#E8601A] hover:bg-[#CF5314] px-6 py-3 rounded-full text-white text-sm font-semibold transition-colors shadow-sm"
          >
            <Video className="w-4 h-4" />
            Telemedicine
          </button>
        </div>
      </div>

      {/* Right Doctor Group Cutout (Transparent PNG blended seamlessly on gradient) */}
      <div className="md:w-1/2 relative flex items-end justify-center md:justify-end">
        <img
          src={assetUrl("/images/hero-doctors.png")}
          alt="Trusted medical specialists"
          className="w-full max-w-lg md:max-w-none md:h-[94%] object-contain object-bottom drop-shadow-sm"
        />
      </div>
    </section>
  );
}
