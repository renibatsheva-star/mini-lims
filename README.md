# 🧪 Mini-LIMS (Laboratory Information Management System)

A robust, modern Laboratory Information Management System (LIMS) designed for managing clinical/analytical samples, associated test results, reference ranges, and regulatory audit trails.

Built with **Node.js (Express)**, **Prisma ORM 7**, **PostgreSQL**, **Docker**, and **Tailwind CSS**.

---

## ✨ Features

- **Sample Registration:** Register samples with unique barcodes, sample types, and multiple dynamic test results in a single transaction.
- **Reference Range Validation:** Automatic validation preventing invalid ranges (`refMin > refMax`) with automated flag computation (`isOutOfRange`).
- **Regulatory Audit Trail (Data Integrity):** Full historical traceability of actions (Creation, Status Updates, Deletion). Audit logs persist even after a sample is permanently deleted (`onDelete: SetNull`).
- **Interactive UI/UX:**
  - Dynamic multi-test form rows (add/remove tests on the fly).
  - Color-coded sample status tracking (`RECEIVED`, `IN_PROCESS`, `COMPLETED`, `REJECTED`).
  - Floating Toast notification system for instant user feedback.
  - Quick barcode search, status filtering, and CSV export.
- **Full Dockerization:** Run the entire stack (PostgreSQL + App) in isolated containers with a single command.
- **Automated Testing:** 100% passing integration tests using Node 20's native test runner (`node:test`).

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express.js
- **Database & ORM:** PostgreSQL 15, Prisma ORM 7 (with `@prisma/adapter-pg`)
- **Frontend:** HTML5, Tailwind CSS, Vanilla JavaScript
- **DevOps:** Docker, Docker Compose
- **Testing:** Node.js native test runner (`node:test`, `node:assert`)

---

## 🚀 Quick Start with Docker (Recommended)

Run the entire application and database with a single command:

```bash
docker compose up --build -d
```

Open your browser and navigate to:  
👉 **`http://localhost:3000`**

To stop the containers:
```bash
docker compose down
```

---

## 💻 Local Development Setup

### 1. Prerequisites
- Node.js (v20+)
- PostgreSQL running locally (or via Docker)

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/<your-username>/mini-lims.git
cd mini-lims

# Install dependencies
npm install

# Configure environment variables
cp .env.example .env
```

### 3. Database Migration & Seeding
```bash
# Apply Prisma migrations
npx prisma migrate dev

# (Optional) Seed sample data
npm run seed
```

### 4. Run the Application
```bash
# Start development server with Nodemon
npm run dev
```

---

## 🧪 Automated Testing

Run the end-to-end API integration tests:

```bash
npm test
```

Tests cover:
- Sample retrieval (`GET /api/samples`)
- Validation rejection on missing barcode (`400 Bad Request`)
- Validation rejection on invalid reference ranges (`refMin > refMax`)
- Complete lifecycle: creation ➡️ status update ➡️ deletion ➡️ audit trail verification.

---

## 📡 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/samples` | Fetch all laboratory samples with test results |
| `POST` | `/api/samples` | Create a new sample with associated test results |
| `PATCH` | `/api/samples/:id/status` | Update sample status (`RECEIVED`, `IN_PROCESS`, `COMPLETED`, `REJECTED`) |
| `DELETE` | `/api/samples/:id` | Delete sample while preserving historical audit log |
| `GET` | `/api/audit-logs` | Fetch full audit trail history |

---

## 📄 License
ISC