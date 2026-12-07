# Backend guide: Joy Preparatory School portal

This guide is for whoever builds the backend (`apps/api` + `prisma/`). It explains what the
front end already does, what the API must provide so the front end can stop using demo data,
and the rules the server has to enforce.

**Short version:** the website (`apps/web`) is finished as a working prototype, but every
record lives in the browser (`localStorage`). Your job is to give it a real database and API.
If the API returns data in the same shape as `apps/web/src/lib/types.ts`, the pages need no
changes; only `apps/web/src/lib/store.tsx` has to be rewired.

---

## 1. Getting started

Requirements: Node.js 20+, npm, Docker Desktop (for PostgreSQL), Git.

```bash
git clone https://github.com/theophilus-adu/joy-preparatory-school-.git
cd joy-preparatory-school-
npm install                      # installs every workspace (apps/web, apps/api, packages/*)
cp .env.example .env             # then edit the values, see below
docker-compose up -d             # PostgreSQL 15 on localhost:5432 (user postgres / password)
npm run prisma:generate
npx prisma migrate dev --schema=prisma/schema.prisma
npm run prisma:seed
npm run dev --workspace=apps/api # API on http://localhost:4000 (see "Known problems" first)
```

Minimum `.env` values for local work (never commit `.env`; it is git-ignored):

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/joyprep?schema=public"
JWT_SECRET="any-long-random-string"
JWT_REFRESH_SECRET="another-long-random-string"
```

To run the front end against your API:

```bash
cp apps/web/.env.local.example apps/web/.env.local   # NEXT_PUBLIC_API_URL=http://localhost:4000
npm run dev --workspace=apps/web                      # http://localhost:3000
```

Demo sign-ins the front end uses today. Seed the same people so testing feels familiar:

| Role | Name | Email | Password (demo only) |
|---|---|---|---|
| Proprietor | Solomon Odupong Willingtong | admin@joyprep.edu.gh | admin123 |
| Headteacher | Mr. Kofi Asante | head@joyprep.edu.gh | head123 |
| Teacher | Ms. Ama Owusu | teacher@joyprep.edu.gh | teacher123 |
| Accountant | Mr. Yaw Boateng | accounts@joyprep.edu.gh | accounts123 |

---

## 2. Where things stand

| Part | State |
|---|---|
| `apps/web` (Next.js 14) | Complete prototype: 4 roles, dashboards, students, staff, attendance, gradebook, approvals, report cards, finance, accounts, audit log. Builds cleanly. |
| `apps/web/src/lib/store.tsx` | The **fake backend**. Holds all data in `localStorage` and exposes about 30 actions. This is what you replace. |
| `apps/web/src/lib/types.ts` | **The data contract.** Every field the pages read. |
| `apps/web/src/lib/rbac.ts` | **Who may do what.** Permissions per role, route rules, teacher scoping. Mirror it on the server. |
| `apps/web/src/lib/mock-data.ts` | Realistic sample data (14 classes, ~164 students, fees, scores). Useful for the seed. |
| `apps/api` (NestJS) | Skeleton only: health check, JWT strategy, a users module. Does not start as-is (see below). |
| `prisma/schema.prisma` | Early draft. Covers roughly a third of what the front end needs (see section 5). |

---

## 3. Known problems in the current API code (fix these first)

1. **Two servers in one file.** `apps/api/src/main.ts` boots NestJS *and*, below it, a leftover
   Express app. Both listen on port 4000. Delete the Express half (lines 15–31).
2. **Missing packages.** `@nestjs/platform-express` (required by `NestFactory`), `bcrypt` and
   `@types/bcrypt` are not in `apps/api/package.json`. `LocalAuthGuard` uses a `'local'` strategy
   that doesn't exist (`passport-local` isn't installed or registered). Either add it or delete the guard.
3. **No login endpoint.** `AuthService.login()` exists but no controller calls it. The front end
   expects `POST /api/auth/login` (see `apps/web/src/lib/hooks.ts`).
4. **Roles never reach the guard.** The JWT payload is `{ sub, email }` and `JwtStrategy.validate`
   returns no roles, but `RolesGuard` reads `user.roles[].name`. Every role-protected route will refuse.
   Put `role` (and `staffId`) in the token or load them in `validate`.
5. **Seeded admin can't log in.** `prisma/seed.ts` stores the password as plain text `CHANGEME`,
   while `AuthService` compares with `bcrypt`. Hash it in the seed.
6. **Role names disagree.** The seed creates `headmaster`; the front end uses `headteacher`.
   Use the front end's four names: `proprietor`, `headteacher`, `teacher`, `accountant`.
7. **Anyone can register.** `POST /api/users/register` is public. Accounts should only be created
   by the Proprietor (section 6.12). Remove or protect it.
8. **`.env` isn't loaded.** Nothing loads the root `.env` when the API runs from `apps/api`.
   Add `@nestjs/config` (or `dotenv`) and fail fast if `JWT_SECRET` is missing instead of falling
   back to `CHANGE_THIS_SECRET`.
9. **Money as `Float`.** `Invoice.amount` and `Payment.amount` are `Float`. Use `Decimal(12,2)`
   (or integer pesewas) for every amount of money.

---

## 4. Conventions the front end expects

- **Field names and shapes exactly as in `types.ts`.** The pages read `student.firstName`,
  `invoice.waiverAmount`, etc. Map database columns to these names in your responses.
- **IDs are strings.** UUIDs are fine. Human-facing numbers are separate fields:
  - `Student.studentId` → `JPS` + 2-digit year + 4-digit sequence, e.g. `JPS260142`
  - `Staff.staffId` → `JPS-T` + 3 digits, e.g. `JPS-T007`
  - `Invoice.invoiceNo` → `INV-<year>-<4 digits>`, e.g. `INV-2026-0036`
  - Expense `reference` → caller's value, or `EXP-` + 6 digits if blank
- **Dates** (`dob`, `date`, `dueDate`, attendance keys…) are `YYYY-MM-DD` strings. **Timestamps**
  (`AuditEvent.at`, `override.at`) are ISO 8601.
- **Terms** are the strings `'Term 1' | 'Term 2' | 'Term 3'`. The academic year is a string like `2026/2027`.
- **Money** is GHS, sent as a number with up to 2 decimals.
- **Errors:** return `400` with `{ message }` for validation (the UI shows the message), `401` when
  the token is missing or expired (the client already redirects to `/login`), `403` for a role
  that isn't allowed, `404`, and `409` for duplicates (e.g. subject code already used).
- **Actor comes from the token.** Never trust `recordedBy`, `requestedBy`, `decidedBy`, `updatedBy`
  or audit `actor` from the request body; set them from the signed-in user.

---

## 5. Data model

`apps/web/src/lib/types.ts` is the source of truth. Summary, with what the Prisma draft is missing:

| Entity (`types.ts`) | Key fields | Prisma draft today |
|---|---|---|
| `School` | name, motto, address, phone, email, academicYear, currentTerm, assessmentWeight (30 or 40), termDates per term (start, end, examStart, examEnd, holidays[]), payrollBudget | Has name/motto/address/phone/email. **Add** currentTerm, assessmentWeight, payrollBudget; term dates live in `Term`. |
| `ClassRoom` | name, level (`Pre-school`, `Kindergarten`, `Primary`, `JHS`), teacherId (form teacher) | `Class` + `Section`. **Add** form teacher. Sections aren't used by the UI. |
| `Student` | studentId, names, gender, dob, classId, house, guardianName, guardianPhone, address, admissionDate, status (`active`/`inactive`) | **Add** guardian name/phone, address, admissionDate, status, current class. Houses: Aggrey, Nkrumah, Yaa Asantewaa, Guggisberg. |
| `Staff` | staffId, names, gender, position, department, phone, email, joinedOn | Split across `User` + `Staff`. **Add** gender, joinedOn. Not every staff member needs a login. |
| `Subject` | name, code, levels[], active, isDefault, description | **Add** levels, active, isDefault, description. |
| `Assignment` | staffId, classId, subjectId (one teacher per class + subject) | **Missing.** |
| Attendance | per date, per student: `present` / `late` / `absent` | `Attendance` exists (unique student + date). Fine. |
| `Score` | studentId, subjectId, term, classScore, examScore (unique per student + subject + term) | **Missing.** |
| `MarksheetSubmission` | classId, subjectId, term, staffId, status (`draft`, `submitted`, `approved`, `returned`), submittedAt, reviewedAt, reviewedBy, note | **Missing.** |
| `TermState` | term, gradesLocked, reportsApproved, override { by, at, note } | **Missing** (could live on `Term`). |
| `Remark` | studentId, term, conduct, attitude, interest, comment, updatedBy, updatedAt | **Missing.** |
| `DisciplineLog` | studentId, date, incident, action, recordedBy | **Missing.** |
| `ReportApproval` | studentId, term, status (`approved`/`returned`), by, at | **Missing.** |
| `FeeStructure` | classId, term, items[] { label, amount } | Draft has no items. **Add** a fee-item table. |
| `Invoice` | invoiceNo, studentId, term, description, items[], amount, waiverAmount, dueDate, createdAt | **Add** term, description, items, waiverAmount, dueDate. Drop `status`; it is derived (below). |
| `Payment` | invoiceId, amount, method, reference, date, recordedBy, voided, voidReason | **Add** reference, date, recordedBy, voided, voidReason. |
| `Expense` | date, category, vendor, description, amount, reference, recordedBy | **Missing.** |
| `WaiverRequest` | studentId, invoiceId, amount, reason, requestedBy, requestedAt, status (`pending`/`approved`/`rejected`), decidedBy, decidedAt | **Missing.** |
| `ManagedUser` | name, email, role (`headteacher`/`accountant`), status (`active`/`suspended`), addedBy, addedAt | Use `User` + a status column. |
| `AuditEvent` | at, actor, action, target, detail, tone (`info`/`warning`/`critical`), category (`finance`/`academic`/`security`/`system`) | `AuditLog` exists with a different shape. Add tone, category, detail, target. |

Enumerations: payment methods `Cash`, `MTN MoMo`, `Telecel Cash`, `AT Money`, `Bank Deposit`.
Expense categories `Salaries`, `Utilities`, `Supplies`, `Maintenance`, `Transport`, `PTA`, `Other`.

### Values the server must calculate (don't store them)

From `apps/web/src/lib/utils.ts`:

- **paid** = sum of the invoice's payments that are **not voided**
- **balance** = max(0, `amount` − `waiverAmount` − paid)
- **status** = `paid` if balance is 0 · else `partial` if paid > 0 · else `overdue` if `dueDate` < today · else `unpaid`
- **Score limits:** class score ≤ `assessmentWeight` (30 or 40); exam score ≤ 100 − weight; one decimal place allowed
- **Grade lock:** a term counts as locked when `gradesLocked` is true **and** there is no `override`
- **BECE grade** of a total (1 is best): ≥80 → 1, ≥70 → 2, ≥60 → 3, ≥55 → 4, ≥50 → 5, ≥45 → 6, ≥40 → 7, ≥35 → 8, else 9.
  The front end already calculates grades and class positions for report cards.

---

## 6. Endpoints the front end needs

Every route is under `/api`, takes JSON, and needs `Authorization: Bearer <token>` except login.
"Who" uses the permission names from `rbac.ts`, with the roles that hold them in brackets.
**Every write must add an audit event** (section 8).

### 6.1 Sign-in

| Method & path | Body → response | Who | Rules |
|---|---|---|---|
| `POST /auth/login` | `{ email, password }` → `{ access_token, user: { name, email, role, staffId? } }` | public | Case-insensitive email. Suspended accounts get `403` with a clear message. Rate-limit failures. |
| `GET /users/me` | → `{ name, email, role, staffId? }` | signed in | Already exists; add role and staffId. |

### 6.2 First load (recommended)

| Method & path | Response | Who |
|---|---|---|
| `GET /bootstrap` | An object shaped like `AppData` in `types.ts`, **filtered for the caller's role** (section 7) | signed in |

The pages all read from one `data` object, so the quickest way to connect is: call `/bootstrap`
after login, keep it in the store, and have each store action call the write endpoint below,
then update that one record locally. Later, if data grows, individual pages can switch to the
`GET` endpoints below.

### 6.3 School settings and terms

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /school` | | signed in | |
| `PATCH /school` | any `School` fields | `settings.edit` (proprietor, headteacher) | assessmentWeight must be 30 or 40; currentTerm must be a valid term. |
| `GET /terms` | | signed in | Returns `TermState[]`. |
| `PUT /terms/:term/lock` | `{ locked: boolean }` | `academic.lock.term` (headteacher) | Locking clears any override. Audit: `warning` when locking, `critical` when reopening. |
| `PUT /terms/:term/reports` | `{ approved: boolean }` | `academic.lock.term` (headteacher) | Publishes or unpublishes the term's report cards. |
| `POST /terms/:term/override` | `{ note }` | `term.override` (proprietor) | Note required. Sets `gradesLocked=false`, `reportsApproved=false`, `override={by, at, note}`. Audit `critical`, category `security`. |

