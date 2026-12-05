# Database schema — TECHNOKING ENGINEERS PVT. LTD. ERP

**Database:** Cloud Firestore in a Firebase project used **only** by Technoking Engineers.
Never point this app at another company's Firebase project. The app checks `system/setup.companyId`
(`technoking-engineers`) on every sign-in and refuses a database that belongs to someone else.

Firestore is a document database, so each "table" below is a **collection** and each record is a **document**.
Relationships are stored as the related document's id (fields shown as `ref → collection`). The app checks these
references before a delete: a record that is still used elsewhere (for example an RT camera used in a report) cannot be deleted.

## Fields every record gets

| Field | Meaning |
|---|---|
| `createdAt`, `updatedAt` | Server timestamps |
| `createdBy`, `updatedBy` | Username of who made the change |
| `fy` | Financial year, e.g. `2026-27` (transaction collections only, from Master → Switch Year) |

## System collections

| Collection / document | Written by | Purpose |
|---|---|---|
| `system/setup` | Server only (`/api/setup`) | `{ status, companyId, adminUid, completedAt }`. Locks first-run setup and identifies whose database this is. Readable by anyone (contains no secrets). |
| `users/{uid}` | Server only (`/api/users`), except the user's own `lastLogin` | `{ username, name, role, employeeId, active, lastLogin }`. Document id = Firebase Auth uid. Passwords live in Firebase Authentication, never in Firestore. |
| `roles/{roleId}` | Admins | `{ name, description, builtIn, perms: { <module>: { view, add, edit, delete } } }`. Built-in roles: `admin`, `manager`, `accounts`, `employee`. Edited in Admin → User Rights. |
| `settings/company` | Users with Company Profile edit right | Company name, address, GSTIN, PAN, bank, logo, `invoicePrefix`, `numberSeries` (prefix per document type) and report column labels. |
| `meta/counters` | Server only (`/api/number`) | `{ "<doc>_<fy>": lastNumber }`. Gives numbers such as `0001/26-27`, restarting each financial year. |
| `meta/seeded` | Admins (automatic) | Flags for the one-time default master lists (roles, processes, standards, sensitivities, states and cities). |
| `auditLogs/{id}` | Every signed-in user (only as themselves), server | `{ action, collection, docId, label, user, at }`. Append-only: rules forbid edits and deletes. |
| `financialYears/{id}` | Users with Switch Year right | Financial years available in Master → Switch Year. |

## Material Inward and Outward

### `materialInwards`

| Field | Label |
|---|---|
| `inwardNo` | Inward No. (auto, `0001/26-27`) |
| `type` | Casting / Fabrication |
| `date`, `customerId` → `clients`, `process` (RT / UT / MPT / LPT), `location` | |
| `challanNo`, `challanDate`, `offerNo`, `offerDate`, `offerFile` (Storage URL) | |
| `procedureNo`, `poNo`, `poDate`, `contactPerson`, `contactNo`, `drawingNo` | |
| `totalQty`, `requiredQty`, `areaToBeCovered`, `estimatedCharges` | Totals from the detail table (area can be entered manually) |
| `radiationEnergy`, `inspectionAgency`, `density`, `deliveryDate`, `sensitivity`, `procedureSubmitted`, `workStatus`, `specialNote`, `remark` | |
| `authStatus`, `authBy`, `authOn`, `authRemark` | Set by Transaction → Inward Authorise |
| `dispatchStatus` | Set by Material Outward |
| `items[]` | Detail table: `jobDescription`, `infoType`, `thickness`, `material`, `condition`, `totalQty`, `scope`, `requiredQty`, `charges`, `processNo`, `acceptanceStd`, `referenceStd`, `remark` |

### `materialOutwards`

`outwardNo` (auto), `date`, `customerId` → `clients`, `inwardId` → `materialInwards`, `dcNo`, `vehicleNo`, `dispatchedThrough`,
`receivedBy`, `reportIds[]` (reports sent with the material), `status`, `remarks`, `items[]` (`itemId`, `dispatchQty` per inward line).

## Main relationships

```
clients ─┬─< materialInwards ─< worksheets ─< rtReports / utReports / mptReports / lptReports
         │          │                               │
         │          └─< materialOutwards            └─< filmDCs ─< invoices ─< payments
         └─< workOrders, enquiries
films / filmBrands ─< filmInwards, filmIssues (stock = inward − issued − used in RT reports)
equipment, rtCameras, utEquipments, mptEquipments ─< calibrations, instrumentMovements
employees ─< users.employeeId, attendance, jobLogs, operators
```

