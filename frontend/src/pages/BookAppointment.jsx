import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  PhoneCall,
  Video,
  CheckCircle2,
  Clock,
} from "lucide-react";
import axiosClient from "../api/axiosClient";
import { useAuth } from "../context/AuthContext";
import brandConfig from "../config/brandConfig";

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

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toLocalYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function isPastSlotToday(slotLabel, dateStr) {
  const now = new Date();
  if (dateStr !== toLocalYMD(now)) return false;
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

function calcAgeFromDob(dob) {
  if (!dob) return "";
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return "";
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const mDiff = today.getMonth() - birth.getMonth();
  if (mDiff < 0 || (mDiff === 0 && today.getDate() < birth.getDate())) age -= 1;
  return age >= 0 ? String(age) : "";
}

export default function BookAppointment() {
  const { doctors, user, isAuthenticated, currencySymbol, fetchDoctors } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialType =
    searchParams.get("type") === "TELEMEDICINE" ? "TELEMEDICINE" : "IN_PERSON";
  const initialDoctorId = searchParams.get("doctorId") || "";

  const today = useMemo(() => new Date(), []);
  const todayYMD = useMemo(() => toLocalYMD(today), [today]);

  const [speciality, setSpeciality] = useState("");
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [calendarMonth, setCalendarMonth] = useState(
    () => new Date(today.getFullYear(), today.getMonth(), 1)
  );
  const [selectedDate, setSelectedDate] = useState(() => {
    const start = new Date(today);
    if (start.getDay() === 0) start.setDate(start.getDate() + 1);
    return toLocalYMD(start);
  });
  const [selectedSlot, setSelectedSlot] = useState("");
  const [consultationType, setConsultationType] = useState(initialType);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [uhid, setUhid] = useState("");
  const [address, setAddress] = useState("");
  const [concern, setConcern] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  useEffect(() => {
    if (!user) return;
    const parts = (user.name || "").trim().split(/\s+/);
    setFirstName((prev) => prev || parts[0] || "");
    setLastName((prev) => prev || parts.slice(1).join(" ") || "");
    setPhone((prev) => prev || user.phone || "");
    setEmail((prev) => prev || user.email || "");
    setUhid((prev) => prev || user.uhid || "");
    if (user.gender && user.gender !== "Not Selected") {
      setGender((prev) => prev || user.gender);
    }
    if (user.dob) {
      setAge((prev) => prev || calcAgeFromDob(user.dob));
    }
    const addr = [user.address?.line1, user.address?.line2]
      .filter(Boolean)
      .join(", ");
    if (addr) {
      setAddress((prev) => prev || addr);
    }
  }, [user]);

  useEffect(() => {
    if (!initialDoctorId || doctors.length === 0) return;
    const doc = doctors.find((d) => d._id === initialDoctorId);
    if (doc) {
      setSpeciality(doc.speciality);
      setDoctorId(doc._id);
    }
  }, [initialDoctorId, doctors]);

  const filteredDoctors = useMemo(() => {
    if (!speciality) return doctors;
    return doctors.filter((d) => d.speciality === speciality);
  }, [doctors, speciality]);

  const activeDoctor = useMemo(
    () => doctors.find((d) => d._id === doctorId) || null,
    [doctors, doctorId]
  );

  const bookedForDay = useMemo(
    () => activeDoctor?.slotsBooked?.[selectedDate] || [],
    [activeDoctor, selectedDate]
  );

  // Full-month calendar cells
  const monthLabel = calendarMonth.toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = Array.from({ length: firstWeekday }, () => null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(year, month, d);
      cells.push({
        day: d,
        ymd: toLocalYMD(dt),
        isSunday: dt.getDay() === 0,
        isPast: toLocalYMD(dt) < todayYMD,
      });
    }
    return cells;
  }, [calendarMonth, todayYMD]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/book-appointment" } });
      return;
    }
    if (!doctorId) {
      setFeedback({ type: "error", text: "Please select a doctor first." });
      return;
    }
    if (!selectedSlot) {
      setFeedback({
        type: "error",
        text: "Please select an available OPD time slot.",
      });
      return;
    }

    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.post("/api/appointments/book", {
        doctorId,
        slotDate: selectedDate,
        slotTime: selectedSlot,
        reason: concern.trim(),
        consultationType,
        patientUhid: uhid.trim(),
        contactPhone: phone.trim(),
        patientAge: age ? Number(age) : null,
        patientGender: gender,
        patientAddress: address.trim(),
      });

      const tokenNum = res.data?.data?.tokenNumber;
      await fetchDoctors();
      setFeedback({
        type: "success",
        text: `Confirmed! Token #${tokenNum} issued for ${activeDoctor?.name || "doctor"} on ${selectedDate} at ${selectedSlot} (${
          consultationType === "TELEMEDICINE" ? "Telemedicine" : "Face To Face"
        }).`,
      });
      setSelectedSlot("");
      setConcern("");
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not complete appointment booking",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="py-8 max-w-6xl mx-auto">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-xl border border-gray-200 border-t-4 border-t-[#0A6680] overflow-hidden"
      >
        {/* Two-column clinical booking grid matching Ganga Hospital reference */}
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: CHOOSE YOUR DOCTOR + CALENDAR */}
          <div className="lg:col-span-4 p-6 sm:p-8 border-b lg:border-b-0 lg:border-r border-gray-200 bg-[#FAFCFE] space-y-5">
            <h1 className="text-sm font-bold tracking-wider text-[#0B3B8C] uppercase">
              Choose Your Doctor
            </h1>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Select Specialty <span className="text-red-500">*</span>
              </label>
              <select
                value={speciality}
                onChange={(e) => {
                  setSpeciality(e.target.value);
                  setDoctorId("");
                  setSelectedSlot("");
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#0A6680]"
              >
                <option value="">All Specialties</option>
                {brandConfig.specialities.map((spec) => (
                  <option key={spec} value={spec}>
                    {spec}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Select Doctor <span className="text-red-500">*</span>
              </label>
              <select
                required
                value={doctorId}
                onChange={(e) => {
                  setDoctorId(e.target.value);
                  setSelectedSlot("");
                }}
                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm bg-white focus:outline-none focus:border-[#0A6680]"
              >
                <option value="">Select Available Doctor</option>
                {filteredDoctors.map((doc) => (
                  <option key={doc._id} value={doc._id} disabled={!doc.available}>
                    {doc.name} — {currencySymbol}
                    {doc.fees}
                    {!doc.available ? " (Unavailable)" : ""}
                  </option>
                ))}
              </select>
              {activeDoctor && (
                <p className="mt-1.5 text-[11px] text-[#0A6680] font-medium flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {activeDoctor.degree} &bull; Avg {activeDoctor.avgConsultMins} mins/token
                </p>
              )}
            </div>

            {/* Interactive Full-Month Calendar */}
            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                Appointment Request Date <span className="text-red-500">*</span>
              </label>
              <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs">
                <div className="flex items-center justify-between mb-3">
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) =>
                          new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    className="p-1 rounded-lg hover:bg-gray-100 text-gray-600"
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <span className="text-sm font-bold text-[#0B3B8C]">
                    {monthLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) =>
                          new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                    className="p-1 rounded-lg hover:bg-gray-100 text-gray-600"
                    aria-label="Next month"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-gray-400 mb-1">
                  {WEEKDAYS.map((wd) => (
                    <span key={wd}>{wd}</span>
                  ))}
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {calendarCells.map((cell, idx) => {
                    if (!cell) return <span key={`empty-${idx}`} />;
                    const disabled = cell.isPast || cell.isSunday;
                    const isSelected = selectedDate === cell.ymd;
                    const isToday = cell.ymd === todayYMD;
                    return (
                      <button
                        key={cell.ymd}
                        type="button"
                        disabled={disabled}
                        onClick={() => {
                          setSelectedDate(cell.ymd);
                          setSelectedSlot("");
                        }}
                        className={`h-8 rounded-lg font-medium transition-colors ${
                          isSelected
                            ? "bg-[#0A6680] text-white font-bold shadow-xs"
                            : disabled
                            ? "text-gray-300 cursor-not-allowed"
                            : isToday
                            ? "border border-[#0A6680] text-[#0A6680] hover:bg-[#EEF4F9]"
                            : "text-gray-700 hover:bg-[#EEF4F9]"
                        }`}
                      >
                        {cell.day}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[10px] text-gray-400 text-center">
                  Sundays &amp; past dates are closed for regular OPD.
                </p>
              </div>
            </div>

            {/* Telemedicine Quick Toggle Card */}
            <div className="pt-2 space-y-2">
              <p className="text-xs font-semibold text-gray-700">
                For Telemedicine Appointment
              </p>
              <button
                type="button"
                onClick={() =>
                  setConsultationType((prev) =>
                    prev === "TELEMEDICINE" ? "IN_PERSON" : "TELEMEDICINE"
                  )
                }
                className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs ${
                  consultationType === "TELEMEDICINE"
                    ? "bg-[#0A6680] text-white"
                    : "bg-[#E8601A] hover:bg-[#CF5314] text-white"
                }`}
              >
                <Video className="w-4 h-4" />
                {consultationType === "TELEMEDICINE"
                  ? "Telemedicine Selected (Switch to In-Person)"
                  : "Telemedicine Consultation"}
              </button>
            </div>
          </div>

          {/* Right Column: YOUR DETAILS + SLOTS */}
          <div className="lg:col-span-8 p-6 sm:p-8 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm font-bold tracking-wider text-[#0B3B8C] uppercase">
                Your Details
              </h2>
              {!isAuthenticated && (
                <button
                  type="button"
                  onClick={() =>
                    navigate("/login", { state: { from: "/book-appointment" } })
                  }
                  className="text-xs font-semibold text-[#0A6680] hover:underline"
                >
                  Already registered? Sign in to auto-fill UHID &rarr;
                </button>
              )}
            </div>

            {/* Time Slot Selector */}
            <div className="p-4 rounded-xl bg-[#EEF4F9]/70 border border-[#C8DCEB] space-y-2.5">
              <p className="text-xs font-semibold text-[#0B3B8C]">
                Available Time Slots for {selectedDate}{" "}
                <span className="text-red-500">*</span>
              </p>
              <div className="flex flex-wrap gap-2">
                {TIME_SLOTS.map((slot) => {
                  const isBooked = bookedForDay.includes(slot);
                  const isPast = isPastSlotToday(slot, selectedDate);
                  const disabled = isBooked || isPast || !activeDoctor?.available;
                  const isSelected = selectedSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={disabled}
                      onClick={() => setSelectedSlot(slot)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        isSelected
                          ? "bg-[#0A6680] text-white border-[#0A6680]"
                          : isBooked || isPast
                          ? "bg-gray-100 text-gray-400 border-gray-200 line-through cursor-not-allowed"
                          : !activeDoctor
                          ? "bg-white text-gray-400 border-gray-200 cursor-not-allowed"
                          : "bg-white text-gray-700 border-gray-300 hover:border-[#0A6680] hover:text-[#0A6680]"
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
              {!activeDoctor && (
                <p className="text-[11px] text-gray-500">
                  Select a doctor on the left to unlock live slot availability.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  First Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Your First Name"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-[#0A6680]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Last Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Your Last Name"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-[#0A6680]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Mobile Number <span className="text-red-500">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 XXXXXXXXXX"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-[#0A6680]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Email ID <span className="text-red-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-[#0A6680]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Age <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  required
                  min={0}
                  max={125}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="Age"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 focus:outline-none focus:border-[#0A6680]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Gender <span className="text-red-500">*</span>
                </label>
                <select
                  required
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 bg-white focus:outline-none focus:border-[#0A6680]"
                >
                  <option value="">Gender</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                  <option value="Other">Other</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Appointment Type <span className="text-red-500">*</span>
                </label>
                <select
                  value={consultationType}
                  onChange={(e) => setConsultationType(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 bg-white focus:outline-none focus:border-[#0A6680]"
                >
                  <option value="IN_PERSON">Face To Face</option>
                  <option value="TELEMEDICINE">Telemedicine</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Patient ID / UHID (Optional)
                </label>
                <input
                  type="text"
                  value={uhid}
                  onChange={(e) => setUhid(e.target.value)}
                  placeholder="e.g. MQ-2026-XXXXXX"
                  className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 font-mono text-xs focus:outline-none focus:border-[#0A6680]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Full Address <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Your Full Address"
                className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0A6680]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-700 mb-1">
                Brief Description of Medical Concern{" "}
                <span className="text-red-500">*</span>
              </label>
              <textarea
                required
                rows={3}
                maxLength={500}
                value={concern}
                onChange={(e) => setConcern(e.target.value)}
                placeholder="Tell us briefly about your symptoms or medical concern"
                className="w-full border border-gray-300 rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0A6680]"
              />
            </div>

            {/* Clinical Advisory Note */}
            <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#EEF4F9] border border-[#C8DCEB] text-xs text-gray-700 leading-relaxed">
              <Info className="w-4 h-4 text-[#0A6680] shrink-0 mt-0.5" />
              <p>
                <strong>Note:</strong> If the selected doctor becomes
                unavailable due to a clinical emergency, our reception desk will
                arrange an alternate date or an equally qualified specialist.
              </p>
            </div>

            {feedback.text && (
              <div
                className={`p-3.5 rounded-xl text-sm flex flex-wrap items-center justify-between gap-3 ${
                  feedback.type === "success"
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-red-50 text-red-700 border border-red-200"
                }`}
              >
                <span className="flex items-center gap-2">
                  {feedback.type === "success" && (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  {feedback.text}
                </span>
                {feedback.type === "success" && (
                  <button
                    type="button"
                    onClick={() => navigate("/my-appointments")}
                    className="px-3.5 py-1.5 rounded-lg bg-[#0A6680] text-white text-xs font-semibold"
                  >
                    Track Live Token &rarr;
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Bottom Assistance & Secure Submit Bar */}
        <div className="px-6 sm:px-8 py-4 bg-[#F8FBFD] border-t border-gray-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[#EEF4F9] text-[#0A6680] flex items-center justify-center shrink-0">
              <PhoneCall className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <p className="font-bold uppercase tracking-wider text-gray-500">
                Need Assistance?
              </p>
              <p className="font-bold text-gray-900">
                Call us: {brandConfig.contact.helpline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto justify-end">
            <span className="inline-flex items-center gap-1.5 text-xs text-gray-500">
              <Lock className="w-3.5 h-3.5 text-[#0A6680]" />
              Safe &amp; secure encrypted submission
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="px-8 py-3 rounded-lg bg-[#0A6680] hover:bg-[#085166] text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
            >
              {submitting
                ? "Confirming..."
                : isAuthenticated
                ? "Book Appointment"
                : "Sign In & Book"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
