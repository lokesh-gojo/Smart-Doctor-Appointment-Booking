import { useEffect, useState, useCallback } from "react";
import { XCircle, CheckCircle2 } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

function calculateAge(dob) {
  if (!dob) return "—";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "—";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDiff = today.getMonth() - birth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return Math.max(0, age);
}

function AvatarThumb({ src, name }) {
  if (src) {
    return (
      <img
        src={src}
        alt={name}
        className="w-8 h-8 rounded-full bg-soft-tint object-cover shrink-0"
      />
    );
  }
  const initial = (name || "P").trim().charAt(0).toUpperCase();
  return (
    <div className="w-8 h-8 rounded-full bg-[#EEF4F9] text-[#0B3B8C] flex items-center justify-center text-xs font-bold shrink-0">
      {initial}
    </div>
  );
}

export default function AllAppointments() {
  const { currencySymbol } = useStaffAuth();
  const [appointments, setAppointments] = useState([]);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");

  const loadAppointments = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/admin/appointments");
      setAppointments(res.data?.data?.appointments || []);
    } catch (err) {
      console.error("Failed to fetch appointments:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleCancel = async (id) => {
    setBusyId(id);
    try {
      await axiosClient.patch(`/api/appointments/${id}/cancel`);
      await loadAppointments();
    } catch (err) {
      alert(err.response?.data?.message || "Could not cancel appointment");
    } finally {
      setBusyId("");
    }
  };

  const handleMarkPaid = async (id) => {
    setBusyId(id);
    try {
      await axiosClient.patch(`/api/admin/appointments/${id}/verify-payment`, {
        paymentStatus: "PAID",
      });
      await loadAppointments();
    } catch (err) {
      alert(err.response?.data?.message || "Could not mark appointment as paid");
    } finally {
      setBusyId("");
    }
  };

  const filteredAppointments = appointments.filter((appt) => {
    if (statusFilter !== "ALL" && appt.queueStatus !== statusFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const pat = (appt.patientId?.name || appt.walkInName || "").toLowerCase();
      const doc = (appt.doctorId?.name || "").toLowerCase();
      const tok = `#${appt.tokenNumber}`;
      return pat.includes(q) || doc.includes(q) || tok.includes(q);
    }
    return true;
  });

  return (
    <div className="w-full max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-medium text-gray-800">All Appointments</h1>

        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search patient, doctor, or #token..."
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-primary"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-primary"
          >
            <option value="ALL">All Statuses</option>
            <option value="WAITING">Waiting</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="NO_SHOW">No-Show</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl text-sm max-h-[80vh] overflow-auto shadow-xs">
        <table className="w-full text-left border-collapse">
          <thead className="border-b border-gray-200 text-gray-700 font-medium bg-white sticky top-0">
            <tr>
              <th className="py-3.5 px-5">#</th>
              <th className="py-3.5 px-4">Patient</th>
              <th className="py-3.5 px-4">Age</th>
              <th className="py-3.5 px-4">Date &amp; Time</th>
              <th className="py-3.5 px-4">Token #</th>
              <th className="py-3.5 px-4">Doctor</th>
              <th className="py-3.5 px-4">Fees</th>
              <th className="py-3.5 px-5">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 text-gray-600">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  Loading appointments...
                </td>
              </tr>
            ) : filteredAppointments.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  No appointments match your filter.
                </td>
              </tr>
            ) : (
              filteredAppointments.map((appt, index) => {
                const patientName =
                  appt.patientId?.name || appt.walkInName || "Walk-In Patient";
                return (
                  <tr key={appt._id} className="hover:bg-gray-50 transition-colors">
                    <td className="py-3.5 px-5 text-gray-500">{index + 1}</td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <AvatarThumb
                          src={appt.patientId?.image}
                          name={patientName}
                        />
                        <span className="text-gray-800 font-medium">
                          {patientName}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {calculateAge(appt.patientId?.dob)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {appt.slotDate}, {appt.slotTime}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-[#0B3B8C]">
                      #{appt.tokenNumber}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2.5">
                        <AvatarThumb
                          src={appt.doctorId?.image}
                          name={appt.doctorId?.name}
                        />
                        <span className="text-gray-800">
                          {appt.doctorId?.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div>
                        <span className="font-medium text-gray-800">
                          {currencySymbol}
                          {appt.amount}
                        </span>
                        <span
                          className={`ml-2 text-[11px] px-2 py-0.5 rounded-full ${
                            appt.paymentStatus === "PAID"
                              ? "bg-emerald-50 text-emerald-700"
                              : appt.paymentStatus === "REFUNDED"
                              ? "bg-purple-50 text-purple-700"
                              : appt.razorpayPaymentId
                              ? "bg-amber-50 text-amber-700"
                              : "bg-gray-100 text-gray-500"
                          }`}
                        >
                          {appt.paymentStatus === "PENDING" &&
                          appt.razorpayPaymentId
                            ? "VERIFY"
                            : appt.paymentStatus}
                        </span>
                      </div>
                      {appt.razorpayPaymentId && (
                        <p
                          className="text-[10px] font-mono text-gray-500 mt-0.5 max-w-[140px] truncate"
                          title={appt.razorpayPaymentId}
                        >
                          {appt.razorpayPaymentId}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 px-5">
                      {appt.queueStatus === "CANCELLED" ? (
                        <span className="text-red-400 text-xs font-medium">
                          Cancelled
                        </span>
                      ) : appt.queueStatus === "COMPLETED" ? (
                        <span className="text-emerald-500 text-xs font-medium">
                          Completed
                        </span>
                      ) : appt.queueStatus === "NO_SHOW" ? (
                        <span className="text-gray-400 text-xs font-medium">
                          No-Show
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          {appt.paymentStatus === "PENDING" && (
                            <button
                              type="button"
                              disabled={busyId === appt._id}
                              onClick={() => handleMarkPaid(appt._id)}
                              className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 hover:bg-emerald-100 flex items-center justify-center transition-colors disabled:opacity-50"
                              title="Verify & Mark Paid"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === appt._id}
                            onClick={() => handleCancel(appt._id)}
                            className="w-8 h-8 rounded-full bg-red-50 text-red-400 hover:bg-red-100 hover:text-red-600 flex items-center justify-center transition-colors disabled:opacity-50"
                            title="Cancel Appointment"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                          {appt.queueStatus === "IN_PROGRESS" && (
                            <span className="text-[11px] text-[#0B3B8C] font-medium">
                              In Progress
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
