# Pull Request: Modular Certificate Bulk Mailer (Brevo & Resend)

## Summary
Adds an automated, modular certificate email dispatch system and admin dashboard for sending event certificates (starting with **National Level E-Quiz**) in batches of up to **50 emails at a time**, with a live service switcher between **Brevo (Transactional REST API v3)** and **Resend**, and Google Sheets tracking via a new `mail_status` column.

---

## Key Changes

### 1. Google Sheets Schema (`mail_status` in Column `M`)
- Extended [`CertificateRecord`](file:///c:/projects/RMC/src/types/certificate.ts) and [`sheets.ts`](file:///c:/projects/RMC/src/lib/certificates/sheets.ts) to include Column `M` (`mail_status`):
  - `0` = Pending (initialized automatically for new rows and via one-click backfill for existing rows)
  - `1` = Sent
  - `-1` = Failed
  - `SENDING` = Transient lock during active dispatch to prevent duplicate sends
- Updated [`register_equiz_certificates.mjs`](file:///c:/projects/RMC/scripts/register_equiz_certificates.mjs) to initialize `mail_status` to `0` when registering E-Quiz certificates.
- Added `batchUpdateCertificateMailStatus()` using `spreadsheets.values.batchUpdate` to update all 50 rows in a single Sheets API write request.

### 2. Modular Mail Provider Layer (`src/lib/mail/providers/`)
- **Provider Interface** (`types.ts`): Unified `sendOne`, `sendBatch`, `isConfigured`, and `getInfo` contract.
- **Brevo Provider** (`brevo.ts`): Uses Brevo's Transactional REST API (`POST https://api.brevo.com/v3/smtp/email`) with controlled concurrency (5) and automatic quota/rate-limit (`402`/`429`) detection.
- **Resend Provider** (`resend.ts`): Uses `resend.batch.send()` to send up to 50 personalized emails in a single API call.

### 3. Modular Event Mail Templates (`src/lib/mail/templates/`)
- **E-Quiz Template** (`equiz-certificate.ts`): Renders **Participant Name**, **Event Name**, **Certificate ID**, **Certificate Drive Link**, and **Verification URL** (HTML-escaped + plain text).
- **Generic Fallback & Registry** (`generic-certificate.ts`, `index.ts`): Resolves templates by `templateName`, making it straightforward to add custom templates for future events.

### 4. Batch Orchestrator, Single-Send & APIs
- **Orchestrator** (`src/lib/mail/certificate-mailer.ts`):
  - `getCertificateMailOverview()`: Summarizes sheet counts per event, provider readiness, rendered email preview, and participant list.
  - `initializeMailStatus()`: Batch-initializes blank `mail_status` cells to `0`.
  - `sendCertificateMailBatch()`: Processes up to 50 eligible rows (`status === 'ACTIVE'`, valid email, Drive link, `mail_status === '0'`), supports dry-run, test-email mode, and `-1` retry, and reverts quota-hit rows to `0`.
  - `sendSingleCertificateMail()`: Sends a single row when `mail_status` is `0` or `-1` for targeted testing or retries.
- **API Routes**:
  - `GET /api/certificates/mail/status`
  - `POST /api/certificates/mail/initialize`
  - `POST /api/certificates/mail/send-batch` (`maxDuration = 300`)
  - `POST /api/certificates/mail/send-one`
  - `GET /api/cron/certificate-mails` (protected by `CRON_SECRET`)

### 5. Admin Dashboard UI
- Added **Mail Certificates** tab in [`AdminCertificatesClient.jsx`](file:///c:/projects/RMC/src/app/admin/certificates/AdminCertificatesClient.jsx) backed by [`CertificateMailerPanel.jsx`](file:///c:/projects/RMC/src/app/admin/certificates/CertificateMailerPanel.jsx):
  - Brevo vs. Resend service switcher with env-key readiness badges
  - Event & template selectors + live `mail_status` counters
  - Live HTML email preview, test email sender, and dry-run mode
  - **Send Next 50**, **Auto-Send All Pending (50/batch)** with Stop control, and **Retry Failed (-1)**
  - Searchable/filterable **Participants List** (`All`, `Pending (0)`, `Failed (-1)`, `Sent (1)`) with individual **Send / Retry** buttons for `0` and `-1` rows

---

## Environment Variables Required
- `BREVO_API_KEY`: Brevo v3 API key (`xkeysib-...`)
- `BREVO_SENDER_EMAIL` *(optional, falls back to `EMAIL_FROM`)*: Verified Brevo sender (e.g., `Ramanujan Maths Club <noreply@rmccbit.in>`)
- `RESEND_API_KEY` *(already configured)*
- Optional cron defaults: `DEFAULT_CERTIFICATE_MAIL_PROVIDER`, `DEFAULT_CERTIFICATE_MAIL_EVENT`, `CERTIFICATE_MAIL_BATCH_SIZE`

---

## Verification
- `npx vitest run src/__tests__/certificate.test.ts src/__tests__/certificate-mail.test.ts` → **2 test files passed, 12/12 tests passed**
- `npx tsc --noEmit` → **0 errors**
- `npx eslint src/lib/mail src/app/admin/certificates/CertificateMailerPanel.jsx src/app/api/certificates/mail src/__tests__/certificate-mail.test.ts` → **0 errors, 0 warnings**
