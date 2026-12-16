import { ArrowRight } from "lucide-react";

export default function HeroBanner() {
  const scrollToSpecialities = () => {
    const el = document.getElementById("speciality");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="flex flex-col md:flex-row flex-wrap bg-[#4D5EFF] rounded-xl px-6 md:px-10 lg:px-16 overflow-hidden">
      {/* Left Content */}
      <div className="md:w-1/2 flex flex-col items-start justify-center gap-4 py-10 m-auto md:py-[7vw]">
        <h1 className="text-3xl md:text-4xl lg:text-5xl text-white font-semibold leading-tight">
          Book Appointment <br /> With Trusted Doctors
        </h1>

        <div className="flex flex-col md:flex-row items-start md:items-center gap-3 text-white text-sm font-light">
          <div className="flex -space-x-2.5 shrink-0">
            {[
              "/images/doctors/doc1.jpg",
              "/images/doctors/doc2.jpg",
              "/images/doctors/doc7.jpg",
            ].map((src, idx) => (
              <img
                key={src}
                src={src}
                alt={`Doctor ${idx + 1}`}
                className="w-10 h-10 rounded-full object-cover border-2 border-[#4D5EFF] bg-soft-tint"
              />
            ))}
          </div>
          <p className="text-white/95 leading-relaxed max-w-md">
            Simply browse through our extensive list of trusted doctors,
            <br className="hidden sm:block" /> schedule your appointment hassle-free.
          </p>
        </div>

        <button
          type="button"
          onClick={scrollToSpecialities}
          className="flex items-center gap-2 bg-white px-8 py-3 rounded-full text-gray-700 text-sm font-medium mt-2 hover:scale-105 transition-transform duration-300 shadow-sm"
        >
          Book appointment
          <ArrowRight className="w-4 h-4 text-gray-700" />
        </button>
      </div>

      {/* Right Doctor Group Photo */}
      <div className="md:w-1/2 relative flex items-end justify-center md:justify-end">
        <img
          src="/images/hero-doctors.jpg"
          alt="Trusted medical specialists"
          className="w-full max-w-lg md:max-w-none md:h-[92%] object-cover object-top rounded-lg"
          style={{
            WebkitMaskImage:
              "linear-gradient(to right, transparent 0%, black 14%, black 92%, transparent 100%)",
            maskImage:
              "linear-gradient(to right, transparent 0%, black 14%, black 92%, transparent 100%)",
          }}
        />
      </div>
    </section>
  );
}
