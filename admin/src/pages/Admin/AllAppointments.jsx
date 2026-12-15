import { useEffect, useState, useCallback } from "react";
import { XCircle } from "lucide-react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

function calculateAge(dob) {
  if (!dob) return "—";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "—";
  const diff = Date.now() - birth.getTime();
  return Math.max(0, Math.floor(diff / (365.25 * 24 * 60 * 60 * 1000)));
}

export default function AllAppointments() {
  const { currencySymbol } = useStaffAuth();
  const [appointments, setAppointments] = useState([]);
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

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-semibold text-gray-900">All Appointments</h1>

      <div className="bg-white border border-gray-200 rounded-xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 border-b border-gray-200 text-xs uppercase text-gray-600">
            <tr>
              <th className="py-3.5 px-4">#</th>
              <th className="py-3.5 px-4">Patient</th>
              <th className="py-3.5 px-4">Age</th>
              <th className="py-3.5 px-4">Date &amp; Time</th>
              <th className="py-3.5 px-4">Token #</th>
              <th className="py-3.5 px-4">Doctor</th>
              <th className="py-3.5 px-4">Fees</th>
              <th className="py-3.5 px-4">Payment</th>
              <th className="py-3.5 px-4">Status / Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 text-gray-700">
            {loading ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-gray-500">
                  Loading appointments...
                </td>
              </tr>
            ) : appointments.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 text-center text-gray-500">
                  No appointments found.
                </td>
              </tr>
            ) : (
              appointments.map((appt, index) => (
                <tr key={appt._id} className="hover:bg-gray-50">
                  <td className="py-3 px-4 text-gray-500">{index + 1}</td>
                  <td className="py-3 px-4 font-medium text-gray-900">
                    {appt.patientId?.name || appt.walkInName || "Walk-In Patient"}
                  </td>
                  <td className="py-3 px-4">{calculateAge(appt.patientId?.dob)}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
                    {appt.slotDate}, {appt.slotTime}
                  </td>
                  <td className="py-3 px-4 font-semibold text-primary">
                    #{appt.tokenNumber}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
                      <img
                        src={appt.doctorId?.image}
                        alt={appt.doctorId?.name}
                        className="w-7 h-7 rounded-full bg-soft-tint object-cover"
                      />
                      <span>{appt.doctorId?.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-medium">
                    {currencySymbol}
                    {appt.amount}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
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
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2">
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
                      {appt.queueStatus === "WAITING" && (
                        <button
                          type="button"
                          disabled={busyId === appt._id}
                          onClick={() => handleCancel(appt._id)}
                          className="text-red-500 hover:text-red-700 disabled:opacity-50"
                          title="Cancel Appointment"
                        >
                          <XCircle className="w-4 h-4" />
                        </button>
                      )}
                    </div>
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
