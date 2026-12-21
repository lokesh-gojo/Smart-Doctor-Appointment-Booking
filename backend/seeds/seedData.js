import "../config/env.js";
import bcrypt from "bcryptjs";
import { pathToFileURL } from "url";
import { connectDB, disconnectDB } from "../config/db.js";
import { query } from "../db/postgres.js";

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

  for (const doc of DOCTORS_SEED) {
    await query(
      `INSERT INTO doctors (name, email, password_hash, image, speciality, degree, experience, about, available, fees, avg_consult_mins, address)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, $9, $10, $11::jsonb)
       ON CONFLICT (email) DO NOTHING`,
      [
        doc.name,
        doc.email,
        doctorPasswordHash,
        doc.image,
        doc.speciality,
        doc.degree,
        doc.experience,
        doc.about,
        doc.fees,
        doc.avgConsultMins,
        JSON.stringify(doc.address),
      ]
    );
  }

  for (const pat of PATIENTS_SEED) {
    await query(
      `INSERT INTO users (name, email, password_hash, phone, gender, dob, address, auth_provider)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, 'local')
       ON CONFLICT (email) DO NOTHING`,
      [
        pat.name,
        pat.email,
        patientPasswordHash,
        pat.phone,
        pat.gender,
        pat.dob,
        JSON.stringify(pat.address),
      ]
    );
  }

  const docsRes = await query(
    "SELECT id, email, fees FROM doctors WHERE email = ANY($1::text[])",
    [[DOCTORS_SEED[0].email, DOCTORS_SEED[1].email]]
  );
  const patsRes = await query(
    "SELECT id, email FROM users WHERE email = ANY($1::text[])",
    [[PATIENTS_SEED[0].email, PATIENTS_SEED[1].email]]
  );

  const primaryDoctor = docsRes.rows.find((d) => d.email === DOCTORS_SEED[0].email);
  const secondaryDoctor = docsRes.rows.find((d) => d.email === DOCTORS_SEED[1].email);
  const primaryPatient = patsRes.rows.find((p) => p.email === PATIENTS_SEED[0].email);
  const secondaryPatient = patsRes.rows.find((p) => p.email === PATIENTS_SEED[1].email);
  const seededDoctors = DOCTORS_SEED;
  const seededPatients = PATIENTS_SEED;
  const today = getLocalDateString();
  const yesterday = getLocalDateString(new Date(Date.now() - 86400000));

  const todayCountRes = await query(
    "SELECT COUNT(*)::int AS cnt FROM appointments WHERE doctor_id = $1 AND slot_date = $2",
    [primaryDoctor.id, today]
  );

  if (Number(todayCountRes.rows[0].cnt) === 0) {
    const sampleSlots = [
      { patientId: secondaryPatient.id, slotTime: "10:00 am", tokenNumber: 1, paid: true },
      { patientId: secondaryPatient.id, slotTime: "10:30 am", tokenNumber: 2, paid: true },
      { patientId: primaryPatient.id, slotTime: "11:00 am", tokenNumber: 3, paid: false },
    ];

    for (const item of sampleSlots) {
      await query(
        `INSERT INTO appointments (patient_id, visit_type, doctor_id, slot_date, slot_time, amount, payment_status, razorpay_payment_id, token_number, queue_status)
         VALUES ($1, 'ONLINE', $2, $3, $4, $5, $6, $7, $8, 'WAITING')`,
        [
          item.patientId,
          primaryDoctor.id,
          today,
          item.slotTime,
          primaryDoctor.fees || 500,
          item.paid ? "PAID" : "PENDING",
          item.paid ? `pay_seed_${item.tokenNumber}` : null,
          item.tokenNumber,
        ]
      );
    }

    const docSlotsRes = await query(
      "SELECT slots_booked FROM doctors WHERE id = $1",
      [primaryDoctor.id]
    );
    const slotsBooked = { ...(docSlotsRes.rows[0]?.slots_booked || {}) };
    const merged = Array.from(
      new Set([...(slotsBooked[today] || []), "10:00 am", "10:30 am", "11:00 am"])
    );
    slotsBooked[today] = merged;
    await query("UPDATE doctors SET slots_booked = $1::jsonb WHERE id = $2", [
      JSON.stringify(slotsBooked),
      primaryDoctor.id,
    ]);

    await query(
      `INSERT INTO queue_states (doctor_id, slot_date, current_token, last_token_issued, delay_minutes)
       VALUES ($1, $2, 0, 3, 0)
       ON CONFLICT (doctor_id, slot_date)
       DO UPDATE SET last_token_issued = GREATEST(queue_states.last_token_issued, 3)`,
      [primaryDoctor.id, today]
    );
  }

  const pastCountRes = await query(
    "SELECT COUNT(*)::int AS cnt FROM appointments WHERE doctor_id = $1 AND slot_date = $2",
    [secondaryDoctor.id, yesterday]
  );

  if (Number(pastCountRes.rows[0].cnt) === 0) {
    await query(
      `INSERT INTO appointments (patient_id, visit_type, doctor_id, slot_date, slot_time, amount, payment_status, razorpay_payment_id, token_number, queue_status, reason, consultation_notes, rating, review_text)
       VALUES ($1, 'ONLINE', $2, $3, '04:00 pm', $4, 'PAID', 'pay_seed_completed_1', 1, 'COMPLETED', $5, $6, 5, $7)`,
      [
        primaryPatient.id,
        secondaryDoctor.id,
        yesterday,
        secondaryDoctor.fees || 650,
        "Routine annual wellness follow-up",
        "Vitals normal. Continue daily hydration and vitamin supplements; follow up in 3 months.",
        "Very minimal wait time thanks to the live token tracker, and a thorough consultation.",
      ]
    );

    await query(
      "UPDATE doctors SET rating_avg = 5, rating_count = 1 WHERE id = $1",
      [secondaryDoctor.id]
    );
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