## Indexes

Lists are read with `orderBy('createdAt', 'desc')` on a single field, which Firestore indexes automatically, so no composite indexes are needed.

## Module collections (generated from the app's form definitions)

### `enquiries` — Enquiries & Quotations

| Field | Label | Type | Required |
|---|---|---|---|
| `enquiryNo` | Enquiry No. | text |  |
| `date` | Enquiry Date | date | yes |
| `clientId` | Client | ref → `clients` | yes |
| `contactPerson` | Contact Person | text |  |
| `subject` | Subject / Project | text | yes |
| `methods` | NDT Methods Required | multilookup |  |
| `location` | Work Location | text |  |
| `source` | Enquiry Source | select |  |
| `quotationNo` | Quotation No. | text |  |
| `quotedAmount` | Quoted Amount (₹) | currency |  |
| `followUpDate` | Next Follow-up | date |  |
| `status` | Status | select | yes |
| `quotationFile` | Quotation (PDF) | file |  |
| `remarks` | Remarks | textarea |  |

### `workOrders` — Job Work

| Field | Label | Type | Required |
|---|---|---|---|
| `woNo` | W.O. No. | text |  |
| `date` | W.O. Date | date | yes |
| `clientId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` |  |
| `poNumber` | Customer PO No. | text |  |
| `poDate` | PO Date | date |  |
| `poValue` | PO Value (₹) | currency |  |
| `project` | Project / Job Description | text | yes |
| `siteLocation` | Site Location | text |  |
| `branch` | Branch | select |  |
| `methods` | NDT Processes | multilookup | yes |
| `standard` | Code / Standard | select |  |
| `priority` | Priority | select |  |
| `startDate` | Start Date | date |  |
| `targetDate` | Target Completion | date |  |
| `assignedTo` | Assigned Manpower | multiref → `employees` |  |
| `equipment` | Equipment Allotted | multiref → `equipment` |  |
| `status` | Status | select | yes |
| `progress` | Progress (%) | number |  |
| `poFile` | PO / W.O. Document | file |  |
| `remarks` | Scope / Remarks | textarea |  |

### `inspectionReports` — Other Inspection Report

| Field | Label | Type | Required |
|---|---|---|---|
| `reportNo` | Report No. | text |  |
| `date` | Inspection Date | date | yes |
| `clientId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` |  |
| `workOrderId` | Job Work | ref → `workOrders` |  |
| `method` | Process | lookup | yes |
| `standard` | Reference Standard | lookup |  |
| `procedureNo` | Procedure No. | text |  |
| `acceptance` | Acceptance Standard | lookup |  |
| `component` | Component / Item Description | text |  |
| `material` | Material | lookup |  |
| `thickness` | Thickness (mm) | number |  |
| `jointsTested` | Joints / Spots Tested | number |  |
| `accepted` | Accepted | number |  |
| `rejected` | Rejected | number |  |
| `films` | Films / Exposures Used | number |  |
| `technique` | Technique | select |  |
| `radiationEnergy` | Radiation Energy | select |  |
| `sourceStrength` | Source Strength / kV-mA | text |  |
| `filmTypeId` | Film Used | ref → `filmTypes` |  |
| `sfd` | SFD (mm) | number |  |
| `iqi` | IQI Type / Wire | text |  |
| `sensitivity` | Sensitivity | lookup |  |
| `density` | Density Range | text |  |
| `surfaceCondition` | Surface Condition | lookup |  |
| `result` | Overall Result | select | yes |
| `technicianId` | Tested By | ref → `employees` |  |
| `reviewerId` | Reviewed By (Level II/III) | ref → `employees` |  |
| `status` | Report Status | select | yes |
| `reportFile` | Report File (PDF/Image) | file |  |
| `observations` | Observations / Defects | textarea |  |

### `jobLogs` — Daily Job Log

| Field | Label | Type | Required |
|---|---|---|---|
| `date` | Date | date | yes |
| `employeeId` | Employee | ref → `employees` | yes |
| `workOrderId` | Work Order | ref → `workOrders` | yes |
| `method` | Process | lookup |  |
| `site` | Site | text |  |
| `startTime` | Start Time | time |  |
| `endTime` | End Time | time |  |
| `hours` | Hours Worked | number |  |
| `overtime` | Overtime (hrs) | number |  |
| `quantity` | Joints / Exposures Done | number |  |
| `filmsUsed` | Films Used | number |  |
| `workDone` | Work Done | textarea |  |

