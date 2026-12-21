import { Mail, Phone, MapPin, Clock } from "lucide-react";
import brandConfig from "../config/brandConfig";

export default function Contact() {
  return (
    <div className="py-8 space-y-10">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">
          CONTACT <span className="text-primary">US</span>
        </h1>
        <p className="text-sm text-gray-500 mt-2">
          Reach our clinic support desk for scheduling or technical assistance.
        </p>
      </div>

      <div className="max-w-3xl mx-auto grid sm:grid-cols-2 gap-6">
        <div className="border border-gray-200 rounded-2xl p-6 space-y-4 bg-white shadow-sm">
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gray-900">Our Clinic Hub</p>
              <p className="text-sm text-gray-600 mt-1">
                {brandConfig.contact.addressLine1}
                <br />
                {brandConfig.contact.addressLine2}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Clock className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gray-900">Support Hours</p>
              <p className="text-sm text-gray-600 mt-1">
                {brandConfig.contact.hours}
              </p>
            </div>
          </div>
        </div>

        <div className="border border-[#C8DCEB] rounded-2xl p-6 space-y-4 bg-soft-tint/40">
          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gray-900">Helpline</p>
              <p className="text-sm text-gray-700 mt-1">
                {brandConfig.contact.phone}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-gray-900">Email Support</p>
              <p className="text-sm text-gray-700 mt-1">
                {brandConfig.contact.email}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
