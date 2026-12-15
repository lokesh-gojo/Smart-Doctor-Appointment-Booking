import { useEffect, useMemo, useState, useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  BadgeCheck,
  Clock,
  Info,
  MapPin,
  Calendar,
  Star,
  Tv,
  Sun,
  Sunset,
  Moon,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import DoctorCard from "../components/DoctorCard";

const DAYS_OF_WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const SESSION_GROUPS = [
  {
    key: "Morning",
    icon: Sun,
    slots: ["10:00 am", "10:30 am", "11:00 am", "11:30 am"],
  },
  {
    key: "Afternoon",
    icon: Sunset,
    slots: ["12:00 pm", "12:30 pm", "02:00 pm", "02:30 pm", "03:00 pm", "03:30 pm"],
  },
  {
    key: "Evening",
    icon: Moon,
    slots: ["04:00 pm", "04:30 pm", "05:00 pm", "05:30 pm", "06:00 pm"],
  },
];

function formatLocalYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function DoctorBooking() {
  const { doctorId } = useParams();
  const { doctors, isAuthenticated, currencySymbol, fetchDoctors } = useAuth();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [reason, setReason] = useState("");
  const [booking, setBooking] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const days = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(today);
      dt.setDate(today.getDate() + i);
      return {
        dateStr: formatLocalYMD(dt),
        dayName: DAYS_OF_WEEK[dt.getDay()],
        dayNum: dt.getDate(),
      };
    });
  }, []);

  const loadDoctor = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosClient.get(`/api/doctors/${doctorId}`);
      setDoctor(res.data?.data?.doctor || null);
    } catch (err) {
      console.error("Failed to fetch doctor:", err);
      setDoctor(null);
    } finally {
      setLoading(false);
    }
  }, [doctorId]);

  useEffect(() => {
    setSelectedSlot("");
    setReason("");
    setFeedback({ type: "", text: "" });
    loadDoctor();
  }, [loadDoctor]);

  const activeDateStr = days[selectedDayIdx]?.dateStr;
  const bookedForDay = doctor?.slotsBooked?.[activeDateStr] || [];

  const relatedDoctors = useMemo(() => {
    if (!doctor) return [];
    return doctors
      .filter((d) => d.speciality === doctor.speciality && d._id !== doctor._id)
      .slice(0, 5);
  }, [doctors, doctor]);

  const handleBook = async () => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: `/appointment/${doctorId}` } });
      return;
    }
    if (!selectedSlot) {
      setFeedback({ type: "error", text: "Please select an available time slot." });
      return;
    }

    setBooking(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/appointments/book", {
        doctorId: doctor._id,
        slotDate: activeDateStr,
        slotTime: selectedSlot,
        reason: reason.trim(),
      });

      const tokenNum = res.data?.data?.tokenNumber;
      await Promise.all([loadDoctor(), fetchDoctors()]);
      setSelectedSlot("");
      setReason("");
      setFeedback({
        type: "success",
        text: `Appointment confirmed! Your Token Number is #${tokenNum}. Redirecting...`,
      });

      setTimeout(() => {
        navigate("/my-appointments");
      }, 900);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not complete booking",
      });
      await loadDoctor();
    } finally {
      setBooking(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-gray-500">
        Loading doctor profile...
      </div>
    );
  }

  if (!doctor) {
    return (
      <div className="py-16 text-center text-gray-500">
        Doctor profile not found.
      </div>
    );
  }

  return (
    <div className="py-4">
      {/* Top Doctor Profile Section */}
      <div className="flex flex-col sm:flex-row gap-6">
        <div className="w-full sm:w-72 shrink-0 bg-primary rounded-2xl overflow-hidden flex items-end justify-center shadow-sm">
          <img
            src={doctor.image}
            alt={doctor.name}
            className="w-full aspect-square object-cover"
          />
        </div>

        <div className="flex-1 border border-gray-300 rounded-2xl p-6 sm:p-8 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-semibold text-gray-900">
              {doctor.name}
              <BadgeCheck className="w-6 h-6 text-primary fill-soft-tint" />
            </h1>
            <div className="flex items-center gap-2">
              {doctor.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {doctor.ratingAvg} ({doctor.ratingCount})
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-3 py-1 rounded-full ${
                  doctor.available
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    doctor.available ? "bg-emerald-500" : "bg-red-500"
                  }`}
                />
                {doctor.available ? "Available" : "Unavailable"}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm mt-1.5 text-gray-600">
            <p>
              {doctor.degree} &mdash; {doctor.speciality}
            </p>
            <span className="py-0.5 px-2.5 border border-gray-300 text-xs rounded-full font-medium">
              {doctor.experience}
            </span>
          </div>

          <div className="mt-4">
            <p className="flex items-center gap-1.5 text-sm font-medium text-gray-900">
              About <Info className="w-4 h-4 text-gray-400" />
            </p>
            <p className="text-sm text-gray-600 mt-1 leading-relaxed max-w-2xl">
              {doctor.about}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-5 pt-4 border-t border-gray-100 text-sm">
            <div>
              <p className="text-gray-500 text-xs">Appointment fee</p>
              <p className="text-gray-900 font-semibold text-base">
                {currencySymbol}
                {doctor.fees}
              </p>
            </div>
            <div>
              <p className="text-gray-500 text-xs flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-primary" /> Avg consult time
              </p>
              <p className="text-gray-900 font-semibold text-base">
                {doctor.avgConsultMins} mins / patient
              </p>
            </div>
            <div>
              <p className="text-gray-500 text-xs flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-primary" /> Clinic Location
              </p>
              <p className="text-gray-800 text-xs mt-0.5">
                {doctor.address?.line1}
                {doctor.address?.line2 ? `, ${doctor.address.line2}` : ""}
              </p>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-100">
            <Link
              to={`/queue-display/${doctor._id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <Tv className="w-3.5 h-3.5" />
              View Live Waiting-Room Display for Today
            </Link>
          </div>
        </div>
      </div>

      {/* Booking Slots */}
      <div className="sm:ml-[312px] mt-8 font-medium text-gray-700">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-primary" />
          <h2 className="text-base font-semibold text-gray-900">Booking slots</h2>
        </div>

        {/* 7-day horizontal date pills */}
        <div className="flex gap-3 items-center w-full overflow-x-auto pb-2">
          {days.map((day, index) => (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => {
                setSelectedDayIdx(index);
                setSelectedSlot("");
              }}
              className={`text-center py-4 min-w-[68px] rounded-full cursor-pointer border transition-colors ${
                selectedDayIdx === index
                  ? "bg-primary text-white border-primary shadow-sm"
                  : "border-gray-200 bg-white hover:border-primary/50 text-gray-700"
              }`}
            >
              <p className="text-xs">{day.dayName}</p>
              <p className="text-base font-semibold mt-0.5">{day.dayNum}</p>
            </button>
          ))}
        </div>

        {/* Session-grouped 30-min time slot pills */}
        <div className="mt-5 space-y-4">
          {SESSION_GROUPS.map(({ key, icon: Icon, slots }) => (
            <div key={key}>
              <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                <Icon className="w-3.5 h-3.5 text-primary" />
                {key}
              </p>
              <div className="flex flex-wrap items-center gap-2.5">
                {slots.map((slot) => {
                  const isBooked = bookedForDay.includes(slot);
                  const isSelected = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={isBooked || !doctor.available}
                      onClick={() => setSelectedSlot(slot)}
                      className={`text-xs sm:text-sm font-normal px-5 py-2 rounded-full border transition-colors ${
                        isBooked
                          ? "bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed"
                          : !doctor.available
                          ? "bg-gray-50 text-gray-400 border-gray-200 cursor-not-allowed"
                          : isSelected
                          ? "bg-primary text-white border-primary font-medium shadow-sm"
                          : "bg-white text-gray-600 border-gray-300 hover:border-primary hover:text-primary"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Optional Visit Reason */}
        <div className="mt-5 max-w-lg">
          <label className="block text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1.5">
            Reason for Visit / Symptoms (Optional)
          </label>
          <input
            type="text"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Seasonal fever for 2 days, follow-up review..."
            className="w-full border border-gray-300 rounded-xl px-4 py-2.5 text-sm font-normal focus:outline-none focus:border-primary"
          />
        </div>

        {feedback.text && (
          <div
            className={`mt-5 p-3.5 rounded-xl text-sm ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <button
          type="button"
          disabled={booking || !doctor.available}
          onClick={handleBook}
          className="bg-primary hover:bg-primary-hover text-white text-sm font-medium px-10 py-3.5 rounded-full my-6 transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {!doctor.available
            ? "Doctor Currently Unavailable"
            : booking
            ? "Booking..."
            : "Book an appointment"}
        </button>
      </div>

      {/* Related Doctors */}
      {relatedDoctors.length > 0 && (
        <section className="flex flex-col items-center gap-4 my-16 text-gray-900">
          <h2 className="text-2xl font-semibold">Related Doctors</h2>
          <p className="text-sm text-gray-600 text-center">
            Other specialists in {doctor.speciality}
          </p>
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-4">
            {relatedDoctors.map((rel) => (
              <DoctorCard key={rel._id} doctor={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