### `employees` — Employee

| Field | Label | Type | Required |
|---|---|---|---|
| `empCode` | Employee Code | text | yes |
| `name` | Full Name | text | yes |
| `designation` | Designation | select | yes |
| `department` | Department | select |  |
| `branch` | Branch | select |  |
| `phone` | Mobile | tel | yes |
| `email` | Email | email |  |
| `dob` | Date of Birth | date |  |
| `joiningDate` | Joining Date | date |  |
| `certifications` | Certifications (Method & Level) | multiselect |  |
| `certExpiry` | Earliest Certificate Expiry | date |  |
| `eyeTestDue` | Vision Test Due | date |  |
| `tldBadgeNo` | TLD Badge No. | text |  |
| `aadhaarLast4` | Aadhaar (last 4 digits) | text |  |
| `emergencyContact` | Emergency Contact | tel |  |
| `status` | Status | select | yes |
| `photo` | Photo | file |  |
| `certFile` | Certificates (PDF) | file |  |
| `address` | Address | textarea |  |

### `attendance` — Attendance

| Field | Label | Type | Required |
|---|---|---|---|
| `date` | Date | date | yes |
| `employeeId` | Employee | ref → `employees` | yes |
| `status` | Status | select | yes |
| `inTime` | In Time | time |  |
| `outTime` | Out Time | time |  |
| `location` | Location / Site | text |  |
| `workOrderId` | Work Order | ref → `workOrders` |  |
| `remarks` | Remarks | textarea |  |

### `equipment` — Instrument

| Field | Label | Type | Required |
|---|---|---|---|
| `assetCode` | Asset Code | text | yes |
| `name` | Equipment Name | text | yes |
| `type` | Instrument Type | lookup | yes |
| `make` | Make | text |  |
| `model` | Model | text |  |
| `serialNo` | Serial No. | text |  |
| `branch` | Location / Branch | select |  |
| `assignedTo` | Issued To | ref → `operators` |  |
| `purchaseDate` | Purchase Date | date |  |
| `calibrationDate` | Last Calibration | date |  |
| `calibrationDue` | Calibration Due | date |  |
| `calibratedBy` | Calibration Agency | text |  |
| `status` | Status | select | yes |
| `certificate` | Calibration Certificate | file |  |
| `remarks` | Remarks | textarea |  |

### `sources` — Radiation Sources

| Field | Label | Type | Required |
|---|---|---|---|
| `sourceNo` | Source Serial No. | text | yes |
| `isotope` | Isotope | select | yes |
| `initialActivity` | Activity at Reference (Ci) | number | yes |
| `referenceDate` | Reference Date | date | yes |
| `projectorId` | Projector / Container | ref → `equipment` |  |
| `supplierId` | Supplier | ref → `suppliers` |  |
| `aerbPermit` | AERB Permit / eLORA No. | text |  |
| `storageLocation` | Storage Pit / Location | text |  |
| `custodianId` | Site-in-Charge / Custodian | ref → `employees` |  |
| `status` | Status | select | yes |
| `remarks` | Remarks | textarea |  |

### `inventory` — Store & Consumables

| Field | Label | Type | Required |
|---|---|---|---|
| `itemCode` | Item Code | text | yes |
| `name` | Item Name | text | yes |
| `category` | Category | select | yes |
| `size` | Size / Specification | text |  |
| `unit` | Unit | select |  |
| `quantity` | Stock Qty | number | yes |
| `reorderLevel` | Re-order Level | number |  |
| `rate` | Rate (₹) | currency |  |
| `supplierId` | Preferred Supplier | ref → `suppliers` |  |
| `branch` | Store Location | select |  |
| `batchNo` | Batch No. | text |  |
| `expiryDate` | Expiry Date | date |  |
| `remarks` | Remarks | textarea |  |

### `clients` — Customer

| Field | Label | Type | Required |
|---|---|---|---|
| `code` | Customer Code | text |  |
| `name` | Customer Name | text | yes |
| `contactPerson` | Contact Person | text |  |
| `phone` | Phone | tel |  |
| `email` | Email | email |  |
| `gstin` | GSTIN | text |  |
| `pan` | PAN | text |  |
| `countryId` | Country | ref → `countries` |  |
| `stateId` | State | ref → `states` |  |
| `cityId` | City | ref → `cities` |  |
| `pincode` | PIN Code | text |  |
| `creditDays` | Credit Period (days) | number |  |
| `vendorCode` | Our Vendor Code at Client | text |  |
| `status` | Status | select |  |
| `address` | Billing Address | textarea |  |

