import { useEffect, useState, useCallback } from "react";
import { IndianRupee, CalendarDays, Users, Clock, CheckCircle2 } from "lucide-react";
import { Link } from "react-router-dom";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

export default function DoctorDashboard() {
  const { currencySymbol } = useStaffAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/doctor/dashboard");
      setData(res.data?.data || null);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) return <div className="p-6 text-gray-500">Loading dashboard...</div>;
  if (error) return <div className="p-6 text-red-600">{error}</div>;
  if (!data) return null;

  const cards = [
    {
      label: "Total Earnings",
      value: `${currencySymbol}${data.earnings}`,
      icon: IndianRupee,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Appointments",
      value: data.totalAppointments,
      icon: CalendarDays,
      tint: "bg-soft-tint text-primary",
    },
    {
      label: "Unique Patients",
      value: data.uniquePatients,
      icon: Users,
      tint: "bg-purple-50 text-purple-600",
    },
    {
      label: "Today's Waiting Count",
      value: data.todaySummary?.waitingCount || 0,
      icon: Clock,
      tint: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, tint }) => (
          <div
            key={label}
            className="flex items-center gap-4 bg-white p-5 rounded-xl border border-gray-200 shadow-sm"
          >
            <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${tint}`}>
              <Icon className="w-6 h-6" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Queue Banner */}
      <div className="bg-primary text-white rounded-2xl p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-white/80">
            Today&apos;s Live Queue ({data.todaySummary?.slotDate})
          </p>
          <h2 className="text-xl font-semibold mt-1">
            Now Serving:{" "}
            {data.todaySummary?.currentToken > 0
              ? `Token #${data.todaySummary.currentToken}`
              : "Not Started"}
          </h2>
          <p className="text-xs text-white/80 mt-1">
            Waiting: {data.todaySummary?.waitingCount || 0} &bull; Delay:{" "}
            {data.todaySummary?.delayMinutes || 0} mins &bull; Completion Rate:{" "}
            {data.completionRate ?? 100}%
          </p>
        </div>
        <Link
          to="/doctor/live-queue"
          className="bg-white text-primary px-6 py-2.5 rounded-full text-sm font-medium hover:bg-soft-tint transition-colors"
        >
          Open Live Queue Control
        </Link>
      </div>

      {/* Latest Bookings */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-gray-900">Latest Appointments</h3>
          </div>
          <span className="text-xs text-gray-500 inline-flex items-center gap-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            {data.completedCount} Completed
          </span>
        </div>

        <div className="divide-y divide-gray-100">
          {data.latestAppointments.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">No appointments yet.</p>
          ) : (
            data.latestAppointments.map((appt) => (
              <div
                key={appt._id}
                className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50 gap-4"
              >
                <div>
                  <p className="font-medium text-sm text-gray-900">
                    {appt.patientId?.name || appt.walkInName || "Walk-In Patient"}{" "}
                    <span className="text-xs text-primary font-semibold">
                      (Token #{appt.tokenNumber})
                    </span>
                  </p>
                  <p className="text-xs text-gray-500">
                    {appt.slotDate} at {appt.slotTime}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 font-medium">
                    {appt.paymentStatus}
                  </span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-soft-tint text-primary font-medium">
                    {appt.queueStatus.replace("_", " ")}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
