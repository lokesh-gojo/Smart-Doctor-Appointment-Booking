import { useEffect, useState, useCallback } from "react";
import { Stethoscope, CalendarDays, Users, Clock, XCircle, IndianRupee, CheckCircle2, UserX } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

export default function AdminDashboard() {
  const { currencySymbol } = useStaffAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/admin/dashboard");
      setStats(res.data?.data || null);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Failed to load admin dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const handleCancel = async (id) => {
    try {
      await axiosClient.patch(`/api/appointments/${id}/cancel`);
      await fetchDashboard();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to cancel appointment");
    }
  };

  if (loading) {
    return <div className="p-6 text-gray-500">Loading dashboard...</div>;
  }

  if (error) {
    return <div className="p-6 text-red-600">{error}</div>;
  }

  if (!stats) return null;

  const cards = [
    {
      label: "Doctors",
      value: stats.doctorsCount,
      icon: Stethoscope,
      tint: "bg-soft-tint text-primary",
    },
    {
      label: "Appointments",
      value: stats.appointmentsCount,
      icon: CalendarDays,
      tint: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Patients",
      value: stats.patientsCount,
      icon: Users,
      tint: "bg-purple-50 text-purple-600",
    },
    {
      label: "Active Waiting Queue",
      value: stats.activeWaitingCount,
      icon: Clock,
      tint: "bg-amber-50 text-amber-600",
    },
  ];

  return (
    <div className="space-y-6">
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

      {/* Operational Analytics Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500">Paid Revenue</p>
            <p className="text-xl font-bold text-gray-900 mt-0.5">
              {currencySymbol}
              {stats.totalRevenue || 0}
            </p>
          </div>
          <IndianRupee className="w-6 h-6 text-emerald-500" />
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500">Completion Rate</p>
            <p className="text-xl font-bold text-gray-900 mt-0.5">
              {stats.completionRate || 0}%{" "}
              <span className="text-xs font-normal text-gray-500">
                ({stats.completedCount || 0} completed)
              </span>
            </p>
          </div>
          <CheckCircle2 className="w-6 h-6 text-primary" />
        </div>

        <div className="bg-white p-4 rounded-xl border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-500">No-Show Rate</p>
            <p className="text-xl font-bold text-gray-900 mt-0.5">
              {stats.noShowRate || 0}%{" "}
              <span className="text-xs font-normal text-gray-500">
                ({stats.noShowCount || 0} missed)
              </span>
            </p>
          </div>
          <UserX className="w-6 h-6 text-amber-500" />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="flex items-center gap-2.5 px-6 py-4 border-b border-gray-200">
          <CalendarDays className="w-5 h-5 text-primary" />
          <h2 className="font-semibold text-gray-900">Latest Bookings</h2>
        </div>

        <div className="divide-y divide-gray-100">
          {stats.latestAppointments.length === 0 ? (
            <p className="p-6 text-sm text-gray-500">No bookings found.</p>
          ) : (
            stats.latestAppointments.map((appt) => (
              <div
                key={appt._id}
                className="flex items-center justify-between px-6 py-3.5 hover:bg-gray-50 transition-colors gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={appt.doctorId?.image}
                    alt={appt.doctorId?.name}
                    className="w-10 h-10 rounded-full bg-soft-tint object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="font-medium text-gray-900 text-sm truncate">
                      {appt.doctorId?.name}{" "}
                      <span className="text-xs text-primary font-semibold">
                        (Token #{appt.tokenNumber})
                      </span>
                    </p>
                    <p className="text-xs text-gray-500 truncate">
                      Patient: {appt.patientId?.name || appt.walkInName || "Walk-In"} &bull;{" "}
                      {appt.slotDate} at {appt.slotTime}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-gray-100 text-gray-700">
                    {appt.queueStatus.replace("_", " ")}
                  </span>
                  {appt.queueStatus === "WAITING" && (
                    <button
                      type="button"
                      onClick={() => handleCancel(appt._id)}
                      title="Cancel Appointment"
                      className="text-red-500 hover:text-red-700 p-1"
                    >
                      <XCircle className="w-5 h-5" />
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
