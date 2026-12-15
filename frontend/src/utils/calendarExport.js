function parseSlotDateTime(slotDate, slotTime) {
  const [year, month, day] = slotDate.split("-").map(Number);
  const match = /^(\d{1,2}):(\d{2})\s*(am|pm)$/i.exec(slotTime.trim());
  let hours = 10;
  let minutes = 0;

  if (match) {
    hours = Number(match[1]);
    minutes = Number(match[2]);
    const period = match[3].toLowerCase();
    if (period === "pm" && hours !== 12) hours += 12;
    if (period === "am" && hours === 12) hours = 0;
  }

  return new Date(year, month - 1, day, hours, minutes, 0);
}

function toICSDateTime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

export function downloadAppointmentICS(appointment, appName = "MediQueue") {
  const start = parseSlotDateTime(appointment.slotDate, appointment.slotTime);
  const durationMins = appointment.doctorId?.avgConsultMins || 30;
  const end = new Date(start.getTime() + durationMins * 60000);

  const doctorName = appointment.doctorId?.name || "Doctor";
  const speciality = appointment.doctorId?.speciality || "Consultation";
  const location = [
    appointment.doctorId?.address?.line1,
    appointment.doctorId?.address?.line2,
  ]
    .filter(Boolean)
    .join(", ");

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${appName}//Appointment//EN`,
    "BEGIN:VEVENT",
    `UID:${appointment._id}@mediqueue.local`,
    `DTSTAMP:${toICSDateTime(new Date())}`,
    `DTSTART:${toICSDateTime(start)}`,
    `DTEND:${toICSDateTime(end)}`,
    `SUMMARY:${appName}: ${doctorName} (${speciality}) - Token #${appointment.tokenNumber}`,
    `DESCRIPTION:Token #${appointment.tokenNumber}. ${appointment.reason ? `Reason: ${appointment.reason}` : ""}`,
    `LOCATION:${location || "Clinic"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];

  const blob = new Blob([lines.join("\r\n")], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `appointment-token-${appointment.tokenNumber}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
