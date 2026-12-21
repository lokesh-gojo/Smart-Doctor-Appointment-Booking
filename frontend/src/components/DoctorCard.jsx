import { useNavigate } from "react-router-dom";
import { Star } from "lucide-react";
import { assetUrl } from "../utils/assetUrl";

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
      className="border border-[#C8DCEB] rounded-xl overflow-hidden cursor-pointer hover:-translate-y-2.5 transition-all duration-500 bg-white flex flex-col"
    >
      <div className="bg-[#EEF4F9] aspect-square w-full overflow-hidden relative">
        <img
          src={assetUrl(doctor.image)}
          alt={doctor.name}
          className="w-full h-full object-cover object-top"
        />
        {doctor.ratingCount > 0 && (
          <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 bg-white/95 text-gray-800 text-[11px] font-semibold px-2 py-0.5 rounded-full shadow-sm">
            <Star className="w-3 h-3 text-amber-500 fill-amber-400" />
            {doctor.ratingAvg}
          </span>
        )}
      </div>

      <div className="p-4">
        <div
          className={`flex items-center gap-2 text-sm text-center ${
            doctor.available ? "text-green-500" : "text-red-500"
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              doctor.available ? "bg-green-500" : "bg-red-500"
            }`}
          />
          <span>{doctor.available ? "Available" : "Unavailable"}</span>
        </div>
        <p className="text-neutral-800 text-lg font-medium truncate mt-0.5">
          {doctor.name}
        </p>
        <p className="text-zinc-600 text-sm">{doctor.speciality}</p>
      </div>
    </div>
  );
}
