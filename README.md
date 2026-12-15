# MediQueue — Smart Doctor Appointment Booking & Dynamic Patient Queue Management System

A full-stack MERN web application that replaces manual hospital appointment booking and waiting-room bottlenecks with online 30-minute slot booking, Razorpay Test Mode / Mock digital payments, instant cancellations with automatic slot release, and **real-time dynamic patient queue tracking**.

---

## Architecture & Ports

| Module | Directory | Tech Stack | Local Port |
|---|---|---|---|
| **Backend API** | `backend/` | Node.js (ESM), Express, Mongoose, Zod, JWT, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, Razorpay | `4000` |
| **Patient Portal** | `frontend/` | React 18, Vite, Tailwind CSS, `react-router-dom`, Axios, `lucide-react` | `5173` |
| **Admin & Doctor Panel** | `admin/` | React 18, Vite, Tailwind CSS, `react-router-dom`, Axios, `lucide-react` | `5174` |

---

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env`:
- Set `MONGO_URI` to your MongoDB Atlas M0 connection string or local MongoDB URI (`mongodb://127.0.0.1:27017/smart_doctor_queue`).
- Set a strong 64-char `JWT_SECRET`.
- Leave `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` blank to use **Local Mock Payment Mode**, or add your Razorpay Test Mode credentials.
- *(Optional zero-config local evaluation without MongoDB installed)*: set `USE_IN_MEMORY_DB=true` and `SEED_ON_BOOT=true` in `backend/.env`.

Seed demo data (10 doctors across 6 specialties, 2 patients, 3 sample appointments for today):
```bash
npm run seed
```

Start the API server:
```bash
npm run dev
```
Verify health check: `GET http://localhost:4000/health` returns `200 OK`.

Run automated API & queue engine smoke tests:
```bash
npm run test:smoke
```

### 2. Patient Portal Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```
Open **http://localhost:5173**

### 3. Admin & Doctor Panel Setup
```bash
cd admin
npm install
cp .env.example .env
npm run dev
```
Open **http://localhost:5174**

---

## Default Demo Credentials

| Role | Portal | Email | Password |
|---|---|---|---|
| **Admin** | `:5174` (Admin tab) | `admin@mediqueue.com` | `Admin@123` |
| **Doctor** | `:5174` (Doctor tab) | `richard.james@mediqueue.com` | `Doctor@123` |
| **Patient** | `:5173` | `patient@mediqueue.com` | `Patient@123` |

*(All 10 seeded doctors share the demo password `Doctor@123`, and both seeded patients share `Patient@123`.)*

---

## Production Build Verification

```bash
cd frontend && npm run build
cd ../admin && npm run build
```

---

## Free-Tier Deployment Guide (MongoDB Atlas M0 + Render + Vercel)

### 1. Database — MongoDB Atlas (M0 Free Tier)
1. Create a free **M0 Sandbox** cluster at [mongodb.com/atlas](https://www.mongodb.com/atlas).
2. Create a database user with read/write permissions and add `0.0.0.0/0` to Network Access (or Render's outbound IPs).
3. Copy the SRV connection string (`mongodb+srv://<user>:<password>@cluster.mongodb.net/smart_doctor_queue`).

### 2. Backend API — Render (Free Web Service)
1. Push this repository to GitHub.
2. Create a new **Web Service** on [render.com](https://render.com) with Root Directory set to `backend`.
3. Build Command: `npm install`
4. Start Command: `npm start`
5. Add Environment Variables:
   - `PORT=4000`
   - `MONGO_URI=<your-atlas-uri>`
   - `JWT_SECRET=<64-char-random-hex>`
   - `JWT_EXPIRES_IN=7d`
   - `ADMIN_EMAIL=admin@mediqueue.com`
   - `ADMIN_PASSWORD=<strong-admin-password>`
   - `RAZORPAY_KEY_ID=` *(optional)*
   - `RAZORPAY_KEY_SECRET=` *(optional)*
   - `CORS_ORIGINS=https://your-patient-app.vercel.app,https://your-admin-app.vercel.app`
6. After first deploy, run `npm run seed` once from the Render Shell (or locally pointing `MONGO_URI` at Atlas).

### 3. Patient Portal & Admin Panel — Vercel (Two Projects)
1. **Patient Portal (`frontend/`):**
   - Import the repo in [vercel.com](https://vercel.com) with Root Directory `frontend`.
   - Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`.
   - Environment Variable: `VITE_API_URL=https://your-render-api.onrender.com`.
2. **Admin & Doctor Panel (`admin/`):**
   - Import the same repo as a second Vercel project with Root Directory `admin`.
   - Framework Preset: `Vite`, Build Command: `npm run build`, Output Directory: `dist`.
   - Environment Variable: `VITE_API_URL=https://your-render-api.onrender.com`.
3. Update `CORS_ORIGINS` on Render with both deployed Vercel URLs (comma-separated, no trailing slashes).

---

## Rebranding (`brandConfig.js`)
Update `frontend/src/config/brandConfig.js` and `admin/src/config/brandConfig.js` to customize `appName`, theme colors, `currencySymbol` (`₹`), and clinic contact details.
