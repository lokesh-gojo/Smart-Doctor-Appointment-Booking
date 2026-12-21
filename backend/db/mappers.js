export function mapUserRow(row) {
  if (!row) return null;
  return {
    _id: row.id,
    uhid: row.uhid || null,
    name: row.name,
    email: row.email,
    firebaseUid: row.firebase_uid || null,
    authProvider: row.auth_provider || "local",
    phone: row.phone || "",
    gender: row.gender || "Not Selected",
    dob: row.dob || "",
    address: row.address || { line1: "", line2: "" },
    image: row.image || "",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapDoctorRow(row) {
  if (!row) return null;
  return {
    _id: row.id,
    uhid: row.uhid || null,
    name: row.name,
    email: row.email,
    image: row.image,
    speciality: row.speciality,
    degree: row.degree,
    experience: row.experience,
    about: row.about,
    available: Boolean(row.available),
    fees: Number(row.fees),
    avgConsultMins: Number(row.avg_consult_mins),
    ratingAvg: Number(row.rating_avg || 0),
    ratingCount: Number(row.rating_count || 0),
    address: row.address || { line1: "", line2: "" },
    slotsBooked: row.slots_booked || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapQueueStateRow(row, fallbackDoctorId, fallbackDate) {
  if (!row) {
    return {
      doctorId: fallbackDoctorId,
      slotDate: fallbackDate,
      currentToken: 0,
      lastTokenIssued: 0,
      delayMinutes: 0,
    };
  }
  return {
    _id: row.id,
    doctorId: row.doctor_id,
    slotDate: row.slot_date,
    currentToken: Number(row.current_token || 0),
    lastTokenIssued: Number(row.last_token_issued || 0),
    delayMinutes: Number(row.delay_minutes || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapAppointmentRow(row) {
  if (!row) return null;

  const patientObj = row.p_id
    ? {
        _id: row.p_id,
        uhid: row.p_uhid || null,
        name: row.p_name,
        email: row.p_email,
        phone: row.p_phone || "",
        gender: row.p_gender || "Not Selected",
        dob: row.p_dob || "",
        image: row.p_image || "",
      }
    : null;

  const doctorObj = row.d_id
    ? {
        _id: row.d_id,
        name: row.d_name,
        speciality: row.d_speciality,
        degree: row.d_degree,
        image: row.d_image,
        fees: row.d_fees !== undefined ? Number(row.d_fees) : Number(row.amount),
        avgConsultMins:
          row.d_avg_consult_mins !== undefined
            ? Number(row.d_avg_consult_mins)
            : 15,
        available:
          row.d_available !== undefined ? Boolean(row.d_available) : true,
        ratingAvg:
          row.d_rating_avg !== undefined ? Number(row.d_rating_avg) : 0,
        ratingCount:
          row.d_rating_count !== undefined ? Number(row.d_rating_count) : 0,
        address: row.d_address || { line1: "", line2: "" },
      }
    : row.doctor_id;

  return {
    _id: row.id,
    patientId: patientObj || row.patient_id || null,
    visitType: row.visit_type || "ONLINE",
    walkInName: row.walk_in_name || "",
    walkInPhone: row.walk_in_phone || "",
    reason: row.reason || "",
    doctorId: doctorObj,
    slotDate: row.slot_date,
    slotTime: row.slot_time,
    amount: Number(row.amount),
    paymentStatus: row.payment_status,
    razorpayOrderId: row.razorpay_order_id || null,
    razorpayPaymentId: row.razorpay_payment_id || null,
    tokenNumber: Number(row.token_number),
    queueStatus: row.queue_status,
    consultationType: row.consultation_type || "IN_PERSON",
    patientUhid: row.patient_uhid || "",
    contactPhone: row.contact_phone || "",
    patientAge:
      row.patient_age !== null && row.patient_age !== undefined
        ? Number(row.patient_age)
        : null,
    patientGender: row.patient_gender || "",
    patientAddress: row.patient_address || "",
    priorityLevel: row.priority_level || "NORMAL",
    checkedIn: Boolean(row.checked_in),
    checkedInAt: row.checked_in_at || null,
    calledAt: row.called_at || null,
    consultationNotes: row.consultation_notes || "",
    rating: row.rating !== null && row.rating !== undefined ? Number(row.rating) : null,
    reviewText: row.review_text || "",
    attachmentKey: row.attachment_key || null,
    attachmentName: row.attachment_name || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const APPOINTMENT_WITH_RELATIONS_SELECT = `
  SELECT
    a.id, a.patient_id, a.visit_type, a.walk_in_name, a.walk_in_phone, a.reason,
    a.doctor_id, a.slot_date, a.slot_time, a.amount, a.payment_status,
    a.razorpay_order_id, a.razorpay_payment_id, a.token_number, a.queue_status,
    a.priority_level, a.checked_in, a.checked_in_at, a.called_at,
    a.consultation_type, a.patient_uhid, a.contact_phone, a.patient_age,
    a.patient_gender, a.patient_address,
    a.consultation_notes, a.rating, a.review_text, a.attachment_key, a.attachment_name,
    a.created_at, a.updated_at,
    u.id AS p_id, u.uhid AS p_uhid, u.name AS p_name, u.email AS p_email, u.phone AS p_phone,
    u.gender AS p_gender, u.dob AS p_dob, u.image AS p_image,
    d.id AS d_id, d.name AS d_name, d.speciality AS d_speciality, d.degree AS d_degree,
    d.image AS d_image, d.fees AS d_fees, d.avg_consult_mins AS d_avg_consult_mins,
    d.available AS d_available, d.rating_avg AS d_rating_avg, d.rating_count AS d_rating_count,
    d.address AS d_address
  FROM appointments a
  LEFT JOIN users u ON u.id = a.patient_id
  LEFT JOIN doctors d ON d.id = a.doctor_id
`;