### `suppliers` — Supplier

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Supplier Name | text | yes |
| `category` | Category | select |  |
| `contactPerson` | Contact Person | text |  |
| `phone` | Phone | tel |  |
| `email` | Email | email |  |
| `gstin` | GSTIN | text |  |
| `countryId` | Country | ref → `countries` |  |
| `stateId` | State | ref → `states` |  |
| `cityId` | City | ref → `cities` |  |
| `bankDetails` | Bank Details | textarea |  |
| `address` | Address | textarea |  |

### `purchases` — Purchase Orders

| Field | Label | Type | Required |
|---|---|---|---|
| `poNo` | PO No. | text |  |
| `date` | PO Date | date | yes |
| `supplierId` | Supplier | ref → `suppliers` | yes |
| `itemId` | Store Item | ref → `inventory` |  |
| `description` | Description | text | yes |
| `quantity` | Quantity | number | yes |
| `rate` | Rate (₹) | currency | yes |
| `gstRate` | GST % | select |  |
| `expectedDate` | Expected Delivery | date |  |
| `status` | Status | select | yes |
| `remarks` | Remarks | textarea |  |

### `expenses` — Expenses

| Field | Label | Type | Required |
|---|---|---|---|
| `date` | Date | date | yes |
| `category` | Category | select | yes |
| `employeeId` | Employee | ref → `employees` |  |
| `workOrderId` | Work Order | ref → `workOrders` |  |
| `amount` | Amount (₹) | currency | yes |
| `paymentMode` | Payment Mode | select |  |
| `billNo` | Bill / Voucher No. | text |  |
| `status` | Approval | select | yes |
| `billFile` | Bill Photo / PDF | file |  |
| `description` | Description | textarea |  |

### `payments` — Payments Received

| Field | Label | Type | Required |
|---|---|---|---|
| `receiptNo` | Receipt No. | text |  |
| `date` | Date | date | yes |
| `clientId` | Client | ref → `clients` | yes |
| `invoiceId` | Against Invoice | ref → `invoices` |  |
| `amount` | Amount Received (₹) | currency | yes |
| `tds` | TDS Deducted (₹) | currency |  |
| `mode` | Mode | select | yes |
| `reference` | UTR / Cheque No. | text |  |
| `remarks` | Remarks | textarea |  |

### `countries` — Country

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Country | text | yes |
| `active` | Status | select | yes |

### `states` — State

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | State | text | yes |
| `gstCode` | GST Code | text |  |
| `countryId` | Country | ref → `countries` | yes |
| `active` | Status | select | yes |

### `cities` — City

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | City | text | yes |
| `countryId` | Country | ref → `countries` | yes |
| `stateId` | State | ref → `states` | yes |
| `active` | Status | select | yes |

### `operators` — Operator

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Operator Name | text | yes |
| `designation` | Designation | text |  |
| `qualification` | Qualification / Level | text |  |
| `certificateNo` | Certificate No. | text |  |
| `certificateExpiry` | Certificate Expiry | date |  |
| `mobile` | Mobile | tel |  |
| `email` | Email | email |  |
| `signature` | Signature (image) | file |  |
| `active` | Status | select | yes |

### `findings` — Findings

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Findings | text | yes |
| `process` | Process | select |  |
| `active` | Status | select | yes |

### `sensitivities` — Sensitivity

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Sensitivity | text | yes |
| `active` | Status | select | yes |

### `results` — Result

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Result | text | yes |
| `active` | Status | select | yes |

### `films` — Film

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Film Size | text | yes |
| `sqInch` | Area per Film (sq. inch) | number | yes |
| `active` | Status | select | yes |

### `filmBrands` — Film Brand

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Film Brand | text | yes |
| `manufacturer` | Manufacturer | text |  |
| `filmClass` | Film Class | text |  |
| `active` | Status | select | yes |

### `procedures` — Procedure Number

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Procedure No. | text | yes |
| `process` | Process | select | yes |
| `revision` | Revision | text |  |
| `title` | Title | text |  |
| `active` | Status | select | yes |

### `referenceStandards` — Reference Standard

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Reference Std. | text | yes |
| `active` | Status | select | yes |

### `acceptanceStandards` — Acceptance Standard

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Acc. Standard | text | yes |
| `active` | Status | select | yes |