### 6.4 Classes, subjects and teacher allocations

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /classes` | | signed in | Teachers get only their classes (section 7). |
| `PUT /classes/:id/form-teacher` | `{ teacherId: string \| null }` | `academic.assign.teachers` (headteacher) | `null` removes the form teacher. |
| `GET /subjects` | | signed in | Includes archived ones (`active: false`); they keep their history. |
| `POST /subjects` | `{ name, code, levels[], description? }` | `academic.manage.subjects` (proprietor, headteacher) | Trim the name and collapse spaces; upper-case the code; at least one level; name and code unique, case-insensitive → `409`. New subjects get `active: true`, `isDefault: false`. |
| `PATCH /subjects/:id` | any of `name, code, levels, description, active` | same | Same checks. Archive with `active: false`. **Never hard-delete.** |
| `GET /assignments` | | signed in | Teachers get only their own. |
| `PUT /assignments` | `{ classId, subjectId, staffId: string \| null }` | `academic.assign.teachers` (headteacher) | **One teacher per class + subject:** replaces any existing allocation; `null` clears it. |
| `DELETE /assignments/:id` | | same | |

> Note: the front end currently lets the Proprietor open the Allocations and Subjects pages
> too. Decide whether the Proprietor may edit allocations, and make `rbac.ts` and the server agree.

### 6.5 Students

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /students` | query: `classId?`, `status?`, `q?` | signed in | Scoped and masked by role (section 7). |
| `GET /students/:id` | | signed in | `404` if outside the caller's scope. |
| `POST /students` | `Student` without `id`, `studentId` | `student.manage` (headteacher, accountant) | Generate `studentId` (section 4). `guardianPhone` must match `^0\d{9}$` after removing spaces. First and last name trimmed. `dob` not in the future. |
| `PATCH /students/:id` | any `Student` fields except ids | same | Same checks. Use `status: 'inactive'` instead of deleting. |

