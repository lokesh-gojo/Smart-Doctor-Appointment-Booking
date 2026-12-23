import { NavLink } from "react-router-dom";
import {
  Home,
  Stethoscope,
  CalendarPlus,
  Ticket,
  ClipboardList,
} from "lucide-react";

const TABS = [
  { to: "/", label: "Home", icon: Home, end: true },
  { to: "/doctors", label: "Doctors", icon: Stethoscope },
  { to: "/book-appointment", label: "Book", icon: CalendarPlus },
  { to: "/my-appointments", label: "Tokens", icon: Ticket },
  { to: "/doctor-queue", label: "Dr. Queue", icon: ClipboardList },
];

export default function MobileBottomNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-white/95 backdrop-blur border-t border-gray-200 shadow-[0_-4px_16px_rgba(11,59,140,0.06)] pb-safe"
    >
      <div className="grid grid-cols-5 h-16">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive
                  ? "text-[#0B3B8C]"
                  : "text-gray-500 hover:text-gray-800"
              }`
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={`p-1.5 rounded-xl transition-colors ${
                    isActive ? "bg-[#EEF4F9]" : ""
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </span>
                <span className="leading-none">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