### `materials` — Material

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Material | text | yes |
| `active` | Status | select | yes |

### `rtCameras` — RT Camera

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Camera | text | yes |
| `serialNo` | Serial No. | text | yes |
| `radiationSource` | Radiation Source | select | yes |
| `sourceSize` | Source Size | text |  |
| `sourceStrength` | Source Strength (Ci) | number |  |
| `xrayKv` | X-Ray kV (for X-ray units) | text |  |
| `aerbNo` | AERB / eLORA No. | text |  |
| `active` | Status | select | yes |

### `mptMaterials` — MPT Material

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | MPT Material | text | yes |
| `batchNo` | Batch No. | text | yes |
| `manufacturer` | Manufacturer | text | yes |
| `mfgDate` | Mfg. Date | date | yes |
| `expiryDate` | Expiry Date | date |  |
| `active` | Status | select | yes |

### `mptEquipments` — MPT Equipment

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Equipment | text | yes |
| `make` | Make | text |  |
| `type` | Type | select |  |
| `serialNo` | Serial No. | text | yes |
| `caliDueDate` | Cali Due Date | date |  |
| `active` | Status | select | yes |

### `utEquipments` — UT Equipment

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Equipment | text | yes |
| `make` | Make | text |  |
| `type` | Type | text |  |
| `serialNo` | Serial No. | text | yes |
| `caliDueDate` | Cali Due Date | date |  |
| `active` | Status | select | yes |

### `utProbes` — UT Probe

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Probe Name | text | yes |
| `probeType` | Type of Probe | select | yes |
| `size` | Size of Probe | text |  |
| `refractionAngle` | Refraction Angle | text |  |
| `frequency` | Frequency (MHz) | text |  |
| `make` | Make | text |  |
| `serialNo` | Probe Sr. No. | text |  |
| `active` | Status | select | yes |

### `lptMaterials` — LPT Material

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | LPT Material | text | yes |
| `materialType` | Type | select | yes |
| `batchNo` | Batch No. | text | yes |
| `manufacturer` | Manufacturer | text | yes |
| `mfgDate` | Mfg. Date | date | yes |
| `expiryDate` | Expiry Date | date |  |
| `active` | Status | select | yes |

### `infoTypes` — Information Type

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Information Type | text | yes |
| `unit` | Unit | select |  |
| `active` | Status | select | yes |

### `gstConfigs` — GST Configuration

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Tax Type | text | yes |
| `sgst` | SGST % | number |  |
| `cgst` | CGST % | number |  |
| `igst` | IGST % | number |  |
| `active` | Status | select | yes |

### `banks` — Bank

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Bank Name | text | yes |
| `accountName` | Account Name | text |  |
| `accountNo` | Account No. | text | yes |
| `ifsc` | IFSC | text |  |
| `branch` | Branch | text |  |
| `active` | Status | select | yes |

### `iqis` — IQI

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | IQI Designation | text | yes |
| `iqiType` | Type | select |  |
| `standard` | Standard | text |  |
| `material` | Material | text |  |
| `active` | Status | select | yes |

### `processes` — Process

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Process | text | yes |
| `fullName` | Full Name | text |  |
| `active` | Status | select | yes |

### `locations` — Location

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Location | text | yes |
| `active` | Status | select | yes |

### `inspectionAgencies` — Inspection Agency

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Inspection Agency | text | yes |
| `active` | Status | select | yes |

### `sampleConditions` — Condition of Sample

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Condition | text | yes |
| `active` | Status | select | yes |

### `scopes` — Scope

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Scope | text | yes |
| `percent` | Coverage (%) | number |  |
| `active` | Status | select | yes |

### `sacCodes` — SAC Code

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | SAC Code | text | yes |
| `description` | Description | text |  |
| `active` | Status | select | yes |

### `instrumentTypes` — Instrument Type

| Field | Label | Type | Required |
|---|---|---|---|
| `name` | Instrument Type | text | yes |
| `calibrationFrequency` | Calibration Frequency (months) | number |  |
| `active` | Status | select | yes |

### `filmInwards` — Film Inward

| Field | Label | Type | Required |
|---|---|---|---|
| `entryNo` | Entry No. | text |  |
| `date` | Receipt Date | date | yes |
| `supplierId` | Supplier | ref → `suppliers` | yes |
| `invoiceNo` | Supplier Invoice / DC No. | text |  |
| `filmBrand` | Film Brand | lookup | yes |
| `filmSize` | Film Size | lookup | yes |
| `batchNo` | Batch / Emulsion No. | text | yes |
| `expiryDate` | Expiry Date | date | yes |
| `boxes` | No. of Boxes | number |  |
| `filmsPerBox` | Films per Box | number |  |
| `qty` | Total Films | number |  |
| `rate` | Rate per Film (₹) | currency |  |
| `invoiceFile` | Invoice / DC Copy | file |  |
| `remarks` | Remarks | textarea |  |