### 6.6 Staff

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /staff` | | `staff.view` (proprietor, headteacher) | Teachers and accountants only need names (for allocations, receipts); don't send them phone or email. |
| `POST /staff` | `Staff` without `id`, `staffId` | `staff.manage` (headteacher) | Generate `staffId`. |
| `PATCH /staff/:id` | any `Staff` fields | same | |

### 6.7 Attendance

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /attendance` | query: `from`, `to`, `classId?` → `{ "2026-12-07": { "<studentId>": "present" } }` | `attendance.mark` (headteacher, teacher) + proprietor read-only | Teachers only see their classes. |
| `PUT /attendance/:date` | `{ marks: { [studentId]: "present" \| "late" \| "absent" } }` | `attendance.mark` (headteacher, teacher) | **Merge**, don't replace: upsert each student for that date and leave others alone. Date not in the future. Teachers may only mark students in their classes. |

### 6.8 Scores, marksheets and report cards

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /scores` | query: `classId`, `term`, `subjectId?` | headteacher; teacher (own allocations) | |
| `PUT /scores` | `Score[]` | `academic.edit.scores` (teacher) | Upsert on student + subject + term. Allowed only when (a) the teacher is allocated to that class + subject, (b) the term isn't locked, (c) the marksheet isn't `submitted` or `approved`. Enforce the score limits. Mirrors `canEditScores` in `rbac.ts`. |
| `GET /submissions` | query: `term?` | headteacher; teacher (own) | |
| `POST /submissions` | `{ classId, subjectId, term }` | `academic.submit.marks` (teacher) | Every active student in the class must have both scores. Sets `status: 'submitted'`, `submittedAt`, clears `note`/`reviewedAt`/`reviewedBy`. Creates the record if missing. |
| `POST /submissions/:id/review` | `{ status: 'approved' \| 'returned', note? }` | `academic.approve.reports` (headteacher) | Only `submitted` sheets. A return needs a note (the UI sends "Please review and resubmit." if left blank). Returned sheets become editable again. |
| `PUT /remarks` | `{ studentId, term, conduct, attitude, interest, comment }` | headteacher (Approvals page) | Upsert per student + term. |
| `POST /discipline` | `{ studentId, date, incident, action }` | `discipline.manage` (headteacher) | |
| `PUT /report-approvals` | `{ studentId, term, status: 'approved' \| 'returned' }` | `academic.approve.reports` (headteacher) | Upsert per student + term. |

Report cards (`/results/report/:id`) are built in the browser from scores, attendance, remarks and
approvals, so no extra endpoint is needed unless you want server-made PDFs later.

### 6.9 Fees and invoices

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /fee-structures` | | accountant, proprietor | |
| `PUT /fee-structures/:classId/:term` | `{ items: [{ id?, label, amount }] }` | `finance.manage.structure` (accountant) | At least one item; amounts ≥ 0. Also updates the matching invoices' `items` and `amount` (= sum). **See open question 2.** |
| `GET /invoices` | query: `status?` (`paid`, `partial`, `unpaid`, `overdue`, `owing`), `q?` | `finance.view.detailed` (accountant) and proprietor | Include calculated `paid`, `balance` and `status` to save the client work. |

