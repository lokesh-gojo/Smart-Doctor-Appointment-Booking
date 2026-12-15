import { Link } from "react-router-dom";
import {
  Stethoscope,
  HeartPulse,
  Sparkles,
  Baby,
  Brain,
  Activity,
} from "lucide-react";

const SPECIALITY_ITEMS = [
  { name: "General Physician", icon: Stethoscope },
  { name: "Gynecologist", icon: HeartPulse },
  { name: "Dermatologist", icon: Sparkles },
  { name: "Pediatrician", icon: Baby },
  { name: "Neurologist", icon: Brain },
  { name: "Gastroenterologist", icon: Activity },
];

export default function SpecialityMenu() {
  return (
    <section
      id="speciality"
      className="flex flex-col items-center gap-4 py-14 text-gray-800"
    >
      <h2 className="text-2xl sm:text-3xl font-semibold text-gray-900">
        Find by Speciality
      </h2>
      <p className="sm:w-1/2 text-center text-sm text-gray-600">
        Select a medical specialty to explore available doctors and book a hassle-free consultation slot.
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-5 pt-6 w-full max-w-4xl">
        {SPECIALITY_ITEMS.map(({ name, icon: Icon }) => (
          <Link
            key={name}
            to={`/doctors/${encodeURIComponent(name)}`}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex flex-col items-center text-xs cursor-pointer group hover:-translate-y-1.5 transition-transform duration-300"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-soft-tint border border-[#C9D8FF] flex items-center justify-center text-primary group-hover:bg-primary group-hover:text-white transition-colors shadow-sm mb-2.5">
              <Icon className="w-9 h-9" />
            </div>
            <p className="text-center font-medium text-gray-700 group-hover:text-primary transition-colors">
              {name}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
