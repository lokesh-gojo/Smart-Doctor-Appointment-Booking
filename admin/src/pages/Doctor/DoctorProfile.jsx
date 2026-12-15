import { useEffect, useState } from "react";
import axiosClient from "../../api/axiosClient";
import { useStaffAuth } from "../../context/StaffAuthContext";

export default function DoctorProfile() {
  const { currencySymbol, updateStoredProfile } = useStaffAuth();
  const [doctor, setDoctor] = useState(null);
  const [isEdit, setIsEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [form, setForm] = useState({
    fees: 500,
    avgConsultMins: 15,
    available: true,
    about: "",
    line1: "",
    line2: "",
  });

  useEffect(() => {
    axiosClient
      .get("/api/doctor/profile")
      .then((res) => {
        const doc = res.data?.data?.doctor;
        if (doc) {
          setDoctor(doc);
          setForm({
            fees: doc.fees,
            avgConsultMins: doc.avgConsultMins,
            available: doc.available,
            about: doc.about || "",
            line1: doc.address?.line1 || "",
            line2: doc.address?.line2 || "",
          });
        }
      })
      .catch((err) => {
        setFeedback({
          type: "error",
          text: err.response?.data?.message || "Failed to load profile",
        });
      });
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await axiosClient.patch("/api/doctor/profile", {
        fees: Number(form.fees),
        avgConsultMins: Number(form.avgConsultMins),
        available: Boolean(form.available),
        about: form.about,
        address: {
          line1: form.line1,
          line2: form.line2,
        },
      });
      const updated = res.data?.data?.doctor;
      setDoctor(updated);
      updateStoredProfile(updated);
      setIsEdit(false);
      setFeedback({ type: "success", text: "Profile updated successfully." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update profile",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!doctor) {
    return <div className="p-6 text-gray-500">Loading profile...</div>;
  }

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex flex-col sm:flex-row gap-6 items-start">
        <img
          src={doctor.image}
          alt={doctor.name}
          className="w-44 h-44 rounded-2xl bg-primary object-cover border border-[#C9D8FF]"
        />

        <div className="flex-1 bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4 w-full">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">
              {doctor.name}
            </h1>
            <p className="text-sm text-gray-600 mt-0.5">
              {doctor.degree} &mdash; {doctor.speciality}{" "}
              <span className="ml-2 text-xs px-2 py-0.5 border border-gray-300 rounded-full">
                {doctor.experience}
              </span>
            </p>
          </div>

          {feedback.text && (
            <div
              className={`p-3 rounded-xl text-sm ${
                feedback.type === "success"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : "bg-red-50 text-red-700 border border-red-200"
              }`}
            >
              {feedback.text}
            </div>
          )}

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-1">
              About
            </p>
            {isEdit ? (
              <textarea
                rows={3}
                value={form.about}
                onChange={(e) => setForm({ ...form, about: e.target.value })}
                className="w-full border border-gray-300 rounded-lg p-2.5 text-sm"
              />
            ) : (
              <p className="text-sm text-gray-700 leading-relaxed">
                {doctor.about}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs text-gray-500">
                Appointment Fees ({currencySymbol})
              </p>
              {isEdit ? (
                <input
                  type="number"
                  min={0}
                  value={form.fees}
                  onChange={(e) => setForm({ ...form, fees: e.target.value })}
                  className="mt-1 border border-gray-300 rounded-lg px-3 py-1.5 w-36"
                />
              ) : (
                <p className="font-semibold text-gray-900 mt-0.5">
                  {currencySymbol}
                  {doctor.fees}
                </p>
              )}
            </div>

            <div>
              <p className="text-xs text-gray-500">Avg Consult Time (mins)</p>
              {isEdit ? (
                <input
                  type="number"
                  min={5}
                  max={60}
                  value={form.avgConsultMins}
                  onChange={(e) =>
                    setForm({ ...form, avgConsultMins: e.target.value })
                  }
                  className="mt-1 border border-gray-300 rounded-lg px-3 py-1.5 w-36"
                />
              ) : (
                <p className="font-semibold text-gray-900 mt-0.5">
                  {doctor.avgConsultMins} mins
                </p>
              )}
            </div>
          </div>

          <div className="text-sm">
            <p className="text-xs text-gray-500">Clinic Address</p>
            {isEdit ? (
              <div className="space-y-2 mt-1 max-w-md">
                <input
                  type="text"
                  value={form.line1}
                  onChange={(e) => setForm({ ...form, line1: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-1.5"
                />
                <input
                  type="text"
                  value={form.line2}
                  onChange={(e) => setForm({ ...form, line2: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-1.5"
                />
              </div>
            ) : (
              <p className="text-gray-700 mt-0.5">
                {doctor.address?.line1}
                {doctor.address?.line2 ? `, ${doctor.address.line2}` : ""}
              </p>
            )}
          </div>

          <label className="flex items-center gap-2 text-sm pt-1">
            <input
              type="checkbox"
              checked={isEdit ? form.available : doctor.available}
              disabled={!isEdit}
              onChange={(e) =>
                setForm({ ...form, available: e.target.checked })
              }
              className="w-4 h-4 accent-primary"
            />
            <span className="font-medium text-gray-800">
              Available for Appointments
            </span>
          </label>

          <div className="pt-2">
            {isEdit ? (
              <div className="flex gap-3">
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSave}
                  className="bg-primary hover:bg-primary-hover text-white px-6 py-2 rounded-full text-sm font-medium disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
                <button
                  type="button"
                  onClick={() => setIsEdit(false)}
                  className="border border-gray-300 px-5 py-2 rounded-full text-sm hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsEdit(true)}
                className="border border-primary text-primary hover:bg-primary hover:text-white px-6 py-2 rounded-full text-sm font-medium transition-colors"
              >
                Edit Profile
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