### 6.10 Payments and receipts

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /payments` | | `finance.view.detailed` (accountant) | Full receipts. |
| `GET /payments/summary` | → `[{ method, count, total }]` (non-voided) | proprietor | The Proprietor sees totals by method only; individual receipts are masked. |
| `POST /payments` | `{ invoiceId, amount, method, reference, date }` | `finance.record.payment` (accountant) | `amount` > 0 and ≤ current balance. `reference` required unless method is `Cash`. `date` not in the future. `recordedBy` from the token. Run the balance check and insert in **one transaction** so two clerks can't overpay the same invoice. Return the saved payment and the new balance (the UI prints a receipt). |
| `POST /payments/:id/void` | `{ reason }` | `finance.void.receipt` (accountant) | Reason required. **Never delete**: set `voided=true`, `voidReason`. Audit `critical` (flagged for the Proprietor). |

### 6.11 Expenses and fee waivers

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /expenses` | | `finance.view.expenses` (accountant); proprietor sees totals | |
| `POST /expenses` | `{ date, category, vendor, description, amount, reference? }` | accountant | amount > 0; default reference `EXP-` + 6 digits. |
| `GET /waivers` | | accountant, proprietor | |
| `POST /waivers` | `{ studentId, invoiceId, amount, reason }` | `finance.request.waiver` (accountant) | Invoice must belong to the student; amount > 0 and ≤ balance. Starts `pending`. |
| `POST /waivers/:id/decision` | `{ status: 'approved' \| 'rejected' }` | `finance.approve.waiver` (proprietor) | Only `pending` requests. Approving **adds** the amount to `invoice.waiverAmount` (never changes `invoice.amount`), in the same transaction. Sets `decidedBy`, `decidedAt`. |

