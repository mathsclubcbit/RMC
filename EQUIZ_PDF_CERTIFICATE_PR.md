# Pull Request: Modular PDF Certificate Generation & Updated E-Quiz Appreciation Template

## Summary
Adds pure Node.js (`pdf-lib`) PDF certificate generation to the web dashboard and APIs so **E-Quiz Appreciation Certificates** (and any future PDF event templates) can be generated manually from `/admin/certificates`, uploaded directly to Google Drive, logged to the `Certificates` Google Sheet (`mail_status = 0`), and verified via `/verify/<certId>`. Also updates the E-Quiz Python batch scripts for regenerating and remapping existing certificates to the `Equiz_Appreciation_Certificates` Drive folder.

---

## Key Changes

### 1. Modular PDF Certificate Engine (`src/lib/certificates/`)
- **Template Registry** ([`config.ts`](file:///c:/projects/RMC/src/lib/certificates/config.ts), [`certificate.ts`](file:///c:/projects/RMC/src/types/certificate.ts)):
  - Extended `CertificateTemplate` with `outputFormat?: 'png' | 'pdf'`, `backgroundPdf`, `driveFolderName`, `defaultEventName`, `defaultEventDates`, and `pdfLayout`.
  - Registered `'equiz-certificate'` using [`equiz-certificate.pdf`](file:///c:/projects/RMC/public/certificates/templates/equiz-certificate.pdf) and Drive subfolder `Equiz_Appreciation_Certificates`.
- **Node.js PDF Generator** ([`pdf-generator.ts`](file:///c:/projects/RMC/src/lib/certificates/pdf-generator.ts)):
  - Uses `pdf-lib` and `qrcode` (no Python runtime needed in Vercel serverless functions).
  - Renders centered rich-text paragraphs supporting `**bold**` segments (**Participant Name**, **Organization**, **Event Name**, **Ramanujan Maths Club**, **Score**), embeds the high-ECC verification QR code + RMC logo in the lower-left bracket box, and names files `<Participant Name>.pdf`.

### 2. Generate & Download APIs
- **[`POST /api/certificates/generate`](file:///c:/projects/RMC/src/app/api/certificates/generate/route.ts)**:
  - Automatically routes PDF templates (`outputFormat === 'pdf'`) to `generateCertificatePdf()`, uploads to `template.driveFolderName` (`Equiz_Appreciation_Certificates`), and appends the `ACTIVE` record (`mail_status = '0'`) to the `Certificates` sheet.
- **[`GET /api/certificates/[certId]/download`](file:///c:/projects/RMC/src/app/api/certificates/[certId]/download/route.ts)**:
  - Serves `application/pdf` for PDF templates and `image/png` for PNG templates.

### 3. Admin Dashboard UI
- **[`AdminCertificatesClient.jsx`](file:///c:/projects/RMC/src/app/admin/certificates/AdminCertificatesClient.jsx)**:
  - **Single Preview & Test** tab dynamically lists all registered templates (`equiz-certificate` and `mpl-participation`).
  - Auto-fills default Event Name & Event Dates, shows **Percentage Score** and **College / Organization** inputs for PDF templates, renders an inline PDF `<iframe>` preview, and provides **Download PDF**, **Open Uploaded Drive Link**, and **Verify Certificate** links.

### 4. Updated E-Quiz Batch Scripts
- [`generate_equiz_certificates.py`](file:///c:/projects/RMC/scripts/generate_equiz_certificates.py): Updated for the new blank-body Appreciation template, bolded fields, QR placement, and `<Participant Name>.pdf` naming.
- [`upload_equiz_certificates.mjs`](file:///c:/projects/RMC/scripts/upload_equiz_certificates.mjs): Respects `--folder-name` overrides and aborts early if a service account hits zero storage quota.
- [`update_equiz_sheet_links.mjs`](file:///c:/projects/RMC/scripts/update_equiz_sheet_links.mjs): Updates Column `I` (`Certificate URL`) and Column `H` (`Extra Fields`) on existing rows while preserving Certificate IDs and `mail_status`.

---

## Vercel Environment Variables to Update
Because Google Drive OAuth was re-authenticated locally into `.env.local`, update these in **Vercel → Project → Settings → Environment Variables** and redeploy:
- **`GOOGLE_REFRESH_TOKEN`**: Update with the new refresh token from `.env.local` so server-side Drive uploads work in production.
- **`BREVO_API_KEY`** *(from bulk mailer PR)*: Add your Brevo v3 API key (`xkeysib-...`).
- **`BREVO_SENDER_EMAIL`** *(optional)*: Verified Brevo sender if different from `EMAIL_FROM`.

---

## Verification
- `npx vitest run src/__tests__/certificate.test.ts src/__tests__/certificate-mail.test.ts` → **2 test files passed, 13/13 tests passed**
- `npx tsc --noEmit` → **0 errors**
- `npx eslint src/lib/certificates/config.ts src/lib/certificates/pdf-generator.ts src/lib/certificates/index.ts src/types/certificate.ts` → **0 errors, 0 warnings**
