import "dotenv/config";
import bcrypt from "bcryptjs";
import { pathToFileURL } from "url";
import { connectDB, disconnectDB } from "../config/db.js";
import User from "../models/User.js";
import Doctor from "../models/Doctor.js";
import Appointment from "../models/Appointment.js";
import QueueState from "../models/QueueState.js";

export function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

const DOCTORS_SEED = [
  {
    name: "Dr. Richard James",
    email: "richard.james@mediqueue.com",
    speciality: "General Physician",
    degree: "MBBS, MD (General Medicine)",
    experience: "8 Years",
    about:
      "Dr. Richard James focuses on preventive medicine, chronic disease management, and rapid diagnostic care with clear patient communication.",
    fees: 500,
    avgConsultMins: 15,
    address: { line1: "17th Cross, Indiranagar", line2: "Bengaluru, Karnataka" },
    image: "/images/doctors/doc1.jpg",
  },
  {
    name: "Dr. Emily Larson",
    email: "emily.larson@mediqueue.com",
    speciality: "Gynecologist",
    degree: "MBBS, MS (OBG)",
    experience: "6 Years",
    about:
      "Dr. Emily Larson provides comprehensive women's wellness, prenatal care, and minimally invasive gynecological consultations.",
    fees: 650,
    avgConsultMins: 20,
    address: { line1: "24th Main, HSR Layout", line2: "Bengaluru, Karnataka" },
    image: "/images/doctors/doc2.jpg",
  },
  {
    name: "Dr. Sarah Patel",
    email: "sarah.patel@mediqueue.com",
    speciality: "Dermatologist",
    degree: "MBBS, DDVL",
    experience: "5 Years",
    about:
      "Dr. Sarah Patel specializes in clinical dermatology, acne and eczema therapy, and evidence-based skin and hair care.",
    fees: 600,
    avgConsultMins: 15,
    address: { line1: "Link Road, Bandra West", line2: "Mumbai, Maharashtra" },
    image: "/images/doctors/doc3.jpg",
  },
  {
    name: "Dr. Christopher Lee",
    email: "christopher.lee@mediqueue.com",
    speciality: "Pediatrician",
    degree: "MBBS, MD (Pediatrics)",
    experience: "9 Years",
    about:
      "Dr. Christopher Lee offers newborn wellness checks, childhood immunization guidance, and gentle pediatric acute care.",
    fees: 550,
    avgConsultMins: 15,
    address: { line1: "8th Block, Koramangala", line2: "Bengaluru, Karnataka" },
    image: "/images/doctors/doc4.jpg",
  },
  {
    name: "Dr. Jennifer Garcia",
    email: "jennifer.garcia@mediqueue.com",
    speciality: "Neurologist",
    degree: "MBBS, DM (Neurology)",
    experience: "10 Years",
    about:
      "Dr. Jennifer Garcia treats migraine disorders, neuropathy, epilepsy, and movement conditions with structured follow-up plans.",
    fees: 800,
    avgConsultMins: 20,
    address: { line1: "Jubilee Hills Road No. 36", line2: "Hyderabad, Telangana" },
    image: "/images/doctors/doc5.jpg",
  },
  {
    name: "Dr. Andrew Williams",
    email: "andrew.williams@mediqueue.com",
    speciality: "Gastroenterologist",
    degree: "MBBS, DM (Gastroenterology)",
    experience: "7 Years",
    about:
      "Dr. Andrew Williams manages digestive health, acid reflux, liver disorders, and nutritional endoscopy evaluations.",
    fees: 750,
    avgConsultMins: 20,
    address: { line1: "Park Street Clinic", line2: "Kolkata, West Bengal" },
    image: "/images/doctors/doc6.jpg",
  },
  {
    name: "Dr. Ananya Sharma",
    email: "ananya.sharma@mediqueue.com",
    speciality: "General Physician",
    degree: "MBBS, DNB (Family Medicine)",
    experience: "4 Years",
    about:
      "Dr. Ananya Sharma delivers holistic primary care for fevers, respiratory infections, diabetes screening, and lifestyle wellness.",
    fees: 400,
    avgConsultMins: 10,
    address: { line1: "Sector 18, Connaught Place", line2: "New Delhi, Delhi" },
    image: "/images/doctors/doc7.jpg",
  },
  {
    name: "Dr. Priya Nair",
    email: "priya.nair@mediqueue.com",
    speciality: "Gynecologist",
    degree: "MBBS, DGO, DNB",
    experience: "8 Years",
    about:
      "Dr. Priya Nair focuses on PCOS care, adolescent gynecology, and high-risk maternity guidance.",
    fees: 600,
    avgConsultMins: 15,
    address: { line1: "MG Road Medical Centre", line2: "Kochi, Kerala" },
    image: "/images/doctors/doc8.jpg",
  },
  {
    name: "Dr. Vikram Mehta",
    email: "vikram.mehta@mediqueue.com",
    speciality: "Dermatologist",
    degree: "MBBS, MD (Dermatology)",
    experience: "11 Years",
    about:
      "Dr. Vikram Mehta brings over a decade of expertise in allergy patch testing, psoriasis management, and skin surgery.",
    fees: 700,
    avgConsultMins: 15,
    address: { line1: "CG Road, Navrangpura", line2: "Ahmedabad, Gujarat" },
    image: "/images/doctors/doc9.jpg",
  },
  {
    name: "Dr. Rohan Kapoor",
    email: "rohan.kapoor@mediqueue.com",
    speciality: "Neurologist",
    degree: "MBBS, MD, DM (Neurology)",
    experience: "9 Years",
    about:
      "Dr. Rohan Kapoor specializes in stroke rehabilitation, sleep neurology, and chronic headache clinics.",
    fees: 780,
    avgConsultMins: 20,
    address: { line1: "Koregaon Park", line2: "Pune, Maharashtra" },
    image: "/images/doctors/doc10.jpg",
  },
];

