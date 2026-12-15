# PROJECT_SPEC.md — Smart Doctor Appointment Booking & Dynamic Patient Queue Management System

> **Single Source of Truth** for folder structure, database schemas, API contracts, security rules, UI design tokens, and verification gates across `/backend`, `/frontend`, and `/admin`.

---

## 1. Project Overview

**Application Name (Configurable):** MediQueue *(centralized in `brandConfig.js` for rapid rebranding)*  
**Goal:** A full-stack MERN web application that replaces manual hospital appointment booking and waiting-room bottlenecks with online slot booking, digital payments, instant cancellations with slot release, and **real-time dynamic patient queue tracking**.

### User Modules (3 Roles)
1. **Patient (`/frontend` — Port `5173`):** Browse doctors by specialty, view real-time slot availability, book appointments, pay online (Razorpay Test Mode / local mock fallback), cancel bookings, and track live queue position & estimated wait time.
2. **Doctor (`/admin` — Port `5174`):** View dashboard metrics & earnings, manage appointments, toggle availability, edit profile, and operate the **Live Queue Control Panel** (Call Next, Complete, Mark No-Show, Add/Reset Delay).
3. **Admin (`/admin` — Port `5174`):** View clinic-wide KPIs, add new doctors, toggle doctor availability, and view or cancel any appointment.

---

## 2. Tech Stack & Monorepo Structure

| Layer | Technology | Port |
|---|---|---|
| **Backend API** | Node.js (ES Modules), Express, Mongoose, Zod, JWT, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `razorpay` | `4000` |
| **Database** | MongoDB (MongoDB Atlas M0 or local MongoDB) | — |
| **Patient Portal** | React 18+, Vite, Tailwind CSS, `react-router-dom`, `axios`, `lucide-react` | `5173` |
| **Admin & Doctor Panel** | React 18+, Vite, Tailwind CSS, `react-router-dom`, `axios`, `lucide-react` | `5174` |

---

## 3. UI Design System & Visual Tokens

- **Primary Brand Color:** `#5F6FFF`
- **Primary Hover:** `#4B5AE8`
- **Soft Card / Image Tint:** `#EAEFFF`
- **Page Background:** `#FFFFFF` (Patient Portal), `#F8F9FD` (Admin/Doctor Panel)
- **Border Color:** `#E5E7EB` / `#C9D8FF`
- **Status Colors:** Available `#22C55E`, Waiting `#F59E0B`, In Progress `#5F6FFF`, Cancelled/Delay `#EF4444`
- **Font Family:** `Outfit` / `Plus Jakarta Sans` (fallback `Inter, sans-serif`)
- **Currency Symbol:** `₹` (via `brandConfig.currencySymbol`)

---

## 4. Database Schemas

- **`User` (`backend/models/User.js`):** `name`, `email` (unique), `passwordHash` (`select: false`), `phone`, `gender`, `dob`, `address { line1, line2 }`, `image`, `timestamps`.
- **`Doctor` (`backend/models/Doctor.js`):** `name`, `email` (unique), `passwordHash` (`select: false`), `image`, `speciality` (6 enum values), `degree`, `experience`, `about`, `available`, `fees`, `avgConsultMins`, `address { line1, line2 }`, `slotsBooked` (`Map` of `[String]`), `timestamps`.
- **`QueueState` (`backend/models/QueueState.js`):** `doctorId`, `slotDate`, `currentToken`, `lastTokenIssued`, `delayMinutes` (`0–240`), unique index `{ doctorId: 1, slotDate: 1 }`.
- **`Appointment` (`backend/models/Appointment.js`):** `patientId`, `doctorId`, `slotDate`, `slotTime`, `amount`, `paymentStatus` (`PENDING | PAID | REFUNDED`), `razorpayOrderId`, `razorpayPaymentId`, `tokenNumber`, `queueStatus` (`WAITING | IN_PROGRESS | COMPLETED | CANCELLED | NO_SHOW`), partial unique index on `{ doctorId: 1, slotDate: 1, slotTime: 1 }` for `["WAITING", "IN_PROGRESS", "COMPLETED"]`.

---

## 5. REST API Endpoints

- **Health & Auth:** `GET /health`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/doctor-login`, `POST /api/auth/admin-login`
- **Public Doctors & Patient Profile:** `GET /api/doctors`, `GET /api/doctors/:id`, `GET /api/users/me`, `PATCH /api/users/me`
- **Appointments & Payments:** `POST /api/appointments/book`, `GET /api/appointments/my`, `PATCH /api/appointments/:id/cancel`, `POST /api/payments/create-order`, `POST /api/payments/verify`
- **Dynamic Queue:** `GET /api/queue/status/:appointmentId`, `GET /api/queue/doctor/:doctorId/:date`, `PATCH /api/queue/advance`, `PATCH /api/queue/delay`, `PATCH /api/queue/no-show/:appointmentId`
- **Doctor Panel:** `GET /api/doctor/dashboard`, `GET /api/doctor/appointments`, `PATCH /api/doctor/appointments/:id/complete`, `GET /api/doctor/profile`, `PATCH /api/doctor/profile`
- **Admin Panel:** `GET /api/admin/dashboard`, `POST /api/admin/doctors`, `GET /api/admin/doctors`, `PATCH /api/admin/doctors/:id/availability`, `GET /api/admin/appointments`

---

## 6. Default Local Demo Credentials

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@mediqueue.com` | `Admin@123` |
| **Sample Doctor** | `richard.james@mediqueue.com` | `Doctor@123` |
| **Sample Patient** | `patient@mediqueue.com` | `Patient@123` |
