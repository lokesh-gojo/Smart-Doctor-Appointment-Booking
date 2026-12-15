# MediQueue — Smart Doctor Appointment Booking & Dynamic Patient Queue Management System

Full-stack MERN application featuring online doctor appointment booking, Razorpay Test Mode / Mock payments, instant slot release on cancellation, and real-time dynamic patient queue tracking across **Patient**, **Doctor**, and **Admin** modules.

## Prerequisites
- **Node.js** v18+ (`node -v`)
- **MongoDB Atlas** free M0 cluster URI (or local MongoDB instance)

---

## 1. Environment Configuration

Copy each `.env.example` file to `.env` and fill in your values:

### `backend/.env`
```env
PORT=4000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/smart_doctor_queue
JWT_SECRET=your_64_char_random_secret_key
JWT_EXPIRES_IN=7d
ADMIN_EMAIL=admin@mediqueue.com
ADMIN_PASSWORD=Admin@123

# Optional: Leave blank to use built-in local Mock Payment mode
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=

CORS_ORIGINS=http://localhost:5173,http://localhost:5174
```

*(For zero-config local evaluation without an external MongoDB instance, you may set `USE_IN_MEMORY_DB=true` and `SEED_ON_BOOT=true` in `backend/.env`.)*

### `frontend/.env` & `admin/.env`
```env
VITE_API_URL=http://localhost:4000
```

---

## 2. Install Dependencies & Seed Database

Run these commands from the project root *(use `npm.cmd` instead of `npm` on Windows PowerShell if script execution is restricted)*:

```bash
# Install dependencies for all 3 apps
cd backend && npm install
cd ../frontend && npm install
cd ../admin && npm install

# Seed 10 doctors, 2 sample patients, and today's sample queue
cd ../backend && npm run seed
```

---

## 3. Run Locally (3 Terminals)

| Terminal | Command | URL |
|---|---|---|
| **Terminal 1 (API)** | `cd backend && npm run dev` | `http://localhost:4000/health` |
| **Terminal 2 (Patient Portal)** | `cd frontend && npm run dev` | `http://localhost:5173` |
| **Terminal 3 (Admin & Doctor Panel)** | `cd admin && npm run dev` | `http://localhost:5174` |

### Verify Backend API & Queue Engine
Run the automated smoke test suite:
```bash
cd backend
npm run test:smoke
```

### Verify Production Builds
```bash
cd frontend && npm run build
cd ../admin && npm run build
```

---

## 4. Default Demo Credentials

| Role | Portal URL | Email | Password |
|---|---|---|---|
| **Patient** | `http://localhost:5173/login` | `patient@mediqueue.com` | `Patient@123` |
| **Doctor** | `http://localhost:5174` (Doctor tab) | `richard.james@mediqueue.com` | `Doctor@123` |
| **Admin** | `http://localhost:5174` (Admin tab) | `admin@mediqueue.com` | `Admin@123` |
