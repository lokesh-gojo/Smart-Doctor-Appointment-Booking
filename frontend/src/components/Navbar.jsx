import { useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import { ChevronDown, Menu, X, Stethoscope, User } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import brandConfig from "../config/brandConfig";

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    setDropdownOpen(false);
    setShowMenu(false);
    logout();
    navigate("/");
  };

  return (
    <header className="flex items-center justify-between text-sm py-4 mb-5 border-b border-gray-200 relative z-30">
      <Link to="/" className="flex items-center gap-2.5 group">
        <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white shadow-sm group-hover:bg-primary-hover transition-colors">
          <Stethoscope className="w-5 h-5" />
        </div>
        <span className="text-xl font-bold tracking-tight text-gray-900">
          {brandConfig.appName}
        </span>
      </Link>

      <ul className="hidden md:flex items-center gap-7 font-medium text-gray-700">
        <NavLink to="/" end className="py-1 hover:text-primary transition-colors">
          <li>HOME</li>
          <hr className="border-none outline-none h-0.5 bg-primary w-3/5 m-auto hidden mt-0.5" />
        </NavLink>
        <NavLink to="/doctors" className="py-1 hover:text-primary transition-colors">
          <li>ALL DOCTORS</li>
          <hr className="border-none outline-none h-0.5 bg-primary w-3/5 m-auto hidden mt-0.5" />
        </NavLink>
        <NavLink to="/about" className="py-1 hover:text-primary transition-colors">
          <li>ABOUT</li>
          <hr className="border-none outline-none h-0.5 bg-primary w-3/5 m-auto hidden mt-0.5" />
        </NavLink>
        <NavLink to="/contact" className="py-1 hover:text-primary transition-colors">
          <li>CONTACT</li>
          <hr className="border-none outline-none h-0.5 bg-primary w-3/5 m-auto hidden mt-0.5" />
        </NavLink>
      </ul>

      <div className="flex items-center gap-3">
        {isAuthenticated ? (
          <div className="flex items-center gap-2.5 relative">
            <Link
              to="/my-appointments"
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium px-3.5 py-1.5 rounded-full bg-soft-tint text-primary border border-[#C9D8FF] hover:bg-primary hover:text-white transition-colors"
            >
              My Queue
            </Link>
            <button
              type="button"
              onClick={() => setDropdownOpen((prev) => !prev)}
              className="flex items-center gap-2 px-2 py-1 rounded-full hover:bg-gray-100 transition-colors"
            >
              <div className="w-8 h-8 rounded-full bg-soft-tint text-primary flex items-center justify-center font-semibold border border-[#C9D8FF]">
                {user?.name ? user.name.charAt(0).toUpperCase() : <User className="w-4 h-4" />}
              </div>
              <span className="hidden sm:inline font-medium text-gray-800 max-w-[120px] truncate">
                {user?.name}
              </span>
              <ChevronDown className="w-4 h-4 text-gray-500" />
            </button>

            {dropdownOpen && (
              <div
                onMouseLeave={() => setDropdownOpen(false)}
                className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2 text-gray-700 z-40"
              >
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate("/my-profile");
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-soft-tint hover:text-primary transition-colors"
                >
                  My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    navigate("/my-appointments");
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-soft-tint hover:text-primary transition-colors"
                >
                  My Appointments
                </button>
                <hr className="my-1 border-gray-100" />
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full text-left px-4 py-2 text-red-600 hover:bg-red-50 transition-colors"
                >
                  Logout
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => navigate("/login")}
            className="bg-primary hover:bg-primary-hover text-white px-6 py-2.5 rounded-full font-medium hidden md:block transition-colors shadow-sm"
          >
            Create account
          </button>
        )}

        <button
          type="button"
          onClick={() => setShowMenu(true)}
          className="md:hidden p-2 rounded-lg text-gray-700 hover:bg-gray-100"
          aria-label="Open menu"
        >
          <Menu className="w-6 h-6" />
        </button>
      </div>

      {/* Mobile Drawer */}
      {showMenu && (
        <div className="fixed inset-0 bg-white z-50 md:hidden flex flex-col p-6">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center text-white">
                <Stethoscope className="w-5 h-5" />
              </div>
              <span className="text-xl font-bold">{brandConfig.appName}</span>
            </div>
            <button
              type="button"
              onClick={() => setShowMenu(false)}
              className="p-2 rounded-lg text-gray-600 hover:bg-gray-100"
              aria-label="Close menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
          <nav className="flex flex-col gap-4 text-base font-medium">
            <NavLink to="/" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              HOME
            </NavLink>
            <NavLink to="/doctors" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              ALL DOCTORS
            </NavLink>
            <NavLink to="/about" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              ABOUT
            </NavLink>
            <NavLink to="/contact" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              CONTACT
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/my-appointments" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100 text-primary">
                  My Appointments
                </NavLink>
                <NavLink to="/my-profile" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
                  My Profile
                </NavLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="text-left py-2 text-red-600"
                >
                  Logout
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  navigate("/login");
                }}
                className="mt-4 bg-primary text-white py-3 rounded-full font-medium"
              >
                Create account / Login
              </button>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
