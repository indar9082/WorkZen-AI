# WorkZen AI — Round 2 Working Prototype

Voice-first workforce management prototype for Indian construction contractors.

## Stack
- Java 17, Spring Boot 3.3, JDBC, MySQL 8
- HTML, CSS and vanilla JavaScript
- Browser Web Speech API for Hindi, Marathi and Indian English
- Docker Compose

## Run with Docker
1. Install Docker Desktop and start it.
2. Copy `.env.example` to `.env`.
3. Change the database passwords in `.env`.
4. From this folder run:

   ```bash
   docker compose up --build
   ```

5. Open http://localhost:8080

## Demo logins
All demo passwords are `Demo@123`.

| Role | Login |
|---|---|
| Contractor | contractor@workzen.demo |
| Supervisor | supervisor@workzen.demo |
| Labour | ramesh@workzen.demo |

Demo accounts are seeded only when the users table is empty.

## Features in this prototype
- Contractor, supervisor and labour login
- Contractor-created labour and supervisor accounts
- Contractor-owned labour records
- Attendance marking by contractor/supervisor
- Kharcha, advance, travel allowance and payment transaction recording
- Cash, UPI and bank transaction modes (UPI is a record/demo mode only)
- Labour view of attendance and transactions
- Labour leave requests and contractor approval/rejection
- Monthly salary summary/print-to-PDF view
- Voice commands for attendance and basic financial entries
- Demo OTP password reset flow

## Voice commands to try
Select a language and click Speak:
- "Mark Ramesh present today"
- "Ramesh ko 1000 kharcha do"
- "Add 100 bhada for Ramesh"

Voice recognition depends on browser support and network/browser speech services. The text form remains available if voice recognition is unavailable.

## Important prototype limitations
This is a hackathon prototype, not a production payroll or payment system.
- UPI/PhonePe/Google Pay are not directly charged. `UPI` and `DEMO_UPI` only record a transaction. Real collection/payout requires a payment-gateway merchant account, server-side order creation, signature verification and webhook handling.
- OTP is deliberately demo-only and shown in the browser response/backend console. Do not deploy this OTP flow for real accounts. Production requires an SMS/email provider, expiry, rate limits and secure delivery.
- Authentication uses in-memory bearer sessions; restarting the server logs users out. Replace with signed JWTs or secure server sessions before production.
- Supervisor accounts are contractor-linked; this MVP lets supervisors mark attendance for that contractor's labour. Team/site assignment granularity is a future enhancement.
- Salary slip is an estimate from the recorded attendance and transactions. Confirm payroll rules before real payments.
- Configure HTTPS, stricter validation, audit logs, role-based security filters, backup and privacy controls before production.

## API overview
- `POST /api/login`
- `GET /api/me`
- `POST /api/users` (contractor)
- `GET /api/labour`
- `POST /api/attendance`
- `GET /api/attendance`
- `POST /api/transactions`
- `GET /api/transactions`
- `GET /api/summary`
- `POST /api/leaves` (labour)
- `GET /api/leaves`
- `PATCH /api/leaves/{id}` (contractor)
- `POST /api/forgot-password`
- `POST /api/reset-password`

## Local run without Docker
Run MySQL 8 and create database/user matching `.env.example`, then:
```bash
mvn spring-boot:run
```


## Build validation note
The API helper method is named `currentUser(...)` to avoid a Java method-signature collision with the `GET /api/me` endpoint. If you previously downloaded an earlier archive, use this corrected archive.

## Windows PowerShell setup
```powershell
Copy-Item .env.example .env
docker compose up --build
```


## Updated page-based interface
- Overview, Labour & Team, Attendance, Payments, Transaction History and Leave Requests are separate pages.
- Contractor selects a labourer before recording a payment. The payment is saved with that labourer's `labour_id`; the selected labourer's history is shown separately.
- Voice attendance accepts English/Hindi/Marathi phrase patterns and includes a typed-command fallback. Example: `Mark Raj Sharma present`.
- Use Chrome or Edge, allow microphone access, and test speech recognition on a secure context (`localhost` is supported). Browser speech recognition may require internet access.


## Voice-first release update

This update adds:
- Conversational voice follow-ups for monthly or all-time attendance and transaction history.
- Spoken read-back and explicit yes/no confirmation before saving attendance or financial transactions.
- Single, double (2×), triple (3×), and half-day attendance units on one labour/date record.
- Separate transaction categories for petrol advance and other advance.
- Monthly payment-slip calculation: attendance wages + Bhada − Kharcha − petrol advance − other advances − payments already recorded.
- Browser speech output where supported; Chrome/Edge speech recognition and typed fallback remain available.

### Safe upgrade
1. Back up your MySQL database before replacing files.
2. Stop the app container, but **do not remove the MySQL volume**. Do not run `docker compose down -v`.
3. Replace the project source with this release. Keep your existing `.env` file and do not share it.
4. Start with `docker compose up -d --build`.
5. On startup, the app adds `attendance_units` with a default of `1` to the existing attendance table. Existing records are preserved.
6. Test with one demo labourer before recording real payroll.

### Voice command examples
- “Mark Ramesh present.”
- “Mark Ramesh double attendance.”
- “Mark Ramesh triple attendance.”
- “Show Ramesh attendance.” Then answer “November” or “all time”.
- “Show Ramesh transaction history.” Then answer with a month or “all time”.
- “Ramesh kharcha 1000 rupees.”
- “Ramesh petrol advance 500 rupees.”
- “Ramesh other advance 300 rupees.”
- “Ramesh bhada 200 rupees.”
- “Ramesh payment 5000 rupees.”
- “Calculate Ramesh salary.”

The assistant asks for confirmation before it writes attendance or a transaction. Say “yes” to save or “no” to cancel.

### Important limitations
Speech recognition is provided by the browser and may mishear names or amounts. The app asks for a full name and confirmation, but users must check the read-back carefully. Use a supported Chrome/Edge browser with microphone permission. This release records payment entries; it does not transfer money. GPS-based site verification, automatic payroll approval, and production-grade cloud speech/LLM integration are not included.


## Contractor self-registration update
- The login screen now includes a **Create an account** option.
- Contractors register with full name, email, mobile number and password (minimum 8 characters).
- Registration creates a separate contractor workspace and signs the contractor in immediately.
- Duplicate email/mobile values are rejected with a prompt to log in.
- Existing demo accounts and existing MySQL records are preserved; no database reset is required.
- This is still a prototype: add email/mobile verification, rate limiting, stronger password policy, and production-grade session security before public deployment.

### Registration API
- `POST /api/register` — creates a contractor account and returns a bearer session token.


## Continuous hands-free voice mode
- Start **Hands-free mode** once. WorkZen listens for one spoken turn at a time and automatically reopens the microphone after processing the command and speaking its response.
- Spoken yes/no confirmations are supported for attendance and financial transactions; the existing single-command mic and typed-command fallback remain available.
- Say **"stop listening"** or press **Stop** to end the session.
- Select English, Hindi or Marathi before starting. Keep the app tab open and allow microphone access.
- Browser speech recognition may stop or be unavailable depending on browser, microphone permissions and network. The app attempts to reconnect after pauses; this is not a permanently open background microphone.
# WorkZen-AI
