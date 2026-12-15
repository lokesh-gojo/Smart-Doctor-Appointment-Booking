import { Link } from "react-router-dom";
import { Stethoscope } from "lucide-react";
import brandConfig from "../config/brandConfig";

export default function Footer() {
  return (
    <footer className="mt-20 pt-10 border-t border-gray-200 text-sm text-gray-600">
      <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr_1fr] gap-10 pb-10">
        <div>
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-white">
              <Stethoscope className="w-4 h-4" />
            </div>
            <span className="text-lg font-bold text-gray-900">
              {brandConfig.appName}
            </span>
          </div>
          <p className="max-w-md leading-relaxed text-gray-500">
            {brandConfig.tagline}. Eliminating waiting-room congestion with transparent slot scheduling, digital payments, and live token wait-time updates.
          </p>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">
            Company
          </p>
          <ul className="flex flex-col gap-2.5">
            <li>
              <Link to="/" className="hover:text-primary transition-colors">
                Home
              </Link>
            </li>
            <li>
              <Link to="/doctors" className="hover:text-primary transition-colors">
                All Doctors
              </Link>
            </li>
            <li>
              <Link to="/about" className="hover:text-primary transition-colors">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-primary transition-colors">
                Contact
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <p className="text-sm font-semibold text-gray-900 mb-4 uppercase tracking-wider">
            Get in Touch
          </p>
          <ul className="flex flex-col gap-2.5">
            <li>{brandConfig.contact.phone}</li>
            <li>{brandConfig.contact.email}</li>
            <li className="text-xs text-gray-500">{brandConfig.contact.hours}</li>
          </ul>
        </div>
      </div>

      <div className="py-5 border-t border-gray-200 text-center text-xs text-gray-500">
        Copyright {new Date().getFullYear()} &copy; {brandConfig.appName}. All rights reserved.
      </div>
    </footer>
  );
}
