import { useNavigate } from "react-router-dom";
import { CalendarPlus, PhoneCall, Radio, Video } from "lucide-react";
import brandConfig from "../config/brandConfig";

export default function HospitalQuickRail() {
  const navigate = useNavigate();

  return (
    <aside
      aria-label="Hospital Quick Actions"
      className="fixed right-0 top-1/2 -translate-y-1/2 z-40 hidden lg:flex flex-col shadow-xl rounded-l-xl overflow-hidden border border-r-0 border-white/20"
    >
      <button
        type="button"
        onClick={() => navigate("/book-appointment")}
        title="Book Appointment"
        className="w-11 h-11 bg-[#0B3B8C] hover:bg-[#082D6B] text-white flex items-center justify-center transition-colors border-b border-white/15"
      >
        <CalendarPlus className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => navigate("/book-appointment?type=TELEMEDICINE")}
        title="Telemedicine Consultation"
        className="w-11 h-11 bg-[#E8601A] hover:bg-[#CF5314] text-white flex items-center justify-center transition-colors border-b border-white/15"
      >
        <Video className="w-5 h-5" />
      </button>
      <button
        type="button"
        onClick={() => navigate("/my-appointments")}
        title="Track Live Token Queue"
        className="w-11 h-11 bg-[#0A6680] hover:bg-[#085166] text-white flex items-center justify-center transition-colors border-b border-white/15"
      >
        <Radio className="w-5 h-5" />
      </button>
      <a
        href={`tel:${brandConfig.contact.emergency.replace(/\s+/g, "")}`}
        title={`24×7 Emergency: ${brandConfig.contact.emergency}`}
        className="w-11 h-11 bg-[#DC2626] hover:bg-[#B91C1C] text-white flex items-center justify-center transition-colors"
      >
        <PhoneCall className="w-5 h-5" />
      </a>
    </aside>
  );
}
