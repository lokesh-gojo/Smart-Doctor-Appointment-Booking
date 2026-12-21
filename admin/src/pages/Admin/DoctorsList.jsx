import { useEffect, useState, useCallback } from "react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";
import brandConfig from "../../config/brandConfig";

export default function DoctorsList() {
  const { currencySymbol } = useStaffAuth();
  const [doctors, setDoctors] = useState([]);
  const [specialityFilter, setSpecialityFilter] = useState("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState("");

  const fetchDoctors = useCallback(async () => {
    try {
      const res = await axiosClient.get("/api/admin/doctors");
      setDoctors(res.data?.data?.doctors || []);
    } catch (err) {
      console.error("Failed to load doctors:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const handleToggleAvailability = async (doctor) => {
    setTogglingId(doctor._id);
    try {
      const res = await axiosClient.patch(
        `/api/admin/doctors/${doctor._id}/availability`,
        { available: !doctor.available }
      );
      const updated = res.data?.data?.doctor;
      if (updated) {
        setDoctors((prev) =>
          prev.map((d) => (d._id === updated._id ? updated : d))
        );
      }
    } catch (err) {
      alert(err.response?.data?.message || "Failed to update availability");
    } finally {
      setTogglingId("");
    }
  };

  const filteredDoctors = doctors.filter((doc) => {
    if (specialityFilter !== "ALL" && doc.speciality !== specialityFilter) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.speciality.toLowerCase().includes(q) ||
        doc.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-semibold text-gray-900">
          All Doctors ({filteredDoctors.length})
        </h1>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doctor name or email..."
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-primary"
          />
          <select
            value={specialityFilter}
            onChange={(e) => setSpecialityFilter(e.target.value)}
            className="border border-gray-300 rounded-lg px-3 py-1.5 text-xs bg-white focus:outline-none focus:border-primary"
          >
            <option value="ALL">All Specialities</option>
            {brandConfig.specialities.map((spec) => (
              <option key={spec} value={spec}>
                {spec}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="text-gray-500 py-8">Loading doctors...</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
          {filteredDoctors.map((doc) => (
            <div
              key={doc._id}
              className="border border-[#C8DCEB] rounded-xl overflow-hidden bg-white shadow-sm flex flex-col"
            >
              <div className="bg-soft-tint aspect-[4/3] overflow-hidden">
                <img
                  src={doc.image}
                  alt={doc.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="font-semibold text-gray-900 truncate">
                    {doc.name}
                  </p>
                  <p className="text-xs text-gray-600">{doc.speciality}</p>
                  <p className="text-xs text-gray-500 mt-1">
                    {currencySymbol}
                    {doc.fees} &bull; {doc.avgConsultMins}m/visit
                  </p>
                </div>

                <label className="flex items-center gap-2 text-sm cursor-pointer pt-2 border-t border-gray-100">
                  <input
                    type="checkbox"
                    checked={doc.available}
                    disabled={togglingId === doc._id}
                    onChange={() => handleToggleAvailability(doc)}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                  <span
                    className={
                      doc.available
                        ? "text-emerald-600 font-medium"
                        : "text-red-500 font-medium"
                    }
                  >
                    {doc.available ? "Available" : "Unavailable"}
                  </span>
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
