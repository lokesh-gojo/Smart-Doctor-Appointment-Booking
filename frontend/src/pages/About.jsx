import brandConfig from "../config/brandConfig";

export default function About() {
  return (
    <div className="py-8 space-y-12">
      <div className="text-center">
        <h1 className="text-2xl sm:text-3xl font-semibold text-gray-900">
          ABOUT <span className="text-primary">{brandConfig.appName.toUpperCase()}</span>
        </h1>
        <p className="text-sm text-gray-500 mt-2 max-w-xl mx-auto">
          Modern outpatient scheduling engineered to remove clinic waiting-room uncertainty.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-8 items-center">
        <div className="bg-soft-tint border border-[#C8DCEB] rounded-2xl p-8 space-y-4">
          <h2 className="text-xl font-semibold text-gray-900">
            Why We Built {brandConfig.appName}
          </h2>
          <p className="text-sm text-gray-600 leading-relaxed">
            Patients frequently arrive on time only to wait hours without knowing how many consultations remain ahead of them. {brandConfig.appName} connects doctors, clinic coordinators, and patients to one synchronized queue engine.
          </p>
          <p className="text-sm text-gray-600 leading-relaxed">
            Every booking issues an atomic token number, supports instant cancellation with automatic slot release, and calculates live estimated wait times factoring in real-time doctor delays and no-shows.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4">
          <div className="border border-gray-200 rounded-xl p-6 hover:border-primary transition-colors">
            <h3 className="font-semibold text-gray-900">Real-Time Token Tracking</h3>
            <p className="text-sm text-gray-600 mt-1">
              Instant SSE streaming, Neon Realtime push notifications, and a 10-second polling fallback show active tokens, patients ahead, and exact wait estimates.
            </p>
          </div>
          <div className="border border-gray-200 rounded-xl p-6 hover:border-primary transition-colors">
            <h3 className="font-semibold text-gray-900">Conflict-Free Slot Locking</h3>
            <p className="text-sm text-gray-600 mt-1">
              Database-level partial unique indexes guarantee zero double bookings while instantly freeing cancelled slots.
            </p>
          </div>
          <div className="border border-gray-200 rounded-xl p-6 hover:border-primary transition-colors">
            <h3 className="font-semibold text-gray-900">Verified Digital Payments</h3>
            <p className="text-sm text-gray-600 mt-1">
              Integrated Razorpay Test Mode checkout with server-side HMAC-SHA256 verification and automatic refund flags on cancellation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