### `filmIssues` — Film Issue / Adjustment

| Field | Label | Type | Required |
|---|---|---|---|
| `issueNo` | Entry No. | text |  |
| `date` | Date | date | yes |
| `adjustType` | Type | select | yes |
| `filmBrand` | Film Brand | lookup | yes |
| `filmSize` | Film Size | lookup | yes |
| `qty` | No. of Films | number | yes |
| `issuedTo` | Issued To / By | ref → `operators` |  |
| `remarks` | Remarks | textarea |  |

### `calibrations` — Calibration Records

| Field | Label | Type | Required |
|---|---|---|---|
| `instrumentId` | Instrument | ref → `equipment` | yes |
| `calibrationDate` | Calibration Date | date | yes |
| `dueDate` | Next Due Date | date | yes |
| `agency` | Calibration Agency / Lab | text | yes |
| `certificateNo` | Certificate No. | text | yes |
| `type` | Type | select |  |
| `result` | Result | select | yes |
| `certificate` | Certificate (PDF) | file |  |
| `remarks` | Remarks | textarea |  |

### `instrumentMovements` — Instrument Issue / Return

| Field | Label | Type | Required |
|---|---|---|---|
| `movementNo` | Gate Pass No. | text |  |
| `instrumentId` | Instrument | ref → `equipment` | yes |
| `issueDate` | Issue Date | date | yes |
| `issuedTo` | Issued To | ref → `operators` | yes |
| `inwardId` | Against Material Inward | ref → `materialInwards` |  |
| `workOrderId` | Job Work | ref → `workOrders` |  |
| `site` | Site / Location | text |  |
| `expectedReturn` | Expected Return | date |  |
| `returnDate` | Actual Return Date | date |  |
| `condition` | Condition on Return | select |  |
| `status` | Status | select | yes |
| `remarks` | Remarks | textarea |  |

### `worksheets` — Worksheet

| Field | Label | Type | Required |
|---|---|---|---|
| `wsNo` | WS No. | text |  |
| `date` | Date | date | yes |
| `inwardId` | Material Inward | ref → `materialInwards` | yes |
| `customerId` | Customer | ref → `clients` |  |
| `process` | Process | text |  |
| `operators` | Operators | multiref → `operators` | yes |
| `plannedDate` | Planned Testing Date | date |  |
| `site` | Site | lookup |  |
| `status` | Status | select | yes |

### `rtReports` — RT Report

| Field | Label | Type | Required |
|---|---|---|---|
| `reportType` | Report | radio |  |
| `source` | Type | radio |  |
| `revOf` | Revision of Report | ref → `rtReports` | yes |
| `reportNo` | Report No. | text |  |
| `reportDate` | Report Date | date | yes |
| `customerId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` | yes |
| `copyFrom` | Copy Report Detail | copyFrom |  |
| `customersClient` | Customer's Client | text |  |
| `testingDate` | Date Of Testing | date | yes |
| `receiptDate` | Date Of Receipt | date |  |
| `worksheetId` | WS No. & Date | ref → `worksheets` |  |
| `camera` | Camera | ref → `rtCameras` | yes |
| `jobDescription` | Job Description | text |  |
| `procedureNo` | Procedure No. | lookup |  |
| `project` | Project | text |  |
| `sourceStrength` | Source Strength | text |  |
| `conditionOfSample` | Condition Of Sample | text |  |
| `referenceStandard` | Reference Standard | lookup |  |
| `xrayKv` | X-Ray KV | text |  |
| `acceptanceStandard` | Acceptance Standard | lookup | yes |
| `sourceSize` | Source Size | text |  |
| `tpi` | TPI Agency / Contractor | labelled |  |
| `rtCoverage` | RT Coverage | text |  |
| `radiationSource` | Radiation Source | text |  |
| `size` | Size | text |  |
| `technique` | Technique | select |  |
| `leadFront` | Lead Thickness (Front) | text |  |
| `exposureTime` | Exposure Time | text |  |
| `density` | Density | text |  |
| `leadBack` | Lead Thickness (Back) | text |  |
| `filmBrand` | Film Brand | lookup | yes |
| `iqi` | IQI | lookup |  |
| `viewing` | Viewing | select |  |
| `material` | Material | lookup |  |
| `filmSize` | Film Size (default) | lookup |  |

