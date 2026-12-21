import { Link } from "react-router-dom";

function SpecialityIllustration({ type }) {
  switch (type) {
    case "General Physician":
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <circle cx="40" cy="27" r="12" fill="#F4C7A1" />
          <path d="M28 24c0-8 5-13 12-13s12 5 12 13c-3-3-7-4-12-4s-9 1-12 4z" fill="#3B4254" />
          <path d="M20 66c2-14 10-22 20-22s18 8 20 22H20z" fill="#FFFFFF" />
          <path d="M32 45l8 12 8-12" fill="none" stroke="#0A6680" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="47" cy="54" r="3" fill="#0B3B8C" />
        </svg>
      );
    case "Gynecologist":
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <path d="M26 26c0-10 6-16 14-16s14 6 14 16v12H26V26z" fill="#334155" />
          <circle cx="40" cy="27" r="11" fill="#F4C7A1" />
          <path d="M21 66c2-13 9-21 19-21s17 8 19 21H21z" fill="#38BDF8" />
          <path d="M34 45l6 10 6-10" fill="#FFFFFF" />
          <path d="M40 52c2.5-2.5 6-1 6 2 0 3.2-6 7-6 7s-6-3.8-6-7c0-3 3.5-4.5 6-2z" fill="#F43F5E" />
        </svg>
      );
    case "Dermatologist":
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <circle cx="40" cy="39" r="17" fill="#F8D2B5" />
          <path d="M23 36c0-11 8-18 17-18s17 7 17 18c-5-4-11-6-17-6s-12 2-17 6z" fill="#3B82F6" />
          <circle cx="34" cy="39" r="2" fill="#334155" />
          <circle cx="46" cy="39" r="2" fill="#334155" />
          <path d="M35 47c2.5 2 7.5 2 10 0" fill="none" stroke="#B45309" strokeWidth="2" strokeLinecap="round" />
          <path d="M58 24l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#0A6680" />
        </svg>
      );
    case "Pediatrician":
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <circle cx="40" cy="40" r="18" fill="#FDE2C8" />
          <path d="M37 22c0-4 6-5 7-1" fill="none" stroke="#92400E" strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="33" cy="39" r="2.2" fill="#1E293B" />
          <circle cx="47" cy="39" r="2.2" fill="#1E293B" />
          <circle cx="29" cy="44" r="3" fill="#FDA4AF" opacity="0.7" />
          <circle cx="51" cy="44" r="3" fill="#FDA4AF" opacity="0.7" />
          <path d="M36 47c2.5 2.2 5.5 2.2 8 0" fill="none" stroke="#9A3412" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "Neurologist":
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <path
            d="M39 22c-8 0-15 6-15 14 0 3 1 5 2 7-2 2-2 6 0 9 3 4 8 5 13 4v-34zm2 0v34c5 1 10 0 13-4 2-3 2-7 0-9 1-2 2-4 2-7 0-8-7-14-15-14z"
            fill="#60A5FA"
            stroke="#3B82F6"
            strokeWidth="2"
          />
          <path d="M30 33c3 0 4 3 4 5m-5 7c3 0 5 2 5 4m16-16c-3 0-4 3-4 5m5 7c-3 0-5 2-5 4" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 80 80" className="w-14 h-14">
          <path
            d="M35 18v12c0 5-10 7-11 17-1 8 6 15 15 15 10 0 17-7 17-16 0-8-6-13-11-15V18"
            fill="#93C5FD"
            stroke="#3B82F6"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M34 45c2 3 8 3 11 0" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
  }
}

const SPECIALITY_ITEMS = [
  "General Physician",
  "Gynecologist",
  "Dermatologist",
  "Pediatrician",
  "Neurologist",
  "Gastroenterologist",
];

export default function SpecialityMenu() {
  return (
    <section
      id="speciality"
      className="flex flex-col items-center gap-4 py-16 text-gray-800"
    >
      <h2 className="text-3xl font-medium text-gray-900">Find by Speciality</h2>
      <p className="sm:w-1/3 text-center text-sm text-gray-600">
        Simply browse through our extensive list of trusted doctors, schedule your appointment hassle-free.
      </p>

      <div className="flex sm:justify-center gap-6 pt-5 w-full overflow-x-auto pb-2">
        {SPECIALITY_ITEMS.map((name) => (
          <Link
            key={name}
            to={`/doctors/${encodeURIComponent(name)}`}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="flex flex-col items-center text-xs cursor-pointer shrink-0 hover:-translate-y-2.5 transition-all duration-500 group"
          >
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-b from-[#DCEBF5] to-[#EEF4F9] flex items-center justify-center mb-2 shadow-sm group-hover:shadow-md transition-shadow border border-[#C8DCEB]/70">
              <SpecialityIllustration type={name} />
            </div>
            <p className="text-center text-gray-700 font-medium">{name}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}
