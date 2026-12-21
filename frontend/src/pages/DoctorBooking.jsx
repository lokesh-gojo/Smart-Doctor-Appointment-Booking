import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  BadgeCheck,
  Clock,
  Info,
  MapPin,
  Star,
  Tv,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import DoctorCard from "../components/DoctorCard";
import { assetUrl } from "../utils/assetUrl";

const DAYS_OF_WEEK = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const TIME_SLOTS = [
  "10:00 am",
  "10:30 am",
  "11:00 am",
  "11:30 am",
  "12:00 pm",
  "12:30 pm",
  "02:00 pm",
  "02:30 pm",
  "03:00 pm",
  "03:30 pm",
  "04:00 pm",
  "04:30 pm",
  "05:00 pm",
  "05:30 pm",
  "06:00 pm",
];

function formatLocalYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isPastSlotToday(slotLabel, dateStr) {
  const now = new Date();
  if (dateStr !== formatLocalYMD(now)) return false;
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(slotLabel.trim());
  if (!match) return false;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3].toLowerCase();
  if (meridiem === "pm" && hour !== 12) hour += 12;
  if (meridiem === "am" && hour === 12) hour = 0;
  const slotDate = new Date(now);
  slotDate.setHours(hour, minute, 0, 0);
  return slotDate <= now;
}

