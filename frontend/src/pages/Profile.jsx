import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Profile() {
  const { user, isAuthenticated, updateProfile } = useAuth();
  const navigate = useNavigate();

  const [isEdit, setIsEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    name: "",
    phone: "",
    gender: "Not Selected",
    dob: "",
    line1: "",
    line2: "",
  });

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login", { state: { from: "/my-profile" } });
      return;
    }
    if (user) {
      setForm({
        name: user.name || "",
        phone: user.phone || "",
        gender: user.gender || "Not Selected",
        dob: user.dob || "",
        line1: user.address?.line1 || "",
        line2: user.address?.line2 || "",
      });
    }
  }, [isAuthenticated, user, navigate]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      await updateProfile({
        name: form.name,
        phone: form.phone,
        gender: form.gender,
        dob: form.dob,
        address: {
          line1: form.line1,
          line2: form.line2,
        },
      });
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

  if (!user) return null;

  return (
    <div className="max-w-xl py-8 text-sm space-y-5">
      <div className="flex items-center gap-4">
        <div className="w-20 h-20 rounded-2xl bg-soft-tint border border-[#C8DCEB] flex items-center justify-center text-3xl font-bold text-primary">
          {user.name?.charAt(0).toUpperCase()}
        </div>
        <div>
          {isEdit ? (
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="text-2xl font-semibold border border-gray-300 rounded-lg px-3 py-1"
            />
          ) : (
            <h1 className="text-2xl font-semibold text-gray-900">{user.name}</h1>
          )}
          <p className="text-gray-500 mt-0.5">{user.email}</p>
        </div>
      </div>

      <hr className="border-gray-200" />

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
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Contact Information
        </p>
        <div className="grid grid-cols-[120px_1fr] gap-y-3 text-gray-700 items-center">
          <span className="font-medium">Email:</span>
          <span className="text-primary">{user.email}</span>

          <span className="font-medium">Phone:</span>
          {isEdit ? (
            <input
              type="text"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 max-w-xs"
            />
          ) : (
            <span>{user.phone || "Not provided"}</span>
          )}

          <span className="font-medium">Address:</span>
          {isEdit ? (
            <div className="space-y-2 max-w-xs">
              <input
                type="text"
                placeholder="Address Line 1"
                value={form.line1}
                onChange={(e) => setForm({ ...form, line1: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-1.5"
              />
              <input
                type="text"
                placeholder="Address Line 2"
                value={form.line2}
                onChange={(e) => setForm({ ...form, line2: e.target.value })}
                className="w-full border border-gray-300 rounded-lg px-3 py-1.5"
              />
            </div>
          ) : (
            <span>
              {user.address?.line1 || "Not provided"}
              {user.address?.line2 ? `, ${user.address.line2}` : ""}
            </span>
          )}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
          Basic Information
        </p>
        <div className="grid grid-cols-[120px_1fr] gap-y-3 text-gray-700 items-center">
          <span className="font-medium">Gender:</span>
          {isEdit ? (
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 max-w-[180px]"
            >
              <option value="Not Selected">Not Selected</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          ) : (
            <span>{user.gender || "Not Selected"}</span>
          )}

          <span className="font-medium">Date of Birth:</span>
          {isEdit ? (
            <input
              type="date"
              value={form.dob}
              onChange={(e) => setForm({ ...form, dob: e.target.value })}
              className="border border-gray-300 rounded-lg px-3 py-1.5 max-w-[180px]"
            />
          ) : (
            <span>{user.dob || "Not provided"}</span>
          )}
        </div>
      </div>

      <div className="pt-4">
        {isEdit ? (
          <div className="flex gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="border border-primary bg-primary text-white px-8 py-2.5 rounded-full hover:bg-primary-hover transition-colors disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Information"}
            </button>
            <button
              type="button"
              onClick={() => setIsEdit(false)}
              className="border border-gray-300 px-6 py-2.5 rounded-full hover:bg-gray-50"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsEdit(true)}
            className="border border-primary text-primary px-8 py-2.5 rounded-full hover:bg-primary hover:text-white transition-colors"
          >
            Edit Profile
          </button>
        )}
      </div>
    </div>
  );
}
