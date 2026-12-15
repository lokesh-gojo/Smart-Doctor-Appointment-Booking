import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  CalendarDays,
  UserPlus,
  Users,
  Radio,
  UserCog,
} from "lucide-react";
import { useStaffAuth } from "../context/StaffAuthContext";

const ADMIN_LINKS = [
  { to: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/admin/appointments", label: "All Appointments", icon: CalendarDays },
  { to: "/admin/add-doctor", label: "Add Doctor", icon: UserPlus },
  { to: "/admin/doctors-list", label: "Doctors List", icon: Users },
];

const DOCTOR_LINKS = [
  { to: "/doctor/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/doctor/live-queue", label: "Live Queue Control", icon: Radio },
  { to: "/doctor/appointments", label: "Appointments", icon: CalendarDays },
  { to: "/doctor/profile", label: "Profile", icon: UserCog },
];

export default function Sidebar() {
  const { role } = useStaffAuth();
  const links = role === "admin" ? ADMIN_LINKS : DOCTOR_LINKS;

  return (
    <aside className="min-h-[calc(100vh-61px)] bg-white border-r border-gray-200 w-16 md:w-64 shrink-0">
      <ul className="text-gray-700 mt-4">
        {links.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 py-3.5 px-4 md:px-7 cursor-pointer transition-colors ${
                  isActive
                    ? "bg-[#F2F3FF] border-r-4 border-primary text-primary font-medium"
                    : "hover:bg-gray-50"
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="hidden md:inline text-sm">{label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </aside>
  );
}
