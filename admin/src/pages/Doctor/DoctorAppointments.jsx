import { useEffect, useState, useCallback } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

export default function DoctorAppointments() {
  const { currencySymbol } = useStaffAuth();
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAppointments = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/doctor/appointments");
      setAppointments(res.data?.data?.appointments || []);
    } catch (err) {
      console.error("Failed to load doctor appointments:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments]);

  const handleComplete = async (id) => {
    try {
      await axiosClient.patch(`/api/doctor/appointments/${id}/complete`);
      await loadAppointments();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to complete appointment");
    }
  };

  const handleCancel = async (id) => {
    try {
      await axiosClient.patch(`/api/appointments/${id}/cancel`);
      await loadAppointments();
    } catch (err) {
      alert(err.response?.data?.message || "Failed to cancel appointment");
    }
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-gray-900">All Appointments</h1>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-600">
            <tr>
              <th className="py-3.5 px-4">#</th>
              <th className="py-3.5 px-4">Patient</th>
              <th className="py-3.5 px-4">Payment</th>
              <th className="py-3.5 px-4">Token #</th>
              <th className="py-3.5 px-4">Date &amp; Time</th>
              <th className="py-3.5 px-4">Fees</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-gray-500">
                  Loading appointments...
                </td>
              </tr>
            ) : appointments.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-gray-500">
                  No appointments found.
                </td>
              </tr>
            ) : (
              appointments.map((appt, idx) => (
                <tr key={appt._id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-500">{idx + 1}</td>
                  <td className="py-3 px-4 font-medium text-gray-900">
                    {appt.patientId?.name || appt.walkInName || "Walk-In Patient"}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                        appt.paymentStatus === "PAID"
                          ? "bg-emerald-50 text-emerald-700"
                          : appt.paymentStatus === "REFUNDED"
                          ? "bg-purple-50 text-purple-700"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {appt.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-primary">
                    #{appt.tokenNumber}
                  </td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {appt.slotDate}, {appt.slotTime}
                  </td>
                  <td className="py-3 px-4 font-medium">
                    {currencySymbol}
                    {appt.amount}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-medium ${
                        appt.queueStatus === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700"
                          : appt.queueStatus === "CANCELLED"
                          ? "bg-red-50 text-red-600"
                          : appt.queueStatus === "IN_PROGRESS"
                          ? "bg-soft-tint text-primary"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {appt.queueStatus.replace("_", " ")}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    {["WAITING", "IN_PROGRESS"].includes(appt.queueStatus) ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleComplete(appt._id)}
                          title="Complete"
                          className="text-emerald-600 hover:text-emerald-800"
                        >
                          <CheckCircle2 className="w-5 h-5" />
                        </button>
                        {appt.queueStatus === "WAITING" && (
                          <button
                            type="button"
                            onClick={() => handleCancel(appt._id)}
                            title="Cancel"
                            className="text-red-500 hover:text-red-700"
                          >
                            <XCircle className="w-5 h-5" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">—</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