### 6.12 Staff sign-in accounts

| Method & path | Body | Who | Rules |
|---|---|---|---|
| `GET /accounts` | | `users.manage` (proprietor) | |
| `POST /accounts` | `{ name, email, role: 'headteacher' \| 'accountant' }` | same | Email unique. **See open question 3** (passwords and teacher accounts). |
| `PATCH /accounts/:id` | `{ status: 'active' \| 'suspended' }` | same | Suspended users can't log in, and their existing tokens should stop working. |

### 6.13 Audit log

| Method & path | Query | Who |
|---|---|---|
| `GET /audit` | `category?`, `q?`, `from?`, `to?`, paging | `audit.view` (proprietor) |

---

## 7. Who can see what (enforce on the server)

The front end hides things, but hiding is not security. The API must filter and mask data itself.

| | Proprietor | Headteacher | Teacher | Accountant |
|---|---|---|---|---|
| Students | all | all | **only classes they teach or are form teacher of** | all (for fees) |
| Guardian name, phone, address | yes | yes | **no, strip from responses and exports** | yes |
| Scores, attendance, remarks | read | read + approve | own classes/subjects | **no** |
| Fees on a student profile | yes | status only (`academic.view.fee-status`) | **no** | yes |
| Invoices / fee ledger | read | no | no | full |
| Individual receipts | **no, totals by method only** | no | no | full + void |
| Expenses | totals | no | no | full |
| Waivers | decide | no | no | request |
| Staff records | read | read + edit | no | no |
| Accounts, audit log, term override | yes | no | no | no |