### `utReports` — UT Report

| Field | Label | Type | Required |
|---|---|---|---|
| `reportType` | Report | radio |  |
| `source` | Type | radio |  |
| `revOf` | Revision of Report | ref → `utReports` | yes |
| `reportNo` | Report No. | text |  |
| `reportDate` | Report Date | date | yes |
| `customerId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` | yes |
| `copyFrom` | Copy Report Detail | copyFrom |  |
| `customersClient` | Customer's Client | text |  |
| `testingDate` | Date Of Testing | date | yes |
| `receiptDate` | Date Of Receipt | date |  |
| `worksheetId` | WS No. & Date | ref → `worksheets` |  |
| `jobType` | Job Type | text |  |
| `surfaceCondition` | Sur. Condition | text |  |
| `basicCalBlock` | Basic Cali. Block | text |  |
| `jobDescription` | Job Description | text |  |
| `extentOfExam` | Extent Of Exa. | text |  |
| `refSensitivity` | Ref. Sensitivity | text |  |
| `scanSensitivity` | Scanning Sensitivity | text |  |
| `stageOfExam` | Stage Of Exa. | text |  |
| `worksheetNo` | Worksheet No. | text |  |
| `conditionOfSample` | Condition Of Sample | text |  |
| `surfaceTemp` | Surface Temp. | text |  |
| `testCarriedOut` | Test Carried Out at | text |  |
| `material` | Material | lookup | yes |
| `couplant` | Couplant | text |  |
| `tpi` | TPI Agency / Contractor | labelled |  |
| `method` | Method | text |  |
| `procedureNo` | Procedure No. | lookup |  |
| `deviations` | Addi. To Deviations | select |  |
| `referenceStandard` | Reference Std. | lookup |  |
| `acceptanceStandard` | Acceptance Std. | lookup |  |
| `utNoLabel` | UT No. Label | text | yes |
| `heatNoLabel` | Heat No. Label | text | yes |
| `qtyLabel` | Qty. Label | text | yes |
| `jobDescLabel` | Job Description Label | text | yes |
| `partNoLabel` | Part No. Label | text | yes |

### `mptReports` — MPT Report

| Field | Label | Type | Required |
|---|---|---|---|
| `reportType` | Report | radio |  |
| `source` | Type | radio |  |
| `revOf` | Revision of Report | ref → `mptReports` | yes |
| `reportNo` | Report No. | text |  |
| `reportDate` | Report Date | date | yes |
| `customerId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` | yes |
| `copyFrom` | Copy Report Detail | copyFrom |  |
| `customersClient` | Customer's Client | text |  |
| `testingDate` | Date Of Testing | date | yes |
| `receiptDate` | Date Of Receipt | date |  |
| `worksheetId` | WS No. & Date | ref → `worksheets` |  |
| `jobType` | Job Type | text |  |
| `jobDescription` | Job Description | text |  |
| `material` | Material | lookup | yes |
| `conditionOfSample` | Condition Of Sample | text |  |
| `surfaceCondition` | Sur. Condition | text |  |
| `stageOfExam` | Stage Of Exa. | text |  |
| `extentOfExam` | Extent Of Exa. | text |  |
| `procedureNo` | Procedure No. | lookup |  |
| `referenceStandard` | Reference Std. | lookup |  |
| `acceptanceStandard` | Acceptance Std. | lookup | yes |
| `tpi` | TPI Agency / Contractor | labelled |  |
| `testCarriedOut` | Test Carried Out at | text |  |
| `surfaceTemp` | Surface Temp. | text |  |
| `lightIntensity` | Light Intensity (lux) | text |  |
| `equipmentId` | MPT Equipment | ref → `mptEquipments` | yes |
| `equipmentInfo` | Equipment Sr. No. / Cali Due | computed |  |
| `technique` | Technique | select |  |
| `current` | Current | select |  |
| `magnetization` | Magnetization | select |  |
| `method` | Method | select |  |
| `poleSpacing` | Pole Spacing | text |  |
| `liftingPower` | Lifting Power Check | text |  |
| `consumableId` | MPT Material (Ink / Powder) | ref → `mptMaterials` | yes |
| `consumableInfo` | Batch / Manufacturer / Mfg. | computed |  |
| `contrastId` | Contrast Paint | ref → `mptMaterials` |  |
| `fieldIndicator` | Field Indicator | text |  |
| `demagnetization` | Demagnetization | select |  |
| `postCleaning` | Post Cleaning | select |  |
| `heatNoLabel` | Heat No. Label | text | yes |
| `qtyLabel` | Qty. Label | text | yes |
| `jobDescLabel` | Job Description Label | text | yes |
| `partNoLabel` | Part No. Label | text | yes |