export default function DoctorBooking() {
  const { doctorId } = useParams();
  const { doctors, isAuthenticated, currencySymbol, fetchDoctors } = useAuth();
  const navigate = useNavigate();

  const [doctor, setDoctor] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDayIdx, setSelectedDayIdx] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState("");
  const [reason, setReason] = useState("");
  const [booking, setBooking] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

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
      setReviews(res.data?.data?.reviews || []);
    } catch (err) {
      console.error("Failed to fetch doctor:", err);
      setDoctor(null);
      setReviews([]);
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

      redirectTimerRef.current = setTimeout(() => {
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
      {/* Top Doctor Details */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="bg-primary w-full sm:max-w-72 rounded-lg overflow-hidden shrink-0">
          <img
            src={assetUrl(doctor.image)}
            alt={doctor.name}
            className="w-full h-full max-h-80 object-cover object-top"
          />
        </div>

        <div className="flex-1 border border-[#ADADAD] rounded-lg p-8 py-7 bg-white mx-2 sm:mx-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-3xl font-medium text-gray-700">
              {doctor.name}
              <BadgeCheck className="w-5 h-5 text-teal" />
            </p>
            <div className="flex items-center gap-2">
              {doctor.ratingCount > 0 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                  {doctor.ratingAvg} ({doctor.ratingCount})
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                  doctor.available
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-red-50 text-red-700"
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

          <div className="flex flex-wrap items-center gap-2 mt-1 text-gray-600 text-sm">
            <p>
              {doctor.degree} - {doctor.speciality}
            </p>
            <button
              type="button"
              className="py-0.5 px-2 border border-gray-300 text-xs rounded-full"
            >
              {doctor.experience}
            </button>
          </div>

          <div>
            <p className="flex items-center gap-1 text-sm font-medium text-[#262626] mt-3">
              About <Info className="w-3.5 h-3.5 text-gray-500" />
            </p>
            <p className="text-sm text-gray-600 max-w-[700px] mt-1 leading-relaxed">
              {doctor.about}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-6 mt-4 text-sm text-gray-600 font-medium">
            <p>
              Appointment fee:{" "}
              <span className="text-gray-900 font-semibold">
                {currencySymbol}
                {doctor.fees}
              </span>
            </p>
            <p className="flex items-center gap-1.5 text-xs text-gray-500">
              <Clock className="w-3.5 h-3.5 text-primary" />
              Avg consult: {doctor.avgConsultMins} mins
            </p>
            <p className="flex items-center gap-1 text-xs text-gray-500">
              <MapPin className="w-3.5 h-3.5 text-primary" />
              {doctor.address?.line1}
              {doctor.address?.line2 ? `, ${doctor.address.line2}` : ""}
            </p>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-4">
            <Link
              to={`/queue-display/${doctor._id}`}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
            >
              <Tv className="w-3.5 h-3.5" />
              View Live Waiting-Room Display
            </Link>
            <Link
              to={`/book-appointment?doctorId=${doctor._id}`}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0A6680] hover:underline"
            >
              Open Full Clinical Form (Calendar / Telemedicine / UHID) &rarr;
            </Link>
          </div>
        </div>
      </div>

      {/* Booking Slots */}
      <div className="sm:ml-72 sm:pl-4 mt-8 font-medium text-[#565656]">
        <p>Booking slots</p>

        <div className="flex gap-3 items-center w-full overflow-x-auto mt-4 pb-1">
          {days.map((day, index) => (
            <button
              key={day.dateStr}
              type="button"
              onClick={() => {
                setSelectedDayIdx(index);
                setSelectedSlot("");
              }}
              className={`text-center py-6 min-w-16 rounded-full cursor-pointer transition-colors ${
                selectedDayIdx === index
                  ? "bg-teal text-white"
                  : "border border-[#DDDDDD] bg-white hover:border-teal"
              }`}
            >
              <p>{day.dayName}</p>
              <p>{day.dayNum}</p>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3 w-full overflow-x-auto mt-4 pb-2">
          {TIME_SLOTS.map((slot) => {
            const isBooked = bookedForDay.includes(slot);
            const isPast = isPastSlotToday(slot, activeDateStr);
            const isDisabled = isBooked || isPast || !doctor.available;
            const isSelected = selectedSlot === slot;
            return (
              <button
                key={slot}
                type="button"
                disabled={isDisabled}
                onClick={() => setSelectedSlot(slot)}
                className={`text-sm font-light shrink-0 px-5 py-2 rounded-full transition-colors ${
                  isBooked || isPast
                    ? "bg-gray-100 text-gray-400 border border-gray-200 line-through cursor-not-allowed"
                    : !doctor.available
                    ? "bg-gray-50 text-gray-400 border border-gray-200 cursor-not-allowed"
                    : isSelected
                    ? "bg-teal text-white font-normal"
                    : "text-[#949494] border border-[#B4B4B4] hover:border-teal cursor-pointer"
                }`}
              >
                {slot}
              </button>
            );
          })}
        </div>

        <div className="mt-4 max-w-md">
          <input
            type="text"
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Optional: reason for visit or symptoms..."
            className="w-full border border-gray-300 rounded-full px-4 py-2 text-xs font-normal focus:outline-none focus:border-teal"
          />
        </div>

        {feedback.text && (
          <div
            className={`mt-4 p-3 rounded-xl text-sm max-w-lg ${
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
          className="bg-teal hover:bg-teal-hover text-white text-sm font-medium px-20 py-3 rounded-full my-6 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {!doctor.available
            ? "Doctor Unavailable"
            : booking
            ? "Booking..."
            : "Book an appointment"}
        </button>
      </div>

      {/* Patient Reviews */}
      {reviews.length > 0 && (
        <section className="my-12 border-t border-gray-200 pt-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold text-gray-900">
                Verified Patient Reviews
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Average {doctor.ratingAvg} / 5 across {doctor.ratingCount}{" "}
                {doctor.ratingCount === 1 ? "consultation" : "consultations"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {reviews.map((rev) => (
              <div
                key={rev._id}
                className="p-4 rounded-xl border border-gray-200 bg-[#F8F9FD] space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-gray-900">
                    {rev.patientName}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                    {rev.rating}/5
                  </span>
                </div>
                {rev.reviewText && (
                  <p className="text-sm text-gray-600 leading-relaxed">
                    &ldquo;{rev.reviewText}&rdquo;
                  </p>
                )}
                <p className="text-[11px] text-gray-400">
                  Visited on {rev.slotDate}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Related Doctors */}
      {relatedDoctors.length > 0 && (
        <section className="flex flex-col items-center gap-4 my-16 text-[#262626]">
          <h2 className="text-3xl font-medium">Related Doctors</h2>
          <p className="sm:w-1/3 text-center text-sm text-gray-600">
            Simply browse through our extensive list of trusted doctors.
          </p>
          <div className="w-full grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 pt-5 gap-y-6">
            {relatedDoctors.map((rel) => (
              <DoctorCard key={rel._id} doctor={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