const PATIENTS_SEED = [
  {
    name: "Aarav Verma",
    email: "patient@mediqueue.com",
    phone: "+91 98765 43210",
    gender: "Male",
    dob: "1996-05-14",
    address: { line1: "42, Green Park Extension", line2: "New Delhi" },
  },
  {
    name: "Neha Gupta",
    email: "neha@mediqueue.com",
    phone: "+91 98111 22334",
    gender: "Female",
    dob: "1998-09-22",
    address: { line1: "19, Indiranagar 2nd Stage", line2: "Bengaluru" },
  },
];

export async function seedDatabase() {
  const doctorPasswordHash = await bcrypt.hash("Doctor@123", 10);
  const patientPasswordHash = await bcrypt.hash("Patient@123", 10);

  const seededDoctors = [];
  for (const doc of DOCTORS_SEED) {
    let existing = await Doctor.findOne({ email: doc.email });
    if (!existing) {
      existing = await Doctor.create({
        name: doc.name,
        email: doc.email,
        passwordHash: doctorPasswordHash,
        image: doc.image,
        speciality: doc.speciality,
        degree: doc.degree,
        experience: doc.experience,
        about: doc.about,
        available: true,
        fees: doc.fees,
        avgConsultMins: doc.avgConsultMins,
        address: doc.address,
      });
    } else if (existing.image?.startsWith("data:image/svg+xml")) {
      existing.image = doc.image;
      await existing.save();
    }
    seededDoctors.push(existing);
  }

  const seededPatients = [];
  for (const pat of PATIENTS_SEED) {
    let existing = await User.findOne({ email: pat.email });
    if (!existing) {
      existing = await User.create({
        name: pat.name,
        email: pat.email,
        passwordHash: patientPasswordHash,
        phone: pat.phone,
        gender: pat.gender,
        dob: pat.dob,
        address: pat.address,
      });
    }
    seededPatients.push(existing);
  }

  const primaryDoctor = seededDoctors[0];
  const secondaryDoctor = seededDoctors[1];
  const primaryPatient = seededPatients[0];
  const secondaryPatient = seededPatients[1];
  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 86400000));

  const existingTodayAppts = await Appointment.countDocuments({
    doctorId: primaryDoctor._id,
    slotDate: today,
  });

  if (existingTodayAppts === 0) {
    const sampleSlots = [
      { patient: secondaryPatient, slotTime: "10:00 am", tokenNumber: 1, paid: true },
      { patient: secondaryPatient, slotTime: "10:30 am", tokenNumber: 2, paid: true },
      { patient: primaryPatient, slotTime: "11:00 am", tokenNumber: 3, paid: false },
    ];

    for (const item of sampleSlots) {
      await Appointment.create({
        patientId: item.patient._id,
        doctorId: primaryDoctor._id,
        slotDate: today,
        slotTime: item.slotTime,
        amount: primaryDoctor.fees,
        paymentStatus: item.paid ? "PAID" : "PENDING",
        razorpayPaymentId: item.paid ? `pay_seed_${item.tokenNumber}` : null,
        tokenNumber: item.tokenNumber,
        queueStatus: "WAITING",
      });
    }

    await Doctor.findByIdAndUpdate(primaryDoctor._id, {
      $addToSet: {
        [`slotsBooked.${today}`]: { $each: ["10:00 am", "10:30 am", "11:00 am"] },
      },
    });

    await QueueState.findOneAndUpdate(
      { doctorId: primaryDoctor._id, slotDate: today },
      {
        $setOnInsert: {
          currentToken: 0,
          delayMinutes: 0,
        },
        $set: {
          lastTokenIssued: 3,
        },
      },
      { upsert: true, new: true }
    );
  }

  // Seed one completed + reviewed visit on yesterday's date for realistic initial history
  const existingPastAppt = await Appointment.countDocuments({
    doctorId: secondaryDoctor._id,
    slotDate: yesterday,
  });

  if (existingPastAppt === 0) {
    await Appointment.create({
      patientId: primaryPatient._id,
      doctorId: secondaryDoctor._id,
      slotDate: yesterday,
      slotTime: "04:00 pm",
      amount: secondaryDoctor.fees,
      paymentStatus: "PAID",
      razorpayPaymentId: "pay_seed_completed_1",
      tokenNumber: 1,
      queueStatus: "COMPLETED",
      reason: "Routine annual wellness follow-up",
      consultationNotes:
        "Vitals normal. Continue daily hydration and vitamin supplements; follow up in 3 months.",
      rating: 5,
      reviewText:
        "Very minimal wait time thanks to the live token tracker, and a thorough consultation.",
    });

    await Doctor.findByIdAndUpdate(secondaryDoctor._id, {
      $set: { ratingAvg: 5, ratingCount: 1 },
    });
  }

  return {
    doctorsCount: seededDoctors.length,
    patientsCount: seededPatients.length,
    today,
  };
}

const isMainModule =
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (isMainModule) {
  connectDB()
    .then(async () => {
      const summary = await seedDatabase();
      console.log("Seed completed successfully:", summary);
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error("Seed failed:", err);
      await disconnectDB();
      process.exit(1);
    });
}
