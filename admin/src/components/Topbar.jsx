import { Stethoscope } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useStaffAuth } from "../context/StaffAuthContext";
import brandConfig from "../config/brandConfig";

export default function Topbar() {
  const { role, profile, logout } = useStaffAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/");
  };

  return (
    <header className="flex justify-between items-center px-4 sm:px-8 py-3.5 border-b border-gray-200 bg-white sticky top-0 z-30">
      <div className="flex items-center gap-3 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white">
            <Stethoscope className="w-4 h-4" />
          </div>
          <span className="text-lg font-bold text-gray-900">
            {brandConfig.appName}
          </span>
        </div>

        <span className="border border-gray-300 px-3 py-0.5 rounded-full text-gray-700 font-medium capitalize">
          {role}
        </span>

        {role === "doctor" && profile?.name && (
          <span className="hidden sm:inline text-sm text-gray-500">
            &bull; {profile.name}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={handleLogout}
        className="bg-primary hover:bg-primary-hover text-white text-xs sm:text-sm px-6 py-2 rounded-full font-medium transition-colors"
      >
        Logout
      </button>
    </header>
  );
}
