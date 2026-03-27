# Guardian Security Service MVP Work Plan

This plan outlines the implementation of the Guardian Security Service, an adaptive authentication system that uses trust signals (IP, device fingerprint, time) to identify and block suspicious login attempts.

## Proposed Changes

### Phase 0: Foundation & Setup
Establish the project structure and define the data models.
- **[NEW] `README.md`**: Project overview and setup instructions.
- **[NEW] `backend/package.json`**: Backend dependencies (express, sqlite3, axios, bcrypt, jsonwebtoken, dotenv).
- **[NEW] `backend/src/`**: Source directory for backend logic.
- **[NEW] `frontend/`**: Directory for the login page and admin dashboard.

### Phase 1: The Brain & Core Services
Implement the trust scoring logic in isolation.
- **[NEW] `backend/src/services/IPLookupService.js`**: Service to fetch city/timezone from IP.
- **[NEW] `backend/src/services/TimeService.js`**: Service to calculate local time based on timezone.
- **[NEW] `backend/src/services/TrustScorer.js`**: The core rules-based engine for calculating trust scores.
- **[NEW] `backend/src/services/PolicyEnforcer.js`**: Logic to decide action (ALLOW/CHALLENGE/BLOCK) based on score.

### Phase 2: Data Persistence & Utilities
Add database support for storing user baselines and tracking attempts.
- **[NEW] `backend/src/database/db.js`**: SQLite connection and schema initialization.
- **[NEW] `backend/src/repositories/UserRepository.js`**: CRUD for users and baselines.
- **[NEW] `backend/src/repositories/LoginAttemptRepository.js`**: Logging login attempts.
- **[NEW] `backend/src/utils/hash.js`**: Password hashing utility using bcrypt.

### Phase 3: API & Application Flow
Expose the functionality via a REST API.
- **[NEW] `backend/src/controllers/AuthController.js`**: Orchestrates the login flow.
- **[NEW] `backend/src/routes/auth.js`**: Defines the `/login` and `/register` endpoints.
- **[NEW] `backend/src/app.js`**: Main Express application entry point.

### Phase 4: Frontend & Demonstration
Build the user interface for testing and demoing the system.
- **[NEW] `frontend/index.html`**: Login page.
- **[NEW] `frontend/js/fingerprint.js`**: Client-side device fingerprinting logic.
- **[NEW] `frontend/admin.html`**: Simple dashboard to view `login_attempts` logs.

### Phase 5: Testing & Demo Preparation
Refine the system and prepare for final demonstration.
- **Manual Testing**: Verifying "Stolen Credentials" vs. "Normal Login" scenarios.
- **Documentation**: Finalizing code comments and README instructions.

## Verification Plan

### Automated Tests
- I will write unit tests for `TrustScorer` and `PolicyEnforcer` as they contain the core logic. These can be run using a simple test script (e.g., `node backend/tests/runTests.js`) if a full test runner is not used.

### Manual Verification
1. **Successful Registration**: Register a user and verify their baseline is saved in `users` and `trusted_devices` tables.
2. **Normal Login**: Log in with the same device and IP. Verify the score is high (e.g., 100) and access is granted.
3. **Anomalous Login**: Log in with a different IP/Location (simulated) or different device fingerprint. Verify the score drops and a `CHALLENGE` or `BLOCK` response is returned.
4. **Audit Log Verification**: Access `admin.html` and verify that each attempt is logged with the correct details (IP, city, score, action).
