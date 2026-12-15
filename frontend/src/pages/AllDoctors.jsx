import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Filter } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import DoctorCard from "../components/DoctorCard";
import brandConfig from "../config/brandConfig";

export default function AllDoctors() {
  const { speciality } = useParams();
  const decodedSpeciality = speciality ? decodeURIComponent(speciality) : "";
  const { doctors, loadingDoctors, fetchDoctors } = useAuth();
  const [showFilter, setShowFilter] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const filteredDoctors = decodedSpeciality
    ? doctors.filter((doc) => doc.speciality === decodedSpeciality)
    : doctors;

  const handleSelectSpeciality = (spec) => {
    if (decodedSpeciality === spec) {
      navigate("/doctors");
    } else {
      navigate(`/doctors/${encodeURIComponent(spec)}`);
    }
  };

  return (
    <div className="py-4">
      <p className="text-gray-600 text-sm">
        Browse through our specialists by medical department.
      </p>

      <div className="flex flex-col sm:flex-row items-start gap-6 mt-5">
        {/* Mobile filter toggle */}
        <button
          type="button"
          onClick={() => setShowFilter((prev) => !prev)}
          className={`sm:hidden inline-flex items-center gap-2 py-2 px-4 border rounded-lg text-sm font-medium ${
            showFilter ? "bg-primary text-white border-primary" : "bg-white text-gray-700 border-gray-300"
          }`}
        >
          <Filter className="w-4 h-4" />
          Filters
        </button>

        {/* Left Speciality Filter Sidebar */}
        <aside
          className={`${
            showFilter ? "flex" : "hidden sm:flex"
          } flex-col gap-2.5 text-sm text-gray-600 w-full sm:w-56 shrink-0`}
        >
          <button
            type="button"
            onClick={() => navigate("/doctors")}
            className={`text-left pl-4 py-2.5 pr-4 border rounded-lg transition-colors ${
              !decodedSpeciality
                ? "bg-soft-tint text-primary font-medium border-[#C9D8FF]"
                : "border-gray-200 hover:bg-gray-50"
            }`}
          >
            All Specialities
          </button>

          {brandConfig.specialities.map((spec) => (
            <button
              key={spec}
              type="button"
              onClick={() => handleSelectSpeciality(spec)}
              className={`text-left pl-4 py-2.5 pr-4 border rounded-lg transition-colors ${
                decodedSpeciality === spec
                  ? "bg-soft-tint text-primary font-medium border-[#C9D8FF]"
                  : "border-gray-200 hover:bg-gray-50"
              }`}
            >
              {spec}
            </button>
          ))}
        </aside>

        {/* Doctor Grid */}
        <div className="flex-1 w-full">
          {loadingDoctors ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-64 rounded-xl bg-soft-tint/50 animate-pulse border border-[#C9D8FF]"
                />
              ))}
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="p-10 text-center border border-dashed border-gray-300 rounded-xl text-gray-500">
              No doctors found for "{decodedSpeciality}".
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 gap-y-6">
              {filteredDoctors.map((doc) => (
                <DoctorCard key={doc._id} doctor={doc} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