Teacher scope (`classIdsFor` in `rbac.ts`): the classes in their subject allocations **plus** the
class where they are form teacher.

Page-level access (`canAccessRoute` in `rbac.ts`), for reference:
`/finance` accountant + proprietor · `/audit`, `/users` proprietor · `/approvals` headteacher ·
`/grades` teacher + headteacher · `/subjects`, `/allocations` proprietor + headteacher ·
`/attendance` teacher + headteacher + proprietor · `/staff`, `/settings` headteacher + proprietor ·
`/students`, `/dashboard` everyone.

---

## 8. Audit log

Every write adds an event `{ at, actor, action, target, detail, tone, category }`, with `actor`
taken from the token and written in the same transaction as the change. The action names the UI
already uses (keep them so the audit page reads well):

- **academic:** Student admitted · Student record updated · Staff member added · Staff record updated ·
  Scores saved · Marksheet submitted · Marksheet approved · Marksheet sent back · Grade entries locked ·
  Grade entries reopened · Reports published · Reports unpublished · Terminal remark saved ·
  Discipline log added · Report card approved · Report card returned · Subject created · Subject updated ·
  Subject archived · Subject restored · Form teacher assigned · Form teacher removed ·
  Subject teacher assigned · Subject teacher cleared · Subject teacher removed · School settings updated
- **finance:** Payment recorded · Receipt void requested (`critical`) · Expense recorded ·
  Waiver requested · Waiver approved · Waiver rejected · Fee structure updated
- **security:** Term lock override (`critical`) · Administrative account created ·
  Administrative account status changed (`critical`)

The exact wording for each is in `apps/web/src/lib/store.tsx`.

---

## 9. Connecting the front end (when the API is ready)

1. Replace the `login`/`logout` bodies in `store.tsx` with `POST /api/auth/login`, storing
   `access_token` (the axios client in `apps/web/src/lib/api.ts` already sends it and handles `401`).
2. On startup, if there is a token, load `GET /api/bootstrap` into `data` instead of `localStorage`.
3. Change each action in `store.tsx` to call its endpoint, then update `data` with the response.
   Keep the function names and arguments the same, and no page has to change.
4. Show server errors: actions that can fail (payments, subjects, scores) should surface the
   `message` from a `400`/`409` in the existing toasts or form errors.
5. Remove `DEMO_ACCOUNTS`, the demo login buttons on `/login`, and "Reset demo data" in Settings.

---

## 10. Open questions to settle with the school

1. **When are invoices created?** The UI only edits existing invoices. Decide whether invoices
   are generated for every active student at the start of each term from the class fee structure,
   and what happens for students admitted mid-term.
2. **Fee-structure changes:** the help text says changes affect *unpaid* invoices, but the
   prototype updates *every* invoice for that class and term. Pick one (recommended: only invoices
   with no payments) and update the help text to match.
3. **Sign-in accounts:** how do new users get their first password (temporary password, invite
   link, SMS)? Teachers don't have an "add account" screen yet: should adding a teacher in Staff
   also create a login?
4. **Proprietor and allocations:** may the Proprietor edit subjects and teacher allocations, or only view them?
5. **Password reset** for staff who forget their password.
6. **Backups and hosting:** where the database runs, and how often it is backed up.

---

## 11. Working together

- `git pull` before you start. Work on a branch (e.g. `backend-auth`) and open a pull request into `main`.
- Backend work stays in `apps/api/` and `prisma/`. If you need a front-end change (e.g. a new field),
  say so in the pull request so both sides agree on `types.ts`.
- Never commit `.env`, passwords or real student data.
