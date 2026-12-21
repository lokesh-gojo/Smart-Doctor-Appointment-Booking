import { useEffect, useRef, useState } from "react";
import { NavLink, Link, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Menu,
  X,
  User,
  Search,
  ShieldCheck,
  Phone,
  Award,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import brandConfig from "../config/brandConfig";
import TokenNotificationBell from "./TokenNotificationBell";
import { assetUrl } from "../utils/assetUrl";

export default function Navbar() {
  const { isAuthenticated, user, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setDropdownOpen(false);
      }
    }
    if (dropdownOpen) {
      document.addEventListener("mousedown", handleOutside);
    }
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [dropdownOpen]);

  const handleLogout = () => {
    setDropdownOpen(false);
    setShowMenu(false);
    logout();
    navigate("/");
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (q) {
      navigate(`/doctors?q=${encodeURIComponent(q)}`);
    } else {
      navigate("/doctors");
    }
  };

  return (
    <header className="sticky top-0 z-30 shadow-md">
      {/* Hospital Trust & Emergency Utility Strip */}
      <div className="bg-[#072A63] text-white/90 text-[11px] sm:text-xs">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 h-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 overflow-hidden">
            <span className="inline-flex items-center gap-1 font-medium text-emerald-300 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              NABH Accredited
            </span>
            <span className="hidden sm:inline text-white/40">|</span>
            <span className="hidden sm:inline-flex items-center gap-1 text-white/85 shrink-0">
              <Award className="w-3.5 h-3.5 text-sky-300" />
              ISO 27001:2022 Certified
            </span>
            <span className="hidden md:inline text-white/40">|</span>
            <span className="hidden md:inline truncate text-white/75">
              {brandConfig.contact.hours}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href={`tel:${brandConfig.contact.emergency.replace(/\s+/g, "")}`}
              className="inline-flex items-center gap-1 font-semibold text-red-200 hover:text-white"
            >
              <Phone className="w-3 h-3" />
              <span className="hidden sm:inline">24×7 Emergency:</span>{" "}
              {brandConfig.contact.emergency}
            </a>
          </div>
        </div>
      </div>

      {/* Main Deep Navy Hospital Navigation Bar */}
      <div className="bg-[#0B3B8C] text-white">
        <div className="mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-4">
          {/* Brand + Accreditation Seals */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0 group">
            <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <img
                src={assetUrl("/images/mediqueue-icon.png")}
                alt={brandConfig.appName}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="leading-tight">
              <span className="block text-lg font-bold tracking-tight text-white">
                {brandConfig.appName}
              </span>
              <span className="hidden sm:block text-[10px] uppercase tracking-wider text-sky-200 font-medium">
                {brandConfig.subtitle}
              </span>
            </div>
          </Link>

          {/* Center Clinical Links */}
          <ul className="hidden xl:flex items-center gap-6 text-[13px] font-medium text-white/90">
            <li>
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  `py-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-300/70 transition-colors ${
                    isActive
                      ? "text-white font-semibold border-b-2 border-sky-300"
                      : "hover:text-sky-200"
                  }`
                }
              >
                Home
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/doctors"
                className={({ isActive }) =>
                  `py-1 transition-colors ${
                    isActive
                      ? "text-white font-semibold border-b-2 border-sky-300"
                      : "hover:text-sky-200"
                  }`
                }
              >
                Doctors &amp; Departments
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/book-appointment"
                className={({ isActive }) =>
                  `py-1 transition-colors ${
                    isActive
                      ? "text-white font-semibold border-b-2 border-sky-300"
                      : "hover:text-sky-200"
                  }`
                }
              >
                Book Appointment
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/about"
                className={({ isActive }) =>
                  `py-1 transition-colors ${
                    isActive
                      ? "text-white font-semibold border-b-2 border-sky-300"
                      : "hover:text-sky-200"
                  }`
                }
              >
                About
              </NavLink>
            </li>
            <li>
              <NavLink
                to="/contact"
                className={({ isActive }) =>
                  `py-1 transition-colors ${
                    isActive
                      ? "text-white font-semibold border-b-2 border-sky-300"
                      : "hover:text-sky-200"
                  }`
                }
              >
                Contact
              </NavLink>
            </li>
          </ul>

          {/* Right: Search Bar + Auth / Notifications */}
          <div className="flex items-center gap-2.5 sm:gap-3">
            <form
              onSubmit={handleSearchSubmit}
              className="hidden md:flex items-center bg-white rounded-full overflow-hidden shadow-sm h-9"
            >
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search Doctors / Departments"
                className="w-40 lg:w-52 px-3.5 text-xs text-gray-800 placeholder-gray-400 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Search doctors"
                className="h-full px-3 bg-[#0A6680] hover:bg-[#085166] text-white flex items-center justify-center transition-colors"
              >
                <Search className="w-4 h-4" />
              </button>
            </form>

            {isAuthenticated ? (
              <div className="flex items-center gap-2 relative" ref={dropdownRef}>
                <div className="bg-white/10 rounded-full">
                  <TokenNotificationBell />
                </div>
                <Link
                  to="/my-appointments"
                  className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-full bg-[#0A6680] hover:bg-[#085166] text-white transition-colors"
                >
                  My Queue
                </Link>
                <button
                  type="button"
                  onClick={() => setDropdownOpen((prev) => !prev)}
                  className="flex items-center gap-2 px-2 py-1 rounded-full bg-white/10 hover:bg-white/20 transition-colors"
                >
                  <div className="w-8 h-8 rounded-full bg-white text-[#0B3B8C] flex items-center justify-center font-bold text-xs">
                    {user?.name ? (
                      user.name.charAt(0).toUpperCase()
                    ) : (
                      <User className="w-4 h-4" />
                    )}
                  </div>
                  <span className="hidden lg:inline font-medium text-xs text-white max-w-[110px] truncate">
                    {user?.name}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-sky-200" />
                </button>

                {dropdownOpen && (
                  <div className="absolute right-0 top-12 w-56 bg-white rounded-xl shadow-xl border border-gray-200 py-2 text-gray-700 text-sm z-50">
                    <div className="px-4 py-2 border-b border-gray-100">
                      <p className="font-semibold text-gray-900 truncate">
                        {user?.name}
                      </p>
                      {user?.uhid && (
                        <p className="text-[11px] font-mono text-[#0A6680] font-semibold mt-0.5">
                          UHID: {user.uhid}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        navigate("/my-profile");
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-soft-tint hover:text-primary transition-colors"
                    >
                      My Profile &amp; UHID
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        navigate("/my-appointments");
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-soft-tint hover:text-primary transition-colors"
                    >
                      My Appointments &amp; Queue
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDropdownOpen(false);
                        navigate("/book-appointment");
                      }}
                      className="w-full text-left px-4 py-2 hover:bg-soft-tint hover:text-primary transition-colors"
                    >
                      Book OPD / Telemedicine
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
              <div className="hidden md:flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate("/login")}
                  className="border border-white/40 hover:bg-white/10 text-white px-4 py-2 rounded-full text-xs font-semibold transition-colors"
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/book-appointment")}
                  className="bg-[#0A6680] hover:bg-[#085166] text-white px-4 py-2 rounded-full text-xs font-semibold transition-colors shadow-sm"
                >
                  Book Appointment
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowMenu(true)}
              className="xl:hidden p-2 rounded-lg text-white hover:bg-white/10"
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {showMenu && (
        <div className="fixed inset-0 bg-white z-50 xl:hidden flex flex-col p-6 text-gray-800">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-2">
              <img
                src={assetUrl("/images/mediqueue-icon.png")}
                alt={brandConfig.appName}
                className="w-9 h-9 object-contain"
              />
              <div>
                <span className="block text-lg font-bold text-[#0B3B8C]">
                  {brandConfig.appName}
                </span>
                <span className="block text-[10px] uppercase tracking-wider text-gray-500">
                  {brandConfig.subtitle}
                </span>
              </div>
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

          <form onSubmit={(e) => { handleSearchSubmit(e); setShowMenu(false); }} className="flex gap-2 mb-5">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search doctors or departments..."
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
            />
            <button
              type="submit"
              className="px-4 rounded-lg bg-[#0A6680] text-white text-sm font-medium"
            >
              Go
            </button>
          </form>

          <nav className="flex flex-col gap-3 text-base font-medium">
            <NavLink to="/" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              Home
            </NavLink>
            <NavLink to="/doctors" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              Doctors &amp; Departments
            </NavLink>
            <NavLink to="/book-appointment" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100 text-[#0A6680] font-semibold">
              Book Appointment
            </NavLink>
            <NavLink to="/about" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              About
            </NavLink>
            <NavLink to="/contact" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
              Contact
            </NavLink>
            {isAuthenticated ? (
              <>
                <NavLink to="/my-appointments" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100 text-primary">
                  My Appointments &amp; Queue
                </NavLink>
                <NavLink to="/my-profile" onClick={() => setShowMenu(false)} className="py-2 border-b border-gray-100">
                  My Profile {user?.uhid ? `(${user.uhid})` : ""}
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
              <div className="mt-4 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    navigate("/login");
                  }}
                  className="border border-[#0B3B8C] text-[#0B3B8C] py-3 rounded-full font-semibold"
                >
                  Login (All Roles)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowMenu(false);
                    navigate("/login?mode=signup");
                  }}
                  className="bg-[#0A6680] text-white py-3 rounded-full font-semibold"
                >
                  Register Patient
                </button>
              </div>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
