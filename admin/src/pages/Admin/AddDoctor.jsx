import { useState } from "react";
import axiosClient from "../../api/axiosClient";
import brandConfig from "../../config/brandConfig";

const INITIAL_FORM = {
  name: "",
  email: "",
  password: "",
  speciality: brandConfig.specialities[0],
  degree: "",
  experience: "5 Years",
  fees: 500,
  avgConsultMins: 15,
  line1: "",
  line2: "",
  about: "",
  image: "",
};

export default function AddDoctor() {
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const handleChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      await axiosClient.post("/api/admin/doctors", {
        name: form.name,
        email: form.email,
        password: form.password,
        speciality: form.speciality,
        degree: form.degree,
        experience: form.experience,
        fees: Number(form.fees),
        avgConsultMins: Number(form.avgConsultMins),
        image: form.image,
        about: form.about,
        address: {
          line1: form.line1,
          line2: form.line2,
        },
      });
      setFeedback({
        type: "success",
        text: `Doctor "${form.name}" added successfully!`,
      });
      setForm(INITIAL_FORM);
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      const detail = apiErrors ? Object.values(apiErrors)[0] : "";
      setFeedback({
        type: "error",
        text: detail || err.response?.data?.message || "Failed to add doctor",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-5">
      <h1 className="text-lg font-semibold text-gray-900">Add Doctor</h1>

      <div className="bg-white p-6 sm:p-8 border border-gray-200 rounded-xl shadow-sm space-y-6 text-sm text-gray-700">
        {feedback.text && (
          <div
            className={`p-3.5 rounded-xl text-sm ${
              feedback.type === "success"
                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                : "bg-red-50 text-red-700 border border-red-200"
            }`}
          >
            {feedback.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div>
            <label className="block font-medium mb-1">Doctor Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => handleChange("name", e.target.value)}
              placeholder="Dr. Meera Iyer"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Speciality</label>
            <select
              value={form.speciality}
              onChange={(e) => handleChange("speciality", e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            >
              {brandConfig.specialities.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium mb-1">Doctor Email</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => handleChange("email", e.target.value)}
              placeholder="doctor@mediqueue.com"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Degree</label>
            <input
              type="text"
              required
              value={form.degree}
              onChange={(e) => handleChange("degree", e.target.value)}
              placeholder="MBBS, MD"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(e) => handleChange("password", e.target.value)}
              placeholder="Minimum 6 characters"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Experience</label>
            <input
              type="text"
              required
              value={form.experience}
              onChange={(e) => handleChange("experience", e.target.value)}
              placeholder="5 Years"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">
              Consultation Fees ({brandConfig.currencySymbol})
            </label>
            <input
              type="number"
              required
              min={0}
              value={form.fees}
              onChange={(e) => handleChange("fees", e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">
              Avg Consult Mins (5–60)
            </label>
            <input
              type="number"
              required
              min={5}
              max={60}
              value={form.avgConsultMins}
              onChange={(e) => handleChange("avgConsultMins", e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Address Line 1</label>
            <input
              type="text"
              value={form.line1}
              onChange={(e) => handleChange("line1", e.target.value)}
              placeholder="Clinic street address"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block font-medium mb-1">Address Line 2</label>
            <input
              type="text"
              value={form.line2}
              onChange={(e) => handleChange("line2", e.target.value)}
              placeholder="City, State"
              className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        <div>
          <label className="block font-medium mb-1">
            Image URL (optional — uses auto avatar if blank)
          </label>
          <input
            type="text"
            value={form.image}
            onChange={(e) => handleChange("image", e.target.value)}
            placeholder="https://..."
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block font-medium mb-1">About Doctor</label>
          <textarea
            required
            rows={4}
            minLength={10}
            value={form.about}
            onChange={(e) => handleChange("about", e.target.value)}
            placeholder="Write a concise clinical bio (at least 10 characters)..."
            className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:border-primary"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="bg-primary hover:bg-primary-hover text-white px-10 py-3 rounded-full font-medium transition-colors disabled:opacity-50"
        >
          {submitting ? "Adding Doctor..." : "Add Doctor"}
        </button>
      </div>
    </form>
  );
}
