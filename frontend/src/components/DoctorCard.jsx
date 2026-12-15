import { useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function DoctorCard({ doctor }) {
  const navigate = useNavigate();
  const { currencySymbol } = useAuth();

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
      className="border border-[#C9D8FF] rounded-xl overflow-hidden cursor-pointer hover:-translate-y-1.5 transition-all duration-300 bg-white shadow-sm hover:shadow-md flex flex-col"
    >
      <div className="bg-soft-tint aspect-[4/3] w-full flex items-center justify-center overflow-hidden relative">
        <img
          src={doctor.image}
          alt={doctor.name}
          className="w-full h-full object-cover"
        />
        {doctor.ratingCount > 0 && (
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 bg-white/95 text-gray-800 text-xs font-semibold px-2 py-0.5 rounded-full shadow-sm">
            <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
            {doctor.ratingAvg}
          </span>
        )}
      </div>
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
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

        <div className="flex items-center justify-between text-xs text-gray-500 mt-3 pt-2.5 border-t border-gray-100">
          <span>{doctor.experience}</span>
          <span className="font-semibold text-gray-900">
            {currencySymbol}
            {doctor.fees}
          </span>
        </div>
      </div>
    </div>
  );
}
