import { useNavigate } from "react-router-dom";

export default function DoctorCard({ doctor }) {
  const navigate = useNavigate();

  return (
    <div
      onClick={() => {
        navigate(`/appointment/${doctor._id}`);
        window.scrollTo({ top: 0, behavior: "smooth" });
      }}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          navigate(`/appointment/${doctor._id}`);
        }
      }}
      className="border border-[#C9D8FF] rounded-xl overflow-hidden cursor-pointer hover:-translate-y-1.5 transition-all duration-300 bg-white shadow-sm hover:shadow-md"
    >
      <div className="bg-soft-tint aspect-[4/3] w-full flex items-center justify-center overflow-hidden">
        <img
          src={doctor.image}
          alt={doctor.name}
          className="w-full h-full object-cover"
        />
      </div>
      <div className="p-4">
        <div
          className={`flex items-center gap-2 text-xs font-medium mb-1 ${
            doctor.available ? "text-emerald-600" : "text-red-500"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              doctor.available ? "bg-emerald-500" : "bg-red-500"
            }`}
          />
          <span>{doctor.available ? "Available" : "Unavailable"}</span>
        </div>
        <p className="text-gray-900 text-base font-semibold truncate">
          {doctor.name}
        </p>
        <p className="text-gray-600 text-xs mt-0.5">{doctor.speciality}</p>
      </div>
    </div>
  );
}
