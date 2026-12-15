import { ArrowRight, Clock, ShieldCheck } from "lucide-react";

export default function HeroBanner() {
  const scrollToSpecialities = () => {
    const el = document.getElementById("speciality");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="flex flex-col md:flex-row flex-wrap bg-primary rounded-2xl px-6 md:px-10 lg:px-16 overflow-hidden shadow-sm">
      {/* Left Content */}
      <div className="md:w-1/2 flex flex-col items-start justify-center gap-5 py-10 md:py-16 lg:py-20 m-auto">
        <div className="inline-flex items-center gap-2 bg-white/15 text-white text-xs font-medium px-3.5 py-1.5 rounded-full backdrop-blur-sm">
          <Clock className="w-3.5 h-3.5" />
          <span>Live Token &amp; Real-Time Wait Queue</span>
        </div>

        <h1 className="text-3xl md:text-4xl lg:text-5xl text-white font-semibold leading-tight">
          Book Appointment <br /> With Trusted Doctors
        </h1>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 text-white text-sm font-light">
          <div className="flex -space-x-2.5">
            {["RJ", "EL", "SP"].map((initials) => (
              <div
                key={initials}
                className="w-9 h-9 rounded-full bg-soft-tint text-primary border-2 border-primary flex items-center justify-center text-xs font-bold"
              >
                {initials}
              </div>
            ))}
          </div>
          <p className="text-white/90 max-w-md leading-relaxed">
            Browse verified specialists, reserve your exact 30-minute slot, and track your live queue token from anywhere.
          </p>
        </div>

        <button
          type="button"
          onClick={scrollToSpecialities}
          className="inline-flex items-center gap-2 bg-white px-7 py-3 rounded-full text-gray-800 text-sm font-medium hover:scale-[1.02] transition-transform shadow-sm"
        >
          Book appointment
          <ArrowRight className="w-4 h-4 text-primary" />
        </button>
      </div>

      {/* Right Illustration */}
      <div className="md:w-1/2 relative flex items-end justify-center pt-4 md:pt-8">
        <div className="w-full max-w-md bg-white/10 border border-white/20 rounded-t-3xl p-6 text-white backdrop-blur-sm">
          <div className="flex items-center justify-between mb-4">
            <span className="text-xs uppercase tracking-wider text-white/80 font-medium">
              Live Clinic Queue Preview
            </span>
            <span className="inline-flex items-center gap-1 text-xs bg-emerald-400/20 text-emerald-100 px-2.5 py-0.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-300 animate-pulse" />
              Live
            </span>
          </div>
          <div className="bg-white rounded-2xl p-4 text-gray-900 shadow-lg space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs text-gray-500">Now Serving</p>
                <p className="text-2xl font-bold text-primary">Token #2</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500">Your Token</p>
                <p className="text-lg font-semibold text-gray-900">#4</p>
              </div>
            </div>
            <div className="w-full bg-soft-tint h-2 rounded-full overflow-hidden">
              <div className="bg-primary h-full w-2/3 rounded-full" />
            </div>
            <div className="flex items-center justify-between text-xs text-gray-600 pt-1">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                1 patient ahead
              </span>
              <span className="font-medium text-gray-900">Est. wait: ~15 mins</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
