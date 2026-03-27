# 🛡️ GUARDIAN Security Service

**Guardian** is a production-grade, adaptive authentication service designed to intercept anomalous login attempts using a high-fidelity, rule-based trust scoring engine. It combines real-time signal analysis (Geospatial, Device Fingerprinting, Contextual Time) with a premium, high-end "Neon-Glass" user experience.

---

## 🚀 Key Features

### 🔐 Adaptive Security Engine
- **Risk-Based Authentication**: Real-time scoring of login attempts based on IP geolocation, device stability, and behavioral patterns.
- **Dynamic Policy Actions**: Automatically enforces `ALLOW`, `CHALLENGE`, or `BLOCK` protocols based on the evaluated risk score.
- **Deep Signal Intelligence**: Analyzes country/city mismatches, hardware concurrency, browser fingerprints, and off-hour access attempts.

### 🏗️ Production-Grade Architecture
- **Type-Safe Backend**: Built with **Express Service Architecture** and **TypeScript**.
- **Modern Data Layer**: Utilizing **Prisma ORM** with a strict schema for high data integrity and performance.
- **Robust Validation**: Enforced request integrity using **Zod** schema validation and secure HTTP headers via **Helmet**.
- **Observability**: Structured production logging with **Winston**.

### 💎 Premium User Experience
- **Neon-Glass Design System**: A stunning, high-end interface utilizing HSL-based color tokens, glassmorphism, and backdrop blurs.
- **Fluid Interactions**: Powered by **Framer Motion** for smooth, micro-animations and state transitions.
- **State Management**: Scalable global state handled by **Zustand**.

---

## 🛠️ Technical Stack

- **Frontend**: `React 18`, `TypeScript`, `Vite`, `Tailwind CSS`, `Zustand`, `Framer Motion`.
- **Backend**: `Node.js`, `Express`, `TypeScript`, `Prisma`, `Zod`, `Winston`, `Better-SQLite3`.

---

## 🔌 Getting Started

### 1. Backend Setup
```bash
cd backend
npm install
npx prisma generate
npx prisma migrate dev  # Initialize the database
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

---

## 📂 Project Structure

```text
├── backend/
│   ├── prisma/             # Database schema & migrations
│   ├── src/
│   │   ├── controllers/    # Request orchestration
│   │   ├── middleware/     # Security, Rate limiting, Validation
│   │   ├── repositories/   # Type-safe data access
│   │   ├── services/       # Core business & security logic
│   │   └── types/          # Shared domain models
└── frontend/
    ├── src/
    │   ├── components/     # UI design system & visual feedback
    │   ├── store/          # Zustand authentication state
    │   └── pages/          # High-fidelity security views
```

---

## 🛡️ Security Policy Actions

| Action | Score Range | System Response |
| :--- | :--- | :--- |
| **ALLOW** | 80 - 100 | Immediate access. Trust profile updated. |
| **CHALLENGE** | 40 - 79 | Identity verification required. |
| **BLOCK** | 0 - 39 | Proactive interception. Access denied. |

---

> [!IMPORTANT]
> This service is a production-grade refactor of the original Guardian MVP, specifically redesigned for scalability, security, and developer experience.
