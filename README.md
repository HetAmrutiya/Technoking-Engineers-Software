# Technoking ERP: TECHNOKING ENGINEERS PVT. LTD.

ERP for **TECHNOKING ENGINEERS PVT. LTD.** It has the same modules, forms, fields, workflows and reports as the company's reference NDT ERP, but runs on its **own separate database** with its own users, branding and settings.

| Layer | Technology |
|---|---|
| Frontend | React 18 (JavaScript / JSX), Vite, React Router, Framer Motion, Recharts, Lucide icons |
| Server API | Vercel serverless functions in `api/` with the Firebase Admin SDK: first-run setup, user management, password resets, document numbering |
| Database | Cloud Firestore in a **dedicated** Firebase project, plus Firebase Storage for uploads |
| Auth | Firebase Authentication (username + password), role-based permissions enforced by `firestore.rules` and by the API |
| Exports | Excel (.xlsx), CSV and PDF from every list, plus printable documents |

**There is no built-in admin account.** On first launch the app shows *Set up your ERP*, where you create the first administrator (in production this needs the server's `SETUP_KEY`). It appears once only.

---

## Quick start (demo mode, no Firebase)

```bash
npm install
npm run dev            # http://localhost:5173
```

With no Firebase settings in `.env`, the app runs in **demo mode**: all data is stored in this browser under keys starting `tkepl:` (separate from any other ERP), and passwords are stored as salted PBKDF2 hashes. Use it to try the app. For real use, connect Firebase.

## Connect the Technoking Engineers database

Full step-by-step instructions are in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**. In short:

1. Create a **new** Firebase project (e.g. `technoking-engineers-erp`). Don't reuse another company's project.
2. Turn on Authentication (Email/Password), Cloud Firestore and Storage.
3. `cp .env.example .env` and fill in the web-app keys, `FIREBASE_SERVICE_ACCOUNT` and `SETUP_KEY`.
4. Deploy the security rules: `npx firebase-tools deploy --only firestore:rules,storage --project <project-id>`
5. Run with the API: `npx vercel dev`. Plain `npm run dev` serves only the frontend, without `/api`.
6. Open the app, complete **Set up your ERP** with the setup key, and sign in.

## How the company data is kept separate

- **Own Firebase project**: a different database, user list and storage bucket from any other company.
- **Company stamp**: setup writes `system/setup.companyId = "technoking-engineers"`. On every sign-in the app checks it. If `.env` points at another company's project, the app shows *Wrong database* and refuses to sign in. The server API also refuses a service account from a different project.
- **Own browser storage**: demo data, theme and session keys use the `tkepl:` prefix, so they never touch another ERP opened in the same browser.
- **No shared seed data**: only generic NDT master lists (findings, sensitivities, films, IQIs, states and cities, and so on) are created. No customers or records from another company are copied.

## Security

- **Passwords**: at least 8 characters, with letters and numbers. They are stored only in Firebase Authentication (or as salted hashes in demo mode), never in Firestore.
- **User management runs on the server**: creating users, changing roles, disabling, deleting and resetting passwords go through `/api/users`. The API checks the caller's token and role, so the browser cannot do these directly (`firestore.rules` blocks writes to `users`).
- **Safeguards**: you cannot disable or delete yourself, the last active administrator cannot be removed or demoted, and only an administrator can create or reset another administrator. A disabled user's sessions are revoked immediately.
- **Role permissions**: every role has View / Add / Edit / Delete ticks for every menu item (Admin → User Rights). `firestore.rules` enforces the same matrix in the database.
- **Document numbers** (`0001/26-27`) come from a server-side transaction (`/api/number`), so two users saving at the same moment never get the same number.
- **Audit log**: every create, update and delete is recorded. Logs cannot be edited or deleted.
- **Input validation**: required fields, GSTIN/PAN patterns, duplicate names and in-use deletes are checked in the forms, and the API validates every input it receives.

## Design

Dark blue sidebar (`#0B2447`) with slowly floating translucent squares, `#5FC5FF` for buttons, highlights and charts, white cards, and `#CC1616` red used sparingly: the brand notch, the hero accent line, alerts, required-field marks and the notification count. It includes page transitions, count-up dashboard cards, staggered table rows, loading skeletons, interactive charts and a dark mode. Layouts adapt to desktop, tablet and mobile. All motion is switched off for users who choose *reduce motion* on their device.

To change the company name, short name or logo letters, edit `src/brand.js`. The company profile (address, GSTIN, bank, logo, number prefixes) is edited in the app under **Admin → Company Profile**.

## Tests

```bash
npm run test:api       # server API: setup lock, permissions, last-admin rules, numbering (10 tests, no network needed)
```

---

## Menus (same order as the reference system)

| Menu | Items |
|---|---|
| **Dashboard** | Welcome panel, KPI cards, **Equipment Date / Expire Date** table, alerts, billing chart, recent inwards |
| **Master** | Country, State, City, Customer, Operator, Findings, Sensitivity, Result, Film, Film Brand, Procedure Number, Reference Standard, Acceptance Standard, Material, RT Camera, MPT Material, MPT Equipment, UT Equipment, UT Probe, LPT Material, Information Type, GST Configuration, Bank, IQI, **Switch Year** · *More:* Process, Location, Inspection Agency, Condition of Sample, Scope, SAC Code, Supplier, Employee |
| **Transaction** | Material Inward, Inward Authorise, Worksheet, RT Report, UT Report, MPT Report, LPT Report, Film DC, Material DC, Invoice · *More:* Payments Received, Job Work, Enquiries, Daily Job Log, Attendance, Expenses, Purchase Orders |
| **Film** | Film Inward, Film Issue / Adjustment, Film Stock · *More:* Store & Consumables |
| **Instrument** | Instrument, Instrument Type, Instrument Calibration Pending List · *More:* Calibration Records, Instrument Issue / Return, Radiation Sources |
| **Report** | Stock Report, Master Report, Film Ledger Report, Print RT / UT / MPT / LPT Report · *More:* Registers & MIS, Analytics, Other Inspection Report |
| **Admin** | User, User Rights (roles & permission matrix), Company Profile (incl. number series, NABL TC no. for ULR), Audit Log, Change Password |

Items under **More** are extra features that are not in the reference menu. They are kept so nothing from the earlier version is lost.

Every master list has Add, Edit, Delete, Search, Status (Active / Inactive) and **Modified By / Modified On / Created By / Created On** columns like the reference, plus Excel / CSV / PDF export. Duplicate names are blocked, and a record that is still used elsewhere cannot be deleted.

## Workflow

```
Material Inward ──► Inward Authorise ──► Worksheet ──► RT / UT / MPT / LPT Report ──► Film DC / Material DC ──► Invoice ──► Payment
                                                       │ films used                                                │
Film Inward ──► Film Stock / Film Ledger ◄─────────────┘                                                           └─ DC marked invoiced
```

- **Material Inward**: Casting / Fabrication, automatic **Inward No. 0001/26-27**, Customer (with a quick **+ add**), Process, Challan, Offer and Upload Offer, Location. The **Material Inward Detail** grid has Add / duplicate / remove rows. **Total Qty, Req. Qty and Area To Be Covered** are calculated; Area can be overwritten. Also Radiation Energy, Inspection Agency, Density, Delivery Date, Sensitivity (+ add), **Pro. Submitted** with an **Other Detail** pop-up, and Special Note.
- **Inward Authorise**: Pending / Authorised / Rejected tabs. Only authorised inwards can be used in worksheets and reports.
- **Worksheet**: allots an inward's jobs to operators.
- **RT Report** (fields as in the reference): Regular / **Rev.** (a revision keeps the report number and increments Rev No.), Casting / Fabrication / **From Inward** (pre-fills the customer, dates and detail rows from the inward), Report No., WS No. & Date, **Copy Report Detail** (All Report / Cust Report), Camera (auto-fills source strength, size and radiation source), Procedure No., standards, TPI Agency / Contractor (**editable label**), lead thickness, Film Brand, IQI, the **Report Detail** grid, **Total No. of Films** and **Total Sq. Inches** (calculated from the Film master), Report Result, Site, **ULR** (NABL ULR generated automatically), Tested By, Signature (the operator's signature image is printed), Reviewed By, Witness By and Sp. Note.
- **UT Report**: From Inward / Manual, all the reference fields, configurable labels (**UT No., Heat No., Qty., Job Description, Part No.**) that rename the detail-grid columns, **Pending Qty.** against the inward, an **Equipment** grid (make / type / serial / cali-due filled from the UT Equipment master), a **Probe** grid, Uploads, ULR and sign-off.
- **MPT / LPT Report**: the same structure with MPT equipment and material (batch / manufacturer shown) or LPT cleaner / penetrant / developer, plus technique parameters.
- **Film DC**: select the customer's RT reports, and the films are grouped by brand and size automatically.
- **Material DC**: dispatch against an inward with balance tracking.
- **Invoice**: Regular / Proforma / Regular (From Proforma), Casting / Fabrication, Bill No., DC Customer with a **Pending DCs** button that loads un-billed Film DC and Material DC lines, Bill To, Tax Type and SAC (from GST Configuration), GSTIN, Bank, then Basic Amount → Discount → Value of Goods → SGST / CGST / IGST → Other Charge → Sub Total → Round Off → Amount. Signature and amount in words are printed.
- **Print RT / UT / MPT / LPT Report**: From / To date, Search, Reset, Print, Download (Excel) and PDF, with E-mail (mailto) and print per report.
- **Switch Year**: choose the working financial year. Lists, new records and numbering (`0001/26-27`) follow it. The sidebar shows the financial year, your username and a sign-out button.

Every document has a printable layout with the company letterhead. **Print / PDF** opens the browser's print dialog (choose "Save as PDF"). Tables also export directly to PDF.

---


## Project structure

```
api/                 Server API (Vercel functions, Firebase Admin SDK): setup.js, users.js, number.js, health.js, _lib/admin.js
tests/               api.test.mjs: server API tests (npm run test:api)
docs/                DATABASE.md (schema), DEPLOYMENT.md (step-by-step go-live)
src/
  brand.js           Company name, short name, storage prefix and company id: change branding here
  docs/              Document engine (DocList, DocForm, DocView, GridTable, print) + document definitions:
                     rtReport, utReport, mptLptReports, worksheetFilmDc, invoice, reportCommon (Rev., From Inward, Copy, ULR, sign-off)
  modules/           config.jsx (menus, CRUD modules), masters.jsx (25 masters + seeds), filmInstrument.jsx, permissions, lookups, relations
  pages/             inward/*, outward/* (Material DC), ref/* (Inward Authorise, Switch Year, Calibration Pending, Master Report, Print Reports),
                     FilmStock (Film Stock, Stock Report, Film Ledger), Dashboard, Users, Roles, Settings, AuditLogs, Registers, Analytics, Profile, Login
  components/        layout (sidebar with hover submenus and floating squares, notification bell), crud (generic master screens), ui (DataTable, FilterBar, ExportMenu, Field, SearchSelect…)
  services/          firebase.js, db.js (Firestore ⇄ demo store, audit trail, financial year, numbering), auth.js, serverApi.js
  utils/             exporter.js (Excel / CSV / PDF), inward.js, bootstrap.js, format.js
```

To add a field to a master, edit `modules/masters.jsx`. To add one to a report or invoice, edit its file in `docs/`. The form, grid, list, print layout and export are all generated from these definitions.
#   T e c h n o k i n g - E n g i n e e r s - S o f t w a r e  
 