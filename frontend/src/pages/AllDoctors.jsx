import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Filter, Search, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import DoctorCard from "../components/DoctorCard";
import brandConfig from "../config/brandConfig";

const SYMPTOM_SPECIALITY_MAP = {
  fever: "General Physician",
  cold: "General Physician",
  cough: "General Physician",
  flu: "General Physician",
  diabetes: "General Physician",
  checkup: "General Physician",
  pregnancy: "Gynecologist",
  pcos: "Gynecologist",
  maternity: "Gynecologist",
  periods: "Gynecologist",
  skin: "Dermatologist",
  acne: "Dermatologist",
  rash: "Dermatologist",
  hair: "Dermatologist",
  eczema: "Dermatologist",
  child: "Pediatrician",
  baby: "Pediatrician",
  kid: "Pediatrician",
  vaccine: "Pediatrician",
  migraine: "Neurologist",
  headache: "Neurologist",
  nerve: "Neurologist",
  stroke: "Neurologist",
  stomach: "Gastroenterologist",
  acidity: "Gastroenterologist",
  digestion: "Gastroenterologist",
  liver: "Gastroenterologist",
};

export default function AllDoctors() {
  const { speciality } = useParams();
  const decodedSpeciality = speciality ? decodeURIComponent(speciality) : "";
  const { doctors, loadingDoctors, fetchDoctors } = useAuth();
  const [searchParams] = useSearchParams();
  const [showFilter, setShowFilter] = useState(false);
  const [searchQuery, setSearchQuery] = useState(() => searchParams.get("q") || "");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [sortBy, setSortBy] = useState("default");
  const navigate = useNavigate();

  useEffect(() => {
    const q = searchParams.get("q");
    if (q !== null) setSearchQuery(q);
  }, [searchParams]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  const matchedSymptomSpeciality = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return "";
    for (const [keyword, spec] of Object.entries(SYMPTOM_SPECIALITY_MAP)) {
      if (q.includes(keyword)) return spec;
    }
    return "";
  }, [searchQuery]);

  const filteredDoctors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    let list = doctors.filter((doc) => {
      if (decodedSpeciality && doc.speciality !== decodedSpeciality) {
        return false;
      }
      if (availableOnly && !doc.available) {
        return false;
      }
      if (q) {
        const haystack = [
          doc.name,
          doc.speciality,
          doc.degree,
          doc.address?.line1,
          doc.address?.line2,
          doc.about,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();

        const matchesText = haystack.includes(q);
        const matchesSymptom =
          matchedSymptomSpeciality && doc.speciality === matchedSymptomSpeciality;
        if (!matchesText && !matchesSymptom) {
          return false;
        }
      }
      return true;
    });

    if (sortBy === "fee-asc") {
      list = [...list].sort((a, b) => a.fees - b.fees);
    } else if (sortBy === "rating-desc") {
      list = [...list].sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
    }

    return list;
  }, [doctors, decodedSpeciality, availableOnly, searchQuery, matchedSymptomSpeciality, sortBy]);

  const handleSelectSpeciality = (spec) => {
    if (decodedSpeciality === spec) {
      navigate("/doctors");
    } else {
      navigate(`/doctors/${encodeURIComponent(spec)}`);
    }
  };

  return (
    <div className="py-4 space-y-5">
      {/* Search & Sort Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#F8F9FD] p-4 rounded-2xl border border-gray-200">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search doctor, city, or symptom (e.g. fever, skin, migraine)..."
            className="w-full pl-10 pr-9 py-2.5 text-sm bg-white border border-gray-300 rounded-xl focus:outline-none focus:border-primary"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-gray-300 rounded-xl cursor-pointer text-gray-700">
            <input
              type="checkbox"
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
              className="accent-primary w-4 h-4"
            />
            <span>Available only</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-white border border-gray-300 rounded-xl text-gray-700 focus:outline-none focus:border-primary"
          >
            <option value="default">Sort: Recommended</option>
            <option value="fee-asc">Sort: Fee (Low to High)</option>
            <option value="rating-desc">Sort: Highest Rated</option>
          </select>
        </div>
      </div>

      {matchedSymptomSpeciality && (
        <p className="text-xs text-primary font-medium">
          Showing specialists matched for your symptom query: {matchedSymptomSpeciality}
        </p>
      )}

      <div className="flex flex-col sm:flex-row items-start gap-6">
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
                ? "bg-soft-tint text-primary font-medium border-[#C8DCEB]"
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
                  ? "bg-soft-tint text-primary font-medium border-[#C8DCEB]"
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
                  className="h-64 rounded-xl bg-soft-tint/50 animate-pulse border border-[#C8DCEB]"
                />
              ))}
            </div>
          ) : filteredDoctors.length === 0 ? (
            <div className="p-10 text-center border border-dashed border-gray-300 rounded-xl text-gray-500">
              No doctors matched your current filters.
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