### `lptReports` — LPT Report

| Field | Label | Type | Required |
|---|---|---|---|
| `reportType` | Report | radio |  |
| `source` | Type | radio |  |
| `revOf` | Revision of Report | ref → `lptReports` | yes |
| `reportNo` | Report No. | text |  |
| `reportDate` | Report Date | date | yes |
| `customerId` | Customer | ref → `clients` | yes |
| `inwardId` | Material Inward | ref → `materialInwards` | yes |
| `copyFrom` | Copy Report Detail | copyFrom |  |
| `customersClient` | Customer's Client | text |  |
| `testingDate` | Date Of Testing | date | yes |
| `receiptDate` | Date Of Receipt | date |  |
| `worksheetId` | WS No. & Date | ref → `worksheets` |  |
| `jobType` | Job Type | text |  |
| `jobDescription` | Job Description | text |  |
| `material` | Material | lookup | yes |
| `conditionOfSample` | Condition Of Sample | text |  |
| `surfaceCondition` | Sur. Condition | text |  |
| `stageOfExam` | Stage Of Exa. | text |  |
| `extentOfExam` | Extent Of Exa. | text |  |
| `procedureNo` | Procedure No. | lookup |  |
| `referenceStandard` | Reference Std. | lookup |  |
| `acceptanceStandard` | Acceptance Std. | lookup | yes |
| `tpi` | TPI Agency / Contractor | labelled |  |
| `testCarriedOut` | Test Carried Out at | text |  |
| `surfaceTemp` | Surface Temp. | text |  |
| `lightIntensity` | Light Intensity (lux) | text |  |
| `penetrantType` | Penetrant Type | select |  |
| `removalMethod` | Removal Method | select |  |
| `cleanerId` | Cleaner | ref → `lptMaterials` | yes |
| `cleanerInfo` | Cleaner Batch | computed |  |
| `penetrantId` | Penetrant | ref → `lptMaterials` | yes |
| `penetrantInfo` | Penetrant Batch | computed |  |
| `developerId` | Developer | ref → `lptMaterials` | yes |
| `developerInfo` | Developer Batch | computed |  |
| `dwellTime` | Penetrant Dwell Time | text |  |
| `developingTime` | Developing Time | text |  |
| `preCleaning` | Pre Cleaning | text |  |
| `postCleaning` | Post Cleaning | select |  |
| `heatNoLabel` | Heat No. Label | text | yes |
| `qtyLabel` | Qty. Label | text | yes |
| `jobDescLabel` | Job Description Label | text | yes |
| `partNoLabel` | Part No. Label | text | yes |

### `filmDCs` — Film DC

| Field | Label | Type | Required |
|---|---|---|---|
| `dcNo` | DC No. | text |  |
| `dcDate` | DC Date | date | yes |
| `customerId` | Customer | ref → `clients` | yes |
| `reportIds` | RT Reports | multiref → `rtReports` | yes |
| `deliveredBy` | Delivered By | text |  |
| `receivedBy` | Received By | text |  |
| `vehicleNo` | Vehicle / Courier | text |  |
| `remarks` | Remarks | text |  |

### `invoices` — Invoice

| Field | Label | Type | Required |
|---|---|---|---|
| `docType` | Invoice Type | radio |  |
| `jobType` | Job Type | radio |  |
| `proformaId` | Proforma Invoice | ref → `invoices` | yes |
| `invoiceNo` | Bill No. | text |  |
| `billDate` | Bill Date | date | yes |
| `refNo` | Ref No. | text |  |
| `refDate` | Ref Date | date |  |
| `dcCustomerId` | DC Customer | ref → `clients` | yes |
| `billToId` | Bill To | ref → `clients` | yes |
| `taxType` | Tax Type | lookup | yes |
| `sac` | SAC | lookup | yes |
| `gstin` | GSTIN | text |  |
| `customerClient` | Customer Client | text |  |
| `bankId` | Bank Name | ref → `banks` | yes |
| `dueDate` | Due Date | date |  |

