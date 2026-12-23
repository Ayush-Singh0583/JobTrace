
# JobTrace

A placement drive tracker that warns about drives at or above 8 LPA, with a DSA practice log next to it.

## Live demo

- **App:** https://jobtrace.ayushcodes.me
- **API:** https://jobtrace-api.onrender.com/api (health check: https://jobtrace-api.onrender.com/api/health)
- **Demo login:** username `demo` (or email `demo@jobtrace.local`), password `demo12345`

The API runs on a free Render server. After a quiet period it goes to sleep, so **the first request can take about a minute** while it wakes up. If the login seems stuck, wait a minute and try again.

The demo login exists only if `npm run seed:demo` was run against the live database. You can always create your own account with Register.

## The problem

Placement drives arrive by mail. Each one has its own deadline, test date and package, and they are easy to lose in an inbox.

My college has a rule: a student placed at **8 LPA or more cannot sit later drives**. So applying to a high-paying drive is not a small decision, and I want a warning before I do it.

On top of that, DSA practice is tracked nowhere. I do not know which topics I have solved enough of, or what to revise before a coding test.

JobTrace puts both in one place.

## Features

The app has two separate sections, switched from the header.

### Placements

- **Dashboard:** deadlines in the next 7 days, and how many drives are at each stage.
- **Campus drives:** the placement office publishes drives. The **Campus drives** page lists them (newest first) with the deadline, CTC, the 8 LPA badge and who can apply. **Track** adds one to your Drives. The office keeps the details up to date, so a change reaches everyone who tracks it ("Updated by placement office"), and a closed or cancelled drive is clearly marked. You own only the stage and your notes. **Untrack** removes only your entry. **Apply via placement office** (separate from Track) sends the office a copy of your **Profile** after you confirm exactly what is shared, and **Withdraw** takes it back until the deadline. See [Campus vs off-campus](#campus-vs-off-campus).
- **Profile:** a page for your name, USN, branch (picked from a list), phone, CGPA, 10th % and 12th % (the email comes from your account). It is private to you and checked in the browser and on the server. The placement office gets a copy only when you apply to a specific campus drive, after a dialog that lists exactly what is shared. See [Privacy: what is shared, and when](#privacy-what-is-shared-and-when).
- **Drives with stages:** add, edit and delete your own drives. Each drive moves through `interested → applied → test → interview → offer`, or `rejected`. Every row has a **Campus** or **Off-campus** tag, and the list can be filtered by stage and by source.
- **8 LPA warning and confirm:** a drive at or above 8 LPA shows a warning. Moving it to "applied" asks for confirmation first, and the server refuses the move without it.
- **Calendar:** a month view of every apply deadline and test date. Click a day to see what is on it, click an entry to open the drive.
- **Add to Google Calendar:** a link on the drive page and in the calendar's day list. It opens Google Calendar with the event filled in. No sign-in and no API.

### Practice

- **Overview** (like a study sheet's dashboard): tiles for Solved, Remaining, Complete (%), and Easy, Medium and Hard as "solved / total". A "By difficulty" table and a "By topic" table (Solved, Remaining, Total, % done, with a thin progress bar per topic), your 3 weakest topics, and your 5 most recent problems.
- **Problem log as a table:** Done (a real checkbox), #, Topic, Question (linked), Difficulty (green, yellow or red pill), Companies, Remarks, Edit and Delete. Ticking Done marks the problem solved with today's date; unticking puts it back on the to-do list. Filter by topic, level and status (todo, solved, attempted). The table shows 20 problems per page (the server sends only that page), with Previous, numbered pages and Next under it. On a phone the Companies and Remarks columns are hidden.
- **CSV import:** the "Import CSV" button on the Problems page reads a study-sheet CSV in the browser, shows how many problems it found, then adds them. Problems whose title is already in your log (any capital letters) are skipped, and a row with a mistake is reported without stopping the others. See [CSV import](#csv-import).
- **To-do list:** a problem can be `todo` (not started, no date). Only solved problems count in the stats and the weakest topics.
- **Weakest topics:** each solved problem scores easy 1, medium 2, hard 3 for its topic. The lowest scores are your weakest topics. Topics with nothing solved come first. Attempted problems earn no score.

### Also

- **Prep panel:** on a drive that has a coding test, the drive page shows the days left to the test and your 3 weakest topics.
- **Login:** register with a username, name, email and password. No two accounts can have the same username (capitals do not matter). You log in with the username, and **Log in with email instead** is there for people who prefer that. Each person sees only their own drives and problems. The token is kept in the browser, and the header shows your name and a Log out button.
- **Password reset without email:** scan a QR code once on your Profile page with an authenticator app (Microsoft Authenticator, Google Authenticator and so on). If you forget your password, the app's current 6-digit code lets you choose a new one. The phone and the server each work out the code by themselves, so nothing is sent. For a lost phone you get 8 backup codes to write down. See [Login and security](#login-and-security).
- **Your account:** on the Profile page you can change your password (every other device is logged out), change your email, or delete the account with everything in it. Each of these asks for your password again.
- **Protection against bots and floods:** a small automatic puzzle before login, register and reset, and limits on how many requests one address may send and how many wrong passwords one account may get. See [Login and security](#login-and-security).
- **Placement office (admin):** a separate admin login at `/admin` where the office makes campus drives (draft, publish, close, cancel, archive), sees counts only for who tracks them, reads the applicants who chose to apply (name, USN, branch, phone, email, CGPA, 10th %, 12th %), downloads them as a CSV (protected against spreadsheet formulas) and sees the export history. See [Admin](#admin).
- **Problem sets from the admin:** an admin can publish a set of questions (like a study sheet) to every account, and sees the progress while it runs. The questions appear in your Problems list as to-do items with a "From: (name of the set)" tag, and a Set filter shows only one set's problems. See [Admin](#admin).
- **Light and dark theme:** a toggle in the header. The new theme spreads out from the button as a ripple.

## Tech stack

| Part     | What                                                             |
| -------- | ---------------------------------------------------------------- |
| Client   | React 19, Vite 8, React Router 7, plain CSS with theme variables |
| Server   | Node.js, Express 5                                               |
| Database | MongoDB (Atlas or local) with Mongoose 9                         |
| Tests    | Jest and Supertest                                               |
| Lint     | oxlint, for the client and the server                            |
| Checks   | GitHub Actions: tests, lint and build after every push           |

The client has no UI library and no state library. The calendar grid is built by hand.

## Architecture

```
React (Vite)  ──HTTP, JSON──▶  Express REST API  ──Mongoose──▶  MongoDB
 localhost:5173                 localhost:5000/api
```

The React app only talks to the API (through `client/src/api/`). The API validates every request and is the only thing that touches the database.

### Folder layout

```
JobTrace/
├── client/
│   ├── public/           favicon.svg, theme.js (sets the theme before the first paint, so nothing flashes)
│   ├── vercel.json       sends every path to index.html, and the security headers of the pages
│   └── src/
│       ├── api/          one small function per API route (client.js does the fetch and errors)
│       ├── components/   reusable pieces (forms, lists, calendar grid, dialogs, theme toggle), admin/ for the office
│       ├── context/      who is logged in: one for students, one for admins
│       ├── hooks/        useDrive, useProblemPage (one page of the log), useAdminSet (a set and its progress),
│       │                 useDialog, useCreated, useTheme
│       ├── pages/        one file per screen, admin/ for the office
│       ├── utils/        pure helpers (form rules, dates, 8 LPA rule, calendar grid, Google Calendar link,
│       │                 CSV import, humanCheck.js, qrCode.js)
│       └── constants.js  stages, topics, levels, branches, the 8 LPA cap
├── .github/workflows/  checks.yml (tests, lint and build on GitHub)
├── server/
│   ├── src/
│   │   ├── config/       db connection, constants, syncIndexes.js (brings the indexes up to date)
│   │   ├── controllers/  students: auth, account (email, delete), profile, drive, campusDrive, problem, prep
│   │   │                 office: adminAuth, adminCampusDrive, applicant, adminSet, adminSetItem
│   │   │                 both: password (change, reset), otp (setting up the reset codes)
│   │   ├── middleware/   requireAuth, requireAdmin, requireHumanCheck, apiLimiter, authLimiter,
│   │   │                 accountLimiter, securityHeaders, notFound, errorHandler
│   │   ├── models/       User, Profile, Drive, Problem (students); Admin, CampusDrive, Application,
│   │   │                 ExportLog, ProblemSet (placement office); accountFields (what User and
│   │   │                 Admin share)
│   │   ├── routes/       one file per area, plus adminRoutes
│   │   ├── utils/        small helpers with one job each, for example prep.js (weakest topics),
│   │   │                 plainDate.js ("today" in India), capRule.js (the 8 LPA question),
│   │   │                 applyRules.js (who may apply), publishSet.js, accountLimit.js, csv.js (safe
│   │   │                 CSV cells), totp.js, backupCodes.js and secrets.js (reset codes),
│   │   │                 humanCheck.js (the puzzle), sendError.js (the one error shape)
│   │   ├── app.js        builds the Express app
│   │   └── server.js     connects to the database and starts listening
│   ├── scripts/      seedDemo.js and seedOffice.js (optional demo data), createAdmin.js,
│   │                 addUsernames.js, dbGuard.js
│   ├── data/         your own CSV files (git-ignored, see CSV import)
│   └── tests/
└── docs/screenshots/
```

### Models

**User**

| Field            | Rule                                                                                                     |
| ---------------- | -------------------------------------------------------------------------------------------------------- |
| `name`         | required, 2 to 60 characters                                                                             |
| `email`        | required, valid format, saved in lower case, unique                                                      |
| `passwordHash` | a bcrypt hash (10 rounds). The password itself is never stored, and the hash is never sent in a response |
| `username` | required, 3 to 30 letters, digits or underscores, unique (`Asha_Rao` and `asha_rao` count as the same). MongoDB's own `_id` stays the real key, because every drive and problem points at it |
| `passwordChangedAt` | set when the password is changed or reset. Tokens made before it stop working |
| `otpEnabled`, `otpSecret`, `otpPendingSecret`, `otpLastStep`, `otpTries`, `otpTriesResetAt` | the reset codes: on or off, the encrypted key, a new key waiting for its first code, the last code used, and the count of wrong tries |
| `otpBackupCodes`, `backupCodesLeft` | fingerprints of the unused backup codes, and how many are left. Of all these fields only `otpEnabled` and `backupCodesLeft` are ever sent in a response |

`Admin` has the same fields, in its own collection (the shared ones are in `models/accountFields.js`).

**Drive**

| Field                 | Rule                                                                                                                                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`              | required, the owner (set by the server from the login token)                                                                                                  |
| `company`, `role` | required, 2 to 80 characters (for off-campus drives; a tracked campus drive has none of its own). The pair must be unique for each user, and capitals do not matter ("google" = "Google") |
| `ctcLPA`            | optional, 0 to 100                                                                                                                                            |
| `stipendPerMonth`   | optional, 0 or more                                                                                                                                           |
| `applyDeadline`     | required date (off-campus drives)                                                                                                                             |
| `testDate`          | optional date                                                                                                                                                 |
| `source`            | `campus` (tracked from the placement office) or `offcampus` (your own), default `offcampus`. Drives saved before this field existed count as off-campus |
| `campusDrive`       | campus drives only: which `CampusDrive` this tracks. Unique for each user                                                                                   |
| `stage`             | one of the 6 stages, default `interested`                                                                                                                   |
| `hasCodingTest`     | true or false, default false                                                                                                                                  |
| `link`              | optional, starts with `http://` or `https://`                                                                                                             |
| `notes`             | optional, up to 500 characters                                                                                                                                |
| `isAboveCap`        | calculated, not stored: true when `ctcLPA` is 8 or more                                                                                                     |

**CampusDrive** (made by the placement office)

| Field                                                                                         | Rule                                                                                                             |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `company`, `role`                                                                         | required, 2 to 80 characters                                                                                     |
| `ctcLPA`, `stipendPerMonth`, `applyDeadline`, `testDate`, `hasCodingTest`, `link` | the same rules as a student's drive                                                                              |
| `description`                                                                               | optional, up to 2000 characters                                                                                  |
| `eligibility`                                                                               | `branches` (codes from the branch list, empty = every branch) and `minCgpa` (optional, 0 to 10)                         |
| `status`                                                                                    | `draft`, `published`, `closed` or `cancelled`, default `draft`. Students see only `published` drives |
| `publishedAt`, `isArchived`                                                               | set by the publish and archive actions                                                                           |

**Profile** (one per student, private to them)

| Field                                | Rule                                                                 |
| ------------------------------------ | -------------------------------------------------------------------- |
| `user`                             | required, unique: one profile per student                            |
| `fullName`                         | required, 2 to 80 characters                                         |
| `usn`                              | required, 6 to 20 letters and digits, saved in capitals, unique: two accounts cannot use the same one |
| `branch`                           | required, one code from the branch list, for example `ISE`          |
| `phone`                            | required, a 10-digit Indian mobile number (starts with 6, 7, 8 or 9) |
| `cgpa`                             | required, 0 to 10, at most 2 decimals                                |
| `tenthPercent`, `twelfthPercent` | required, 0 to 100, at most 2 decimals                               |

The email is not in the profile: it comes from the account. The same rules run in the browser (`client/src/utils/profileValidation.js`) and on the server.

**The branch list** (`BRANCHES`) is in `server/src/config/constants.js`: CSE, ISE, AIML, DS, ECE, EEE, ETE, EIE, ME, CIVIL, CHEM, BT, AERO, IEM and MCA. It is a fixed list because with free text "ISE" and "Info Sci" would not match. To add a branch, add it there and in `client/src/constants.js`. A client test fails when the two lists differ.

**Application** (a student applied to a campus drive through the office)

| Field                     | Rule                                                                                                                                                                                                           |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `user`, `campusDrive` | required. The pair is unique, so a student has one application per drive                                                                                                                                       |
| `profileSnapshot`       | a **copy** of the profile taken at the moment of applying: `fullName`, `usn`, `branch`, `phone`, `email`, `cgpa`, `tenthPercent`, `twelfthPercent`. Later profile edits do not change it |
| `appliedAt`             | when they applied (set again if they withdraw and apply again)                                                                                                                                                 |
| `status`                | `applied` or `withdrawn`. A withdrawn application is left out of everything the office sees                                                                                                                |

**ExportLog** (one row each time an admin downloads a drive's applicants as CSV)

| Field                      | Rule                                          |
| -------------------------- | --------------------------------------------- |
| `admin`, `campusDrive` | required: who downloaded, and for which drive |
| `rowCount`               | how many students were in the file            |
| `exportedAt`             | the time of the download                      |

**Problem**

| Field            | Rule                                                                                                                                                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `user`         | required, the owner (set by the server from the login token)                                                                                                                                                                                                       |
| `title`        | required, 2 to 120 characters                                                                                                                                                                                                                                      |
| `link`         | optional, starts with `http://` or `https://`                                                                                                                                                                                                                  |
| `topic`        | required, one of 20 topics (arrays, strings, hashing, two-pointers, sliding-window, stack-queue, linked-list, binary-search, recursion, trees, graphs, dp, greedy, heap, 2d-arrays, searching-sorting, backtracking, binary-search-trees, tries, bit-manipulation) |
| `level`        | required: easy, medium or hard                                                                                                                                                                                                                                     |
| `status`       | `solved`, `attempted` or `todo`, default `solved`                                                                                                                                                                                                          |
| `solvedOn`     | date, default today, cannot be in the future. Required unless the status is `todo`: a todo has no date, and the server removes the date when a problem goes back to todo                                                                                         |
| `number`       | optional whole number, 1 or more (the `#` in a study sheet)                                                                                                                                                                                                      |
| `companies`    | optional text, up to 300 characters                                                                                                                                                                                                                                |
| `notes`        | optional text, up to 500 characters (the sheet's "Remarks")                                                                                                                                                                                                        |
| `minutesTaken` | optional whole number, 1 to 300                                                                                                                                                                                                                                    |

### How the two sections stay separate

Drive code and problem code live in their own files and do not import each other:

- Drives: `models/Drive.js`, `controllers/driveController.js`, `routes/driveRoutes.js`
- Problems: `models/Problem.js`, `controllers/problemController.js`, `routes/problemRoutes.js`, `utils/prep.js`

Two files may use both. **`controllers/prepController.js`** (with `routes/prepRoutes.js`) is the bridge for "prep for a drive's coding test": it reads one drive and your solved problems. **`controllers/accountController.js`** deletes a whole account, so it has to know everything that belongs to a student.

`server/tests/separation.test.js` checks these import boundaries on the server. It reads the source files and fails if a drive file imports a problem file, a problem file imports a drive file, or any file other than these two (and `app.js`, which only wires routes) uses both. It is a check on imports, not proof of full isolation: the two sections still share the database, `config/constants.js`, the error middleware, and on the client the header and the prep panel.

## API

Base path: `/api`. Every route except `/health`, `/human-check`, `/auth/register`, `/auth/login` and `/auth/reset-password` needs the header `Authorization: Bearer <token>` and answers **401** without a good one. A drive or problem that belongs to someone else answers **404**, the same as one that does not exist. Errors always use the shape described under [Validation and error handling](#validation-and-error-handling).

| Method and path                              | What it does                                                                                                                                                                                                                                             | Success | Errors                                                                                                                                                                              |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`                              | Server and database status                                                                                                                                                                                                                               | 200     |                                                                                                                                                                                     |
| `GET /human-check` | A new puzzle: `{ puzzle, bits }`. Register, login and reset need its answer in the `X-Human-Check` header (see [Login and security](#login-and-security)) | 200 | |
| `POST /auth/register` | Create an account. Body: `{ username, name, email, password }` (password 8 to 72 characters). Answers `{ token, user }` | 201 | 400 validation or no puzzle answer, 409 username or email already used, 429 |
| `POST /auth/login` | Body: `{ username, password }`, or `{ email, password }`. Answers `{ token, user }`. An unknown account and a wrong password give the same message | 200 | 400 missing field or no puzzle answer, 401 wrong username, email or password, 429 too many wrong passwords |
| `POST /auth/otp/setup` | Start setting up reset codes. Body: `{ password }` (your current one). Answers `{ secret, link }`, only this once | 200 | 400 wrong password |
| `POST /auth/otp/confirm` | Body: `{ code }`, the first code from the app. Turns the codes on. Answers `{ otpEnabled, backupCodes }` with 8 backup codes, only this once | 200 | 400 wrong code or setup not started |
| `POST /auth/otp/backup-codes` | 8 new backup codes; the old ones stop working. Body: `{ password }`. Answers `{ backupCodes }` | 200 | 400 wrong password, or reset codes are off |
| `POST /auth/reset-password` | Body: `{ username, code, newPassword }` (or `email` in place of `username`). `code` is the 6 digits from the app or one backup code. Logs out every device | 200 | 400 with one message for every reason: unknown account, no codes set up, wrong or used code, too many tries |
| `POST /auth/change-password` | Body: `{ currentPassword, newPassword }`. Every older token stops working. Answers `{ token }`, the new one for this device | 200 | 400 wrong password, or the new one is too short or the same |
| `PUT /auth/email` | Body: `{ email, password }`. Answers `{ user }` | 200 | 400 validation or wrong password, 409 email already used |
| `POST /auth/delete-account` | Body: `{ password }`. Deletes the account with its profile, drives, problems and applications: all of it or nothing | 204 | 400 wrong password |
| `GET /auth/me`                             | The logged-in user: `{ user }`                                                                                                                                                                                                                         | 200     | 401                                                                                                                                                                                 |
| `GET /drives?stage=&source=`               | All your drives (campus and off-campus), earliest deadline first. Optional filters. A campus drive comes with the office's fields filled in, plus `campusStatus`, `officeUpdated`, `eligibility`                                                   | 200     | 400 unknown stage or source                                                                                                                                                         |
| `GET /campus-drives`                       | The drives the placement office published, newest first. Each has `tracked` (the id of your own entry, or `null`), `application` (`applied`, `withdrawn` or `null`) and `applyBlockedReason` (why you cannot apply right now, or `null`) | 200     |                                                                                                                                                                                     |
| `GET /profile`, `PUT /profile`           | Read your profile (`{ profile, email, isComplete }`, `profile` is `null` until saved) and save it (all 7 fields required) | 200     | 400 validation (a message for each field), 409 another account uses this USN |
| `POST /campus-drives/:id/apply`            | Apply via the placement office: saves the snapshot, tracks the drive and moves it to `applied` (a drive already further along stays where it is). Answers `{ application, drive }`                                                                   | 201     | 400 incomplete profile, deadline passed, drive not published (closed or cancelled), branch not allowed, CGPA below the minimum; 404 draft, archived or unknown; 409 already applied, or [8 LPA question](#the-8-lpa-question) |
| `POST /campus-drives/:id/withdraw`         | Take the application back. The stage goes from `applied` back to `interested`                                                                                                                                                                        | 200     | 400 deadline passed, 404 no application                                                                                                                                             |
| `POST /campus-drives/:id/track`            | Start tracking a published drive. Answers your own drive entry                                                                                                                                                                                           | 201     | 400 bad id, 404 not found, draft or archived, 409 already tracking, or the drive is closed or cancelled                                                                             |
| `GET /drives/upcoming?days=7`              | Drives still at `interested` with a deadline in the next N days                                                                                                                                                                                        | 200     | 400 bad `days`                                                                                                                                                                    |
| `GET /drives/:id`                          | One drive                                                                                                                                                                                                                                                | 200     | 400 bad id, 404 not found                                                                                                                                                           |
| `POST /drives`                             | Create your own (off-campus) drive | 201     | 400 validation or 300 drives reached, 409 same company and role exists, or [8 LPA question](#the-8-lpa-question) |
| `PUT /drives/:id`                          | Change a drive. For a tracked campus drive only `stage` and `notes` are used | 200     | 400 bad id or validation, 404, 409 (as for `POST /drives`) |
| `PATCH /drives/:id/stage`                  | Change only the stage. Body: `{ "stage": "applied" }` | 200     | 400 bad id or stage, 404, 409 [8 LPA question](#the-8-lpa-question) |
| `DELETE /drives/:id`                       | Delete a drive. For a campus drive this is "untrack": only your entry goes                                                                                                                                                                               | 204     | 400 bad id, 404                                                                                                                                                                     |
| `GET /drives/:id/prep`                     | Days to the test (`null` if no test date) and the 3 weakest topics. Served by `prepController`                                                                                                                                                       | 200     | 400 bad id, 404                                                                                                                                                                     |
| `GET /problems?topic=&level=&status=&set=` | All problems, newest solved first (todo problems last, then by `number`). All filters optional. `set` is a problem set id. A problem that came from a set has `source.setId.name`. With `page=1&limit=20` it answers one page: `{ items, total, page, pages }` (`limit` is 1 to 100) | 200     | 400 unknown topic, level or status, bad set id, `page` or `limit` |
| `GET /problems/sets`                       | The problem sets this user has problems from: `[{ _id, name }]` (fills the Set filter)                                                                                                                                                                 | 200     |                                                                                                                                                                                     |
| `GET /problems/stats`                      | Solved counts per topic and level, the weakest topics, and `all`: the totals of every problem whatever its status (total, per level, per topic)                                                                                                        | 200     |                                                                                                                                                                                     |
| `POST /problems`                           | Log a problem | 201     | 400 validation or 3000 problems reached |
| `POST /problems/import`                    | Import many problems. Body: `{ "rows": [ { title, topic, level, status, number, link, companies, notes } ] }`, 1 to 500 rows. Answers `{ added, skipped, errors: [{ row, message }] }`                                                               | 200     | 400 no rows, not an array, more than 500, or 3000 problems reached                                                                                                                                            |
| `PUT /problems/:id`                        | Change a problem                                                                                                                                                                                                                                         | 200     | 400 bad id or validation, 404                                                                                                                                                       |
| `PATCH /problems/:id/status`               | The Done checkbox. Body: `{ "status": "solved" }` (date becomes today, an already solved problem keeps its date) or `{ "status": "todo" }` (date removed)                                                                                            | 200     | 400 bad id or other status, 404                                                                                                                                                     |
| `DELETE /problems/:id`                     | Delete a problem                                                                                                                                                                                                                                         | 204     | 400 bad id, 404                                                                                                                                                                     |
| any other URL                                |                                                                                                                                                                                                                                                          |         | 404                                                                                                                                                                                 |

### The 8 LPA question

A student placed at 8 LPA or more cannot sit later drives, so the server asks before a drive at or above that goes **into** "applied". The first request gets a 409 with `details.confirmAboveCap`, and nothing is saved. After the student said yes, the page sends the same request again with `"confirmAboveCap": true`. It counts for `POST /drives`, `PUT /drives/:id`, `PATCH /drives/:id/stage` and `POST /campus-drives/:id/apply`. The rule itself is in `server/src/utils/capRule.js`.

### Dates

A deadline is a plain day (saved as midnight UTC) and never a moment. "Today" is the calendar day in **India**, wherever the server or the browser runs: Render's servers use UTC, where the day starts 5 and a half hours later. So a deadline closes at midnight in India, and a problem solved at 00:30 gets the right date. India has no summer time, so the rule is one line in `server/src/utils/plainDate.js`.

## Setup

You need:

- **Node.js 20.19 or newer** (Vite 8 needs it)
- A **MongoDB** database. A free MongoDB Atlas cluster works. You need two databases on it: one for the app and one for the tests (see [Tests](#tests)). A MongoDB on your own computer has to run as a "replica set", because applying to a campus drive is saved in one transaction: start it with `mongod --replSet rs0` and run `rs.initiate()` once in `mongosh`. Atlas already is one

Steps:

```bash
git clone https://github.com/Ayush-Singh0583/JobTrace.git JobTrace
cd JobTrace

# server
cd server
cp .env.example .env        # then open .env and fill in your values
npm install

# client
cd ../client
cp .env.example .env
npm install
```

What goes in `server/.env`:

| Variable             | Meaning                                                                                                                                                                          |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PORT`             | Port for the API. Default `5000`                                                                                                                                               |
| `MONGO_URI`        | Connection string for the app's database                                                                                                                                         |
| `MONGO_URI_TEST`   | Connection string for a **different** database, used only by the tests                                                                                                     |
| `CLIENT_ORIGIN`    | Where the React app runs, for CORS. Default `http://localhost:5173`                                                                                                            |
| `JWT_SECRET`       | A long random text that signs the login tokens. The server will not start without it. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_JWT_SECRET` | A second long random text that signs the **admin** tokens. It must be different from `JWT_SECRET`. The server will not start without it, or if the two are the same      |
| `OTP_SECRET_KEY` | A third long random text. It encrypts the reset-code keys in the database and protects the backup codes. The server will not start without it. Do not change it later: everybody would have to set up their codes again |

`client/.env` has one variable, `VITE_API_URL` (default `http://localhost:5000/api`).

**Use a separate database for local work.** Keep the live database (the one Render uses) and a local one apart, for example `placement_prep` for the live site and `placement_prep_dev` for your own testing, and point `MONGO_URI` in `server/.env` at the `_dev` one. The server prints the database it connected to when it starts (`MongoDB connected (database: "placement_prep_dev")`), so check that line. `seed:demo`, `seed:office`, `create:admin` and `add:usernames` only run on a name ending in `_dev` unless you add `--allow-live`.

`.env` files are git-ignored. Only the `.env.example` files are committed, and they contain placeholders.

**Optional: fill the app with demo data.** To see the app with something in it (this is how the screenshots were made):

```bash
cd server
npm run seed:demo
```

It creates a demo user and gives it all the demo data. **Demo login: username `demo` (or `demo@jobtrace.local`), password `demo12345`**. It adds 6 drives from made-up companies (such as "Acme Labs" and "Northwind Systems") and 20 practice problems (12 solved, 8 still on the to-do list), with dates counted from today. Running it again starts the demo user from scratch: it deletes the account `demo@jobtrace.local` with everything in it and makes it new. **Nobody else's data is touched.** As a safety net it **refuses to run unless the database name ends in `_dev`** (for example `placement_prep_dev`); to run it on another database on purpose, add `--allow-live`: `npm run seed:demo -- --allow-live`.

**Accounts made before usernames existed** can log in with their email. `npm run add:usernames` gives each of them a username made from the first part of the email (`asha.rao@...` becomes `asha_rao`) and prints every change.

To see the placement office with some data, run `npm run seed:office` (same safety rule: only on a database whose name ends in `_dev`). It makes 5 made-up students (usernames `asha`, `bhavya`, `chirag`, `divya` and `esha`, password in `server/scripts/seedOffice.js`) with complete profiles and 3 published campus drives (9 LPA, one with a coding test, one for ISE with a CGPA of at least 8.0), and some applications: one student applies and withdraws, one only tracks, two are refused by the eligibility rules. Running it again replaces only what it made.

## Run

Use two terminals.

```bash
# terminal 1
cd server
npm run dev
```

```bash
# terminal 2
cd client
npm run dev
```

Open **http://localhost:5173**. You land on the login page: create an account, or use the demo login above if you ran the seed.

To check that the API is up: `http://localhost:5000/api/health` should answer `{"status":"ok","db":"connected"}`.

Other commands: `npm run lint` in both folders and `npm run build` in `client`. The server uses the linter that is installed for the client, so run `npm install` in `client` first.

## CSV import

On the Problems page, **Import CSV** adds many problems from a study-sheet file. Keep your own files in `server/data/` (git-ignored through `server/data/*.csv`; the app never reads that folder, you pick the file in the browser).

The first row must be a header. These columns are read (their order does not matter), and **Topic, Question and Difficulty must be there**:

| Column         | Becomes                                                                                       |
| -------------- | --------------------------------------------------------------------------------------------- |
| `Done`       | `TRUE` gives status `solved` (date = the day of the import), anything else gives `todo` |
| `#`          | `number`                                                                                    |
| `Topic`      | `topic` (see below)                                                                         |
| `Question`   | `title`                                                                                     |
| `Difficulty` | `level`: Easy, Medium, Hard become easy, medium, hard                                       |
| `Link`       | `link`                                                                                      |
| `Companies`  | `companies`                                                                                 |
| `Remarks`    | `notes`                                                                                     |

Sheet topics: Arrays → arrays, Strings → strings, 2D Arrays → 2d-arrays, Searching & Sorting → searching-sorting, Backtracking → backtracking, Linked List → linked-list, Stacks & Queues → stack-queue, Greedy → greedy, Binary Trees → trees, Binary Search Trees → binary-search-trees, Heaps & Hashing → heap, Graphs → graphs, Tries → tries, DP → dp, Bit Manipulation → bit-manipulation.

How it works:

1. The browser reads the file with a small CSV parser (`client/src/utils/csv.js`, no library). It handles quoted fields, commas and line breaks inside quotes, `""` for a quote, and the byte order mark that Google Sheets and Excel add.
2. `client/src/utils/problemImport.js` maps the sheet's words to the app's words and shows a preview ("Found 80 problems: 18 solved, 62 to do").
3. You confirm, and the rows are sent to `POST /api/problems/import` as JSON (at most 500).
4. The server checks every row with the Problem model. A title that is already in your log (any capital letters) is skipped, also when it appears twice in the file. A row that breaks a rule is listed with its row number (1 is the first row under the header) and the other rows still go in.
5. The answer is shown: **added**, **skipped**, and the rows with errors.

Importing the same file twice is safe: the second time everything is skipped.

## Deploying

The API goes on Render (a Web Service) and the client on Vercel (a static site). The database stays on Atlas.

**Server on Render:** root directory `server`, build command `npm install`, start command `npm start` (it runs `node src/server.js`). Environment variables:

| Variable             | Value                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `NODE_ENV`         | `production`. This turns on `trust proxy`, for hosts that have one proxy in front |
| `MONGO_URI`        | the connection string of the app's database                                                                                                                                                      |
| `JWT_SECRET`       | a long random text                                                                                                                                                                               |
| `ADMIN_JWT_SECRET` | another long random text, different from `JWT_SECRET`                                                                                                                                          |
| `OTP_SECRET_KEY` | a third long random text. **Without it the server does not start** |
| `CLIENT_ORIGIN`    | the exact address of the Vercel app, for example `https://jobtrace.ayushcodes.me` (no slash at the end). The server allows one address only, so the app must be opened at exactly that address |

`PORT` is set by Render. In Atlas, allow Render to connect (Network Access).

The file `render.yaml` in the repository root describes this service (folder, commands, free plan, health check, variable names), so in Render you can choose **New, Blueprint** and pick the repository instead of filling in the form. It holds no secrets: Render asks for `MONGO_URI` and `CLIENT_ORIGIN` on its page and generates `JWT_SECRET`, `ADMIN_JWT_SECRET` and `OTP_SECRET_KEY` itself.

**Check the login limit after a deploy.** It has to count visitors, not Render's own proxies. Five requests from one computer must count down by one each time (`remaining=99`, `98`, `97`, `96`, `95`):

```bash
for i in 1 2 3 4 5; do curl -s -o /dev/null -D - -X POST <your-render-url>/api/auth/login | grep -i '^ratelimit:'; done
```

**Client on Vercel:** root directory `client`, framework Vite. Set `VITE_API_URL` to `<your-render-url>/api`. It is read when the app is built, so after changing it, deploy again. `client/vercel.json` sends every path to `index.html`, so refreshing on a page like `/drives` works (the routing is done in the browser). It also sends the security headers of the pages.

**If your API has another address, change it in `client/vercel.json` too.** The `Content-Security-Policy` there lists the only address the page may talk to (`connect-src`). With a different API address the browser blocks every request.

**Updating a database that already has data.** When the server starts, it brings the indexes up to date by itself. If old data breaks a new rule (two profiles with the same USN, or the drives "google" and "Google" of one student), it prints `WARNING: could not update the indexes of "profiles"` and still starts. Correct the double entries and restart, and the rule is on.

## Login and security

**Username first, email as the other option.** The login page asks for the username. The button under it switches the form to the email. Both lead to the same account, and the server gives the same answer for an unknown account and a wrong password, so nobody can use the page to find out who has an account.

**Password reset with time-based codes (TOTP).** No email or SMS is involved:

1. **Set it up once.** On the Profile page (an admin: the Security page) you type your password and get a QR code. You scan it with an authenticator app such as Microsoft or Google Authenticator and type the first code, which proves that it works. The QR code holds the key that the phone and the server share. The same key is shown under it for typing by hand. Both are shown only this once.
2. **Both sides calculate.** From then on the phone and the server each work out the same 6 digits from that key and the current time (RFC 6238, a new code every 30 seconds). The key never travels again.
3. **Forgot the password?** On the reset page you type your username (or email), the current code and a new password. Every device is logged out.
4. **Lost the phone?** When you turn the codes on, you also get 8 backup codes like `K7QFA-2MXPD` to write down. Each one can be typed in place of the 6 digits, once. The server shows them a single time and keeps only fingerprints (HMAC-SHA-256), so nobody can read them from the database. You can make 8 new ones at any time, and the old ones stop working.

**The QR code is drawn by our own code** (`client/src/utils/qrCode.js`), without a library and without a QR website, so the key is not sent anywhere. It makes one size only (41 x 41 squares, up to 134 characters), which is enough for this link and keeps the code short. The entry in the app is called `asha@JobTrace`, or `asha@JobTrace-Admin` for an admin, because Microsoft Authenticator is known to [replace an entry that has the same name](https://www.itpro.com/security/a-microsoft-authenticator-flaw-is-bricking-accounts-heres-what-you-need-to-know) when you scan a QR code.

A code works once. It is also accepted one step (30 seconds) early or late, because clocks differ a little. After 5 wrong codes (from the app or backup codes) an account has to wait up to an hour. The key is stored encrypted (AES-256-GCM) with `OTP_SECRET_KEY`, so a copy of the database alone is not enough to make codes.

**Changing the password, the email, or deleting the account** asks for the current password again, so a laptop somebody left open is not enough. A new password makes every older token stop working, and the device that made the change gets a new one. Deleting removes the account, profile, drives, problems and applications in one transaction, so never only a part of it.

**Against bots and floods:**

- **A puzzle before login, register and reset.** The browser gets a puzzle and has to find a number that makes a SHA-256 hash start with 15 zero bits. That is about 33,000 tries, usually well under a second on a laptop, and nothing to click. The server checks it with one hash. A script that sends thousands of logins has to do that work thousands of times. Each puzzle works once, for 5 minutes. There is no outside service and no tracking.
- **Wrong passwords per account.** 10 in 15 minutes, counted from all addresses together. A right password does not count. This is what stops somebody who guesses one person's password from many computers.
- **Limits per visitor.** In 15 minutes 100 tries for login, for reset and for each of the other account routes, and 30 new accounts. In one minute 300 requests for the whole API. These numbers are high because a whole campus can share one address. On Render the visitor's address is read from the header that Cloudflare sets (`utils/visitorKey.js`).
- **Small requests only.** A request may hold 100 kB, and 1 MB only on the two routes that receive a whole sheet.
- **A limit per account.** At most 300 drives and 3000 problems, so a script cannot fill the database. Problems from a published set are never refused.

**Security headers.** The API answers with headers that switch off everything a page could do with an answer, and tell the browser to use https only and to keep no copy (`server/src/middleware/securityHeaders.js`). The pages get their own from `client/vercel.json`: scripts, styles and requests only from the addresses listed there, and no other site can show the app in a frame. So if somebody did manage to get a script into a page, the browser refuses to run it, and requests to other addresses are blocked too. It is a second wall and not a replacement for safe code.

**What this does not do.** Code inside the app cannot stop a real DDoS (thousands of computers at the same time), because by then the requests have already reached the server. That has to happen in front of it. Render does this for every web service, using Cloudflare, without any setup ([Render: DDoS protection](https://render.com/docs/ddos-protection)). The parts above are for what comes through one request at a time: password guessing, fake accounts and simple scripts.

## Admin

The admin panel is the **placement office**. It has a sidebar with **Overview** (totals: students, published drives, problem sets, applications), **Campus drives**, **Problem sets** and **Security** (the admin's own password and reset codes). Admins and students are completely separate: different collection, different login, different token, different pages.

**Privacy.** An admin never sees a student's drives, stages, notes or problems. The office sees counts (for example "12 students track this drive, 3 at Applied"). The **only** personal data it can see is the profile snapshot a student chose to share by applying to a specific campus drive (see [Privacy: what is shared, and when](#privacy-what-is-shared-and-when)). There is no admin route that lists students, profiles or a student's drives.

**Making an admin.** There is no sign-up page and no API route for it. Admins are made only from the server's terminal:

```bash
cd server
npm run create:admin -- --username your_name --email you@example.com --name "Your Name"
```

It asks for the password twice (typed hidden, 8 to 72 characters), stores only a bcrypt hash, and refuses a username or email that already exists. Like `seed:demo`, it **refuses to run unless the database name ends in `_dev`**. To make an admin in the live database, add `--allow-live` (`npm run create:admin -- --allow-live --username ... --email ... --name ...`) and check the database name it prints. Then open `/admin` in the client (for example `http://localhost:5173/admin`) and log in with the username or the email.

**How the two logins are kept apart:**

- Admins live in their own `admins` collection. A token is signed with `ADMIN_JWT_SECRET` (not `JWT_SECRET`) and carries `aud: "admin"`; it lasts 1 day. A user token has no `aud`, and the user check rejects any token that has one.
- `/api/admin/*` is guarded by `requireAdmin`, which accepts admin tokens only. Every other private route is guarded by `requireAuth`, which accepts user tokens only. A user token on an admin route and an admin token on a user route both answer 401.
- Admin login has its own count for the limits (the same numbers as for students) and the same message for an unknown account and a wrong password. It needs the puzzle too. Admins change and reset a password the same way as users, with their own codes. An admin account can only be made or removed from the terminal.
- In the browser the admin token has its own key in localStorage (`jobtrace-admin-token`). A 401 on an admin call clears only that token and goes to `/admin/login`; a user on `/admin` is sent to `/admin/login`, and an admin token on a user page is not a login, so it goes to `/login`.
- Admins see counts only: totals of users, sets and published sets, and per-set numbers. There is no route that lists users or their problems.

### Campus vs off-campus

- **Campus drive:** made by the office in **Campus drives**. It starts as a **draft** (students cannot see it). **Publish** makes it visible; **Close** (applications are over) or **Cancel** (called off) end it; an ended drive can then be **archived** (hidden from the office's normal list). A published drive is never deleted, because students may be tracking it: only a draft can be deleted. A published drive can still be edited, a closed or cancelled one cannot.
- **Track:** a student's **Track** button creates their own drive entry with `source: "campus"` and a `campusDrive` pointer (one per student and campus drive). The entry stores only the student's part: the stage (starts at `interested`) and notes. The official fields (company, role, CTC, stipend, deadline, test date, coding test, link, description, eligibility) are read from the campus drive each time (`populate`), so an office change reaches every tracker at once. The server ignores any attempt to change official fields, `source` or `campusDrive` from the student's side. **Untrack** (the delete button) removes only that student's entry.
- **Applying through the office** is a separate button from Track. Before anything is sent, the student sees a dialog listing exactly the 8 fields that will be shared (name, USN, branch, phone, email, CGPA, 10th %, 12th %), and the 8 LPA warning when it applies. On confirm the server saves an `Application` with a **copy** of the profile, tracks the drive if it is not tracked yet, and sets the stage to `applied`. The server refuses (with a plain message) when: the profile is incomplete, the deadline has passed (the deadline day itself is still open), the drive is not published (closed, cancelled, draft, archived), the branch is not in the drive's list, or the CGPA is below the minimum. Applying twice is a 409. The application, the tracked drive and its stage are saved in one transaction: all of it or nothing. The Campus drives page shows the same reason under the disabled button.
- **Withdraw** works until the deadline passes. The application is marked `withdrawn`, the office no longer sees it (it is not in the applicants list or the application counts), and the stage goes back to `interested`. The student can apply again, with a fresh copy of their profile.
- **What the office receives:** the office reads applicants from `GET /api/admin/campus-drives/:id/applicants`: the snapshot fields and the time applied, in the order they applied. No user id, and nothing from the student's drives, notes or problems. A student who only tracks a drive, or who edits their profile after applying, changes nothing the office has.
- **Applicants and CSV export.** The office's drive page has an **Applicants** table (name, USN, branch, phone, email, CGPA, 10th %, 12th %, applied at; the order they applied) and a **Download CSV** button. The CSV has those same 9 columns and exactly the same people as the table (withdrawn students are not in either). Every download is first written to the **export log** (which admin, which drive, when, how many students); if the log cannot be saved, no file is sent. The drive page shows the **Export history** (time, admin name, number of students).
- **CSV formula protection.** A spreadsheet runs a cell that starts with `=`, `+`, `-`, `@`, a tab or a carriage return as a formula, so a student could save a name like `=HYPERLINK(...)` that runs on the office's computer. Any such cell is written with a `'` in front (`'=1+1`), which the spreadsheet shows as plain text. Cells with a comma, a quote or a line break are wrapped in quotes, and the file starts with a UTF-8 marker so Excel reads accents correctly. The file name is built from letters, digits and dashes only.
- **Off-campus drive:** what the student adds with the existing form. `source: "offcampus"`, fully editable. Both kinds appear in the Drives list (tag and source filter), the dashboard, the upcoming list, the calendar and the test-prep panel. The 8 LPA confirm works for both. A cancelled or closed campus drive is left out of the upcoming list.
- **Office stats for one drive** are counts only: students tracking, the number at each stage, and applications.

### Privacy: what is shared, and when

- **Nothing is shared by having an account.** A student's profile, drives, stages, notes and problems are private to them. The admin side has no route that lists students, profiles or a student's drives, and an admin token is refused on every student route (and the other way round).
- **Tracking shares nothing.** The office only gets a count ("12 students track this drive").
- **Applying shares one copy.** When a student presses **Apply via placement office** and confirms the dialog, a **snapshot** of 8 fields (name, USN, branch, phone, email, CGPA, 10th %, 12th %) is saved with that application. The office can read it only for that drive. Later edits to the profile do not change it.
- **Withdrawing takes it back** until the deadline: the application leaves the office's list, counts and CSV exports. (A file that was already downloaded stays downloaded, which is why every export is logged.)
- **The office never sees** which students only track a drive, their stages, notes or practice problems.

**Problem sets.** A set has a name, a description, a list of questions (title, topic, level, and optionally #, link, companies, remarks), a Published flag and an "auto-assign to new users" flag. In `/admin` you can make a set from a CSV file (same sheet columns as the user import; the Done column is ignored; a preview shows what was found and which rows cannot be used), edit its details, add, edit and remove questions, publish, unpublish, and delete it. A set can only be deleted when it is not published.

**Publishing runs in the background.** With many users it takes longer than a request may take. So the server answers at once with **202** and the set, and does the work afterwards, 200 users at a time. The progress is saved on the set (`publishJob`: status, users done, added, skipped), and the page asks for it every 2 seconds. While it runs, a second publish and an unpublish get a 409. If the server stops in the middle, the next start finishes the job, and nobody gets a problem twice.

**What publishing does.** For every user it creates a `todo` problem for each question, with `source: { setId, itemId }` so the app knows where it came from. Rules:

- A user who already has a problem with the same title (capitals ignored) is skipped for that question. At the end the page shows how many users it reached, how many problems were added and how many were skipped.
- A unique index on user + `source.itemId` makes it safe to publish again: nothing is added twice. Publishing again after adding questions gives users only the new ones, and never changes a problem the user already has (their solved status, date and notes stay).
- A user who **deleted** a copy gets it back on the next publish, because the app cannot tell "deleted" from "never received".
- With "auto-assign to new users" on, a published set is also given to every new account when it registers. If this fails, the registration still works.
- Unpublishing stops new accounts from getting the set. Users keep what they have.

**Editing a question later does not change what users already received.** Each user's copy is their own problem. Changing, adding or removing a question in the set only affects users on the next "Publish again", and only by adding what they do not have yet.

**Statistics (counts only).** For one set: how many users have it, the average percent solved (each user's solved copies divided by the copies they hold from this set), and the 5 most and least solved questions with how many users solved each. Nothing names a user.

**Admin routes** (all under `/api/admin`, all need the admin token except login and reset):

| Method and path                                                            | What it does                                                                                                                                                                                                          |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/login` | `{ username, password }` or `{ email, password }` gives `{ token, admin }`. 401 for a wrong username, email or password, 429 when limited |
| `POST /auth/change-password`, `/auth/otp/setup`, `/auth/otp/confirm`, `/auth/otp/backup-codes`, `/auth/reset-password` | Password and reset codes, the same as for users (the reset needs no token) |
| `GET /auth/me`                                                           | The logged-in admin                                                                                                                                                                                                   |
| `GET /overview`                                                          | `{ students, publishedDrives, problemSets, applications }`                                                                                                                                                          |
| `GET /campus-drives?archived=`                                           | Campus drives, newest first, each with `studentsTracking`. Archived ones only with `archived=true`                                                                                                                |
| `POST /campus-drives`                                                    | Make a drive (always a draft). 400 for rule errors                                                                                                                                                                    |
| `GET`, `PUT`, `DELETE /campus-drives/:id`                            | View; change (draft or published only, 409 otherwise); delete (drafts only, 409 otherwise)                                                                                                                            |
| `POST /campus-drives/:id/publish`, `/close`, `/cancel`, `/archive` | Change the status. 409 when the drive is not in the right status (publish: draft; close and cancel: published; archive: closed or cancelled)                                                                          |
| `GET /campus-drives/:id/stats`                                           | Counts only: `{ studentsTracking, byStage, applications }`. `applications` leaves out withdrawn ones                                                                                                              |
| `GET /campus-drives/:id/export`                                          | The applicants as a CSV file (`text/csv`, a download). Written to the export log first. 404 unknown drive, 400 bad id                                                                                               |
| `GET /campus-drives/:id/exports`                                         | Export history, newest first: `{ exportedAt, rowCount, adminName }` (at most 50)                                                                                                                                    |
| `GET /campus-drives/:id/applicants`                                      | The students who applied (not the withdrawn ones): `fullName`, `usn`, `branch`, `phone`, `email`, `cgpa`, `tenthPercent`, `twelfthPercent`, `appliedAt`. The only personal data the office can read |
| `GET /sets`, `POST /sets`                                              | List sets (with `itemCount`). Create from `{ name, description, autoAssignNewUsers, items }`; answers `{ set, errors: [{ row, message }] }` and leaves out bad rows. 409 if the name exists                     |
| `GET /sets/:id`, `PUT /sets/:id`, `DELETE /sets/:id`                 | View (with `usersTotal` and `publishJob`), change name, description or auto-assign, delete (409 if still published) |
| `POST /sets/:id/items`, `PUT` and `DELETE /sets/:id/items/:itemId`   | Add, change, remove a question (409 for a repeated title)                                                                                                                                                             |
| `POST /sets/:id/publish`, `POST /sets/:id/unpublish`                   | Publish in the background (202 `{ set }`, then read `publishJob` from `GET /sets/:id`; 400 for an empty set) or unpublish. Both 409 while a publish is running |
| `GET /sets/:id/stats`                                                    | `{ usersAssigned, averageSolvedPercent, mostSolved, leastSolved }`                                                                                                                                                  |

## Tests

```bash
cd server
npm test
```

23 test suites, 267 tests. Every test registers a fresh user and logs in first. They run against a real MongoDB database, one test file at a time. On Atlas that takes several minutes, because every step travels over the internet; with a MongoDB on your own computer it is done in seconds. (Node prints one `ExperimentalWarning` about VM Modules. It is harmless.)

| Suite                       | What it covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `adminAuth.test.js`       | admin login (no hash in the answer, `aud` claim), login by username or email, the same 401 for an unknown account and a wrong password, `/me`, no admin register route, a user token is refused on admin routes and an admin token on user routes, forged and wrong-audience tokens, every admin route answers 401 without a token                                                                                                                                                                                                                                                                                                     |
| `applicantExport.test.js` | the CSV helper (formula characters, quotes, commas, line breaks), the export (header and rows match the table, `=1+1` and `@SUM` are escaped, withdrawn and tracking-only students are left out, only the 9 columns, empty drive, unknown drive, safe file name), the export history (every download logged with admin, drive, time and count, per drive, newest first, no file when the log cannot be saved) and access (a student token is refused, an admin token cannot read any student route, no admin route lists students)                                                                    |
| `applications.test.js` | the profile (every rule, edges, own profile only, email from the account), applying (snapshot, tracks and moves to applied, a drive further along is not moved back, twice is 409 even for two clicks at once, incomplete profile, deadline, CGPA and branch, closed, cancelled, draft and archived drives, the reasons shown in the list), when saving one part fails nothing is saved, withdrawing (off the office's list and counts, stage back, not after the deadline, apply again with a new copy) and privacy (the applicants list holds only snapshot fields and does not follow later profile edits; user and admin tokens cannot cross over) |
| `campusDrives.test.js`    | making and running a campus drive (rules, draft, publish, close, cancel, archive, delete only drafts), the student list and Track (twice does not duplicate, a student cannot change official fields, office changes and closing reach trackers, untrack removes only your entry, off-campus drives and the source filter, old drives without a source, MongoDB commands in a request are ignored, a request without a body), and privacy (the stats hold no ids, names or notes; no admin route lists students; user and admin tokens cannot cross over)                                                                                                                      |
| `problemSets.test.js` | create a set (bad rows reported by row number, duplicate name 409), item add, edit and remove, publish (todo problems with `source`, publishing twice adds nothing, republish adds only new items, user progress survives, same-title skip; the answer comes at once, no second publish while one runs, progress every 200 users, a job cut off by a restart is finished, a failed one says so and can be repeated), auto-assign for new accounts, unpublish, delete only when unpublished, counts-only statistics, the user side (set name, `/problems/sets`, `?set=` filter, `source` cannot be forged) |
| `dbGuard.test.js`         | the rule that stops `seed:demo` and `create:admin` from running on a database whose name does not end in `_dev` (name read from the connection string, refused without `--allow-live`, allowed with it). It never connects to a database                                                                                                                                                                                                                                                                                                                                                          |
| `seedDemo.test.js` | running the demo seed twice gives one fresh demo user and leaves everybody else's data alone |
| `rateLimit.test.js` | a limiter built with a limit of 2 answers the 3rd request with 429 in our error shape; the normal limiter is switched off when `NODE_ENV` is "test" so the other tests can log in freely; wrong passwords are counted per account, whatever the address and however the name is typed, and right ones are not; on Render the count follows the visitor and not the proxies, and a faked address is ignored anywhere else; `trust proxy` is on only in production |
| `passwordReset.test.js` | the codes match the official RFC 6238 examples, work one step early or late but not twice, the key is encrypted; setting up needs the password and a correct first code; the name in the app is different for a student and an admin, and the link always fits in the QR code; a reset changes the password and logs out every device, works by username or email, gives one answer for every failure, stops after 5 wrong tries even when they come all at once; backup codes (8 different ones, only fingerprints in the database, each works once, new ones replace the old, a wrong one counts as a try); admins have their own codes |
| `humanCheck.test.js` | the puzzle: a solved one is accepted once, and a wrong, changed, used or expired one is refused; login, register and reset ask for it |
| `auth.test.js`            | register (valid, lower-cased email, each validation message, duplicate email or username 409 (also in other capitals and for two requests at once), no password hash in any response), login by username or email (an unknown account and a wrong password give the same 401), `/me`, every private route answers 401 without a token, and user A cannot read, edit or delete user B's drives or problems (404), including the stats, the import and the prep route                                                                                                                                                                                                                                           |
| `account.test.js` | changing the password (needs the current one, logs out every other device, admins too), changing the email (needs the password, valid and free), deleting the account (everything of this student and nothing of anybody else; when one part fails, nothing is deleted) |
| `capRule.test.js` | the 8 LPA question: moving, adding, editing and applying need `confirmAboveCap: true`, nothing is saved without it, no question below the cap or when the drive is already applied, a mistake in the form is reported first |
| `dataRules.test.js` | branches only from the list, one account per USN (also for two requests at once), "google" counts as "Google", at most 300 drives and 3000 problems, searches use an index, old indexes are replaced when the server starts, and old data that breaks a new rule does not stop it |
| `dates.test.js` | "today" is the day in India: checked at fixed moments just before and after midnight, for deadlines, for the days left and for the date of a solved problem |
| `securityHeaders.test.js` | every answer has the security headers, errors too |
| `drives.test.js`          | health check, create and validation, duplicate (409), bad and unknown ids, update validators, stage change, delete, the upcoming list, the 8 LPA flag, the unknown-route 404                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `problems.test.js` | create and every validation rule (including a plain date for today and tomorrow), empty optional fields, list order and filters, the list page by page (nothing twice, nothing missing), update, delete, the stats; todo problems (no date), `number`, `companies` and `notes`, the status filter, the Done route (`PATCH /problems/:id/status`), and the stats totals that include todo |
| `import.test.js`          | the import route: valid rows, a bad topic or other broken rules reported by row, duplicates skipped (any capital letters, also inside one upload, also when imported twice), 0 and more than 500 rows rejected, 500 rows accepted                                                                                                                                                                                                                                                                                                                                                                         |
| `weakestTopics.test.js`   | the scoring and ordering of weakest topics, ties, ignored attempted problems (pure functions, no database)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `prep.test.js`            | the prep route: days to test, no test date, past test date, weakest topics changing, bad and unknown ids                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `separation.test.js`      | the server import boundaries between drive code and problem code                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `separationData.test.js`  | with real data: deleting a drive leaves every problem untouched                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

The client has 91 tests of its own. They stand next to the file they test:

- **Rules and helpers:** the CSV parser and the sheet mapping, the rules of every form (login, reset codes, profile, drive, campus drive, problem, question), the page numbers, the puzzle, the QR code (square for square the same picture as another QR program draws), and "today in India" at fixed moments around midnight.
- **The same lists on both sides:** the stages, topics, levels, branches and the 8 LPA cap in `client/src/constants.js` are compared with the server's.
- **Requests:** what is really sent, for example `confirmAboveCap` only after a yes, and the new token after a password change.
- **Components:** Vite loads the JSX and React turns it into HTML text, which the test reads (`client/src/componentTest.js`). So a component can be tested without a browser. The applicants table, for example, never shows a field that is not in the agreed list.

They use Node's built-in test runner, so no extra library:

```bash
cd client
npm test
```

**The test database is protected.** The tests delete data and drop the whole database when they finish, so they must never touch your real one. Before connecting, `tests/testDb.js` checks `MONGO_URI_TEST` and stops with a clear message if:

- `MONGO_URI_TEST` is missing,
- it is the same as `MONGO_URI`, or
- it uses the same database name as `MONGO_URI`.

Nothing is touched in those cases.

**Checks on GitHub.** `.github/workflows/checks.yml` runs all of this after every push: the server tests on a throwaway MongoDB inside GitHub's own machine, the client tests, the lint of both and the build of the client. It needs no secrets and never sees a real database. The result is on the **Actions** tab and next to each commit.

## Screenshots

Every name, number and company in the pictures is made up.

|                                            |                                                                         |
| ------------------------------------------ | ----------------------------------------------------------------------- |
| **Students**                               |                                                                         |
| Login: username first, email as an option  | ![Login](docs/screenshots/login.png)                                    |
| Dashboard                                  | ![Dashboard](docs/screenshots/dashboard.png)                            |
| Campus drives: track, apply, withdraw      | ![Campus drives](docs/screenshots/campus-drives.png)                    |
| What is shared, before it is sent          | ![What is shared, before it is sent](docs/screenshots/share-dialog.png) |
| My drives                                  | ![My drives](docs/screenshots/drives.png)                               |
| Calendar                                   | ![Calendar](docs/screenshots/calendar.png)                              |
| Drive page with prep panel                 | ![Drive page with prep panel](docs/screenshots/drive-prep.png)          |
| Your account: password, email, reset codes | ![Your account](docs/screenshots/account.png)                           |
| Practice overview                          | ![Practice overview](docs/screenshots/practice-overview.png)            |
| Practice by topic                          | ![Practice by topic](docs/screenshots/practice-topics.png)              |
| Problem log                                | ![Problem log](docs/screenshots/problems.png)                           |
| Dark theme                                 | ![Dark theme](docs/screenshots/dark-theme.png)                          |
| On a phone                                 | ![On a phone](docs/screenshots/phone.png)                               |
| **Placement office**                       |                                                                         |
| A campus drive: counts and applicants      | ![A campus drive](docs/screenshots/office-drive.png)                    |
| A problem set after publishing             | ![A problem set after publishing](docs/screenshots/office-set.png)      |

## AI development experience: Code0

I used the Code0 extension in VS Code for five tasks: two reviews, the first server tests, the theme, and the fixes from the second review. Tasks 2 and 3 were planned work, so they also left a note in [`.code0/tasks`](.code0/tasks) and a Code-Zero line in four commits.

### Task 1: Review of the drive pages

**Task:** The drive list and the add/edit form were built. I asked Code0 to compare them with my plan, without changing any file, and to list bugs and missing loading, error and empty states.

**How Code0 helped:** It read the pages and the API code, ran the linter, and tried the drive model in Node without a database. The loading, error and empty states were all there. It found six problems, the most serious first:

1. The form let a drive at 8 LPA or more go to "applied" without asking.
2. An answer from the server that is not JSON gave a blank page.
3. The edit page of a deleted drive offered only "Try again", which cannot help.
4. The "already exists" message is at the top of the form, far from the Save button on a phone.
5. Number input like "1e" was saved as empty.
6. Deleting a drive that was already gone left its row on the page.

It also pointed out that the server did not check the 8 LPA rule either.

**What I verified:** I went through the findings and checked what was missing. Five of them went into the next step. Number 4 stayed as it was: the message can still be read.

**Outcome:** Those five are fixed. The form asks before a drive at 8 LPA or more goes to "applied", an answer that is not JSON shows "Unexpected response from the server", a dead link offers "Back to drives", "1e" shows an error under the field, and the row of a deleted drive goes away. The missing check on the server was written down as a known limitation.

### Task 2: The first server tests

**Task:** Add server tests with Jest and Supertest. I gave Code0 a list of 12 tests and one safety rule: the tests may only use a separate test database, so they can never delete my real data.

**How Code0 helped:** It wrote a plan. After I approved it, it built the safety check (`tests/testDb.js`), the Jest settings and the 12 tests (`tests/drives.test.js`), and ran them. One safety rule was its own idea: the tests also stop when both addresses use the same database name and differ only in their options.

**What I verified:** One run was shown as failed. I checked it and confirmed that this was expected: it was started without a separate test database on purpose, and the safety check stopped it before anything was touched. I also went through what the tests did not cover yet: the client, a successful `PUT` and the `?stage=` filter.

**Outcome:** All 12 tests passed and found no bug in the app. Every test file that needs a database still goes through this safety check.

### Task 3: Light and dark theme

**Task:** Restyle the client in beige and brown, with a light and a dark mode, a sun/moon button in the header, and a ripple when switching. I gave Code0 the exact colours and one rule: text needs a contrast of at least 4.5:1 (WCAG AA).

**How Code0 helped:** Again it wrote a plan first. Then it moved all colours into variables in `index.css`, added a small script that sets the theme before the page is painted (so nothing flashes), the `useTheme` hook and the `ThemeToggle` button, and restyled the dashboard cards. The ripple uses the browser's View Transitions API. Without that API, or when the user prefers reduced motion, the theme switches at once. One change was its own idea: the test and interview badges became purple, because amber looked too much like the 8 LPA warning.

**What I verified:** I approved the plan before any file was changed, and kept the purple badges. Code0 also listed what it had not checked, because it had not opened a browser: the button, the saved choice, the flash and the ripple.

**Outcome:** Its contrast check passed for 16 pairs of colours in both modes. What it had left open works in Chrome: the button switches both ways with the ripple, the choice is still there after a refresh, a first visit follows the system setting, and nothing flashes. The ripple also runs in Firefox.

### Task 4: Review of the practice log and the calendar

**Task:** A second review without changes, this time of the practice log, the calendar and the split between the two sections. I asked for bugs, edge cases, places where server and client disagree, missing states and accessibility.

**How Code0 helped:** It found no crash, and it confirmed that the end date for Google Calendar, the ties in "weakest topics" and the problem links are right. It gave eight findings and said what to do with them. The main ones:

- **To fix:** no test sent a date the way the form does (`YYYY-MM-DD`), a screen reader could not tell one "Edit" or "Delete" button from the next, the keyboard focus stayed on the old button after Edit, and the calendar changed the list of the chosen day silently.
- **To describe correctly:** `separation.test.js` only checks the imports on the server. It does not prove that the two sections are fully separate.
- **Known limitations:** "today" depends on the time zone, the lists of topics and levels are copied into the client, ties follow the order of that list, and the statistics load all problems.

**What I verified:** I went through the findings, checked what was missing, and decided what happens with each group.

**Outcome:** The first group became Task 5. The other two went into this README.

### Task 5: The fixes from that review

**Task:** Make those fixes, and add one test that the review had called optional: deleting a drive must leave every problem untouched.

**How Code0 helped:** It changed the code. Every Edit and Delete button now says which drive or problem it belongs to, Edit puts the cursor in the title field, and the list of the chosen day is announced to screen readers. It added two tests with plain dates (today is accepted, tomorrow is not) and `separationData.test.js` for the deleted drive. Then it ran the server tests (49 at that time), the linter and the build.

**What I verified:** I committed the changes myself, after the tests, the linter and the build had passed.

**Outcome:** All fixes are in the app, and after Edit the cursor is in the title field. The announcement has not been tried with a real screen reader yet.

## Validation and error handling

**Server (the real check).** Every rule lives in the Mongoose models, so the API rejects bad data no matter who calls it. Updates also run the rules (`runValidators`).

Every error has the same shape, so the client handles them in one place:

```json
{ "error": { "message": "Validation failed", "details": { "company": "Company is required" } } }
```

| Situation                                                                                                                                                                                                                                                 | Status                                       |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Bad id format, unknown filter value, bad `days`                                                                                                                                                                                                         | 400                                          |
| A model rule is broken (the `details` object says which field and why)                                                                                                                                                                                  | 400                                          |
| Body that is not valid JSON                                                                                                                                                                                                                               | 400                                          |
| Id is valid but nothing has it, or it belongs to another user                                                                                                                                                                                             | 404                                          |
| No token, a bad or expired one, or one from before the last password change                                                                                                                                                                                                                         | 401                                          |
| Unknown URL                                                                                                                                                                                                                                               | 404                                          |
| Same company and role already exists for you, the username or email is already registered, or another account uses this USN | 409 |
| A drive at or above 8 LPA would go into "applied" and the request does not say `confirmAboveCap: true` (see [The 8 LPA question](#the-8-lpa-question)) | 409 |
| Publishing or unpublishing a set while it is being published | 409 |
| The account already has 300 drives or 3000 problems | 400 |
| More than 10 wrong passwords for one account in 15 minutes, from all addresses together. "Too many wrong passwords for this account. Try again in 15 minutes." | 429 |
| More than 100 tries from one address in 15 minutes on login, reset or another account route, or more than 30 new accounts (`express-rate-limit`, numbers in `config/constants.js`). Each route has its own count. "Too many attempts. Try again in a few minutes." | 429 |
| More than 300 requests from one address in a minute | 429 |
| The puzzle answer is missing, wrong, used or older than 5 minutes | 400 |
| A request bigger than 100 kB (1 MB on the two import routes) | 413 |
| Anything unexpected                                                                                                                                                                                                                                       | 500, with a plain message and no stack trace |

**Client.**

- The forms check the same rules before sending and show the message under the field. If the server still answers 400, its `details` are shown under the same fields. Other errors appear as one message at the top of the form.
- Number fields are text inputs with a pattern check, so something like `1e` is an error and not a silent empty value.
- A double click on a save button sends one request.
- Every page has a loading state, an error state with "Try again", and an empty state. If the API is down you see a readable message, not a blank page.
- Deleting something that is already gone counts as success.
- Responses that are not JSON are reported as "Unexpected response from the server".

## Known limitations

- **The token is kept in localStorage.** Any script that runs on the page (an XSS bug) could read it. An httpOnly cookie would be safer, but needs CSRF protection and more setup.
- **The limits live in the server's memory and count per address.** They start again when the server restarts, and several servers would each count on their own. People behind one shared address (a hostel, a campus) share the 100 login tries.
- **Someone can lock an account for 15 minutes** by typing 10 wrong passwords for it on purpose. Each try costs them a puzzle, and whoever is already logged in stays logged in. The username and the email of one account are counted separately, so in fact there are 20 tries.
- **A USN belongs to whoever saves it first.** Nothing proves that it is really theirs. If somebody takes another student's USN, the office has to sort it out in the database.
- **The puzzle slows scripts down, it does not stop a determined attacker,** who can solve it much faster than a browser. It also needs https (or localhost), because browsers only offer SHA-256 there.
- **Admin limits.** An admin token stays valid for 1 day. An admin token is kept in localStorage too. The background job for publishing lives inside the one server process: it is right for one server, and with several servers a job queue would be the next step.
- **A reset needs codes that were set up before.** Someone who never set them up cannot recover a forgotten password, and neither can someone who lost both the phone and the backup codes.
- **The email is not verified.** Nobody checks that it really belongs to the person. That needs an email service. Applications that were already sent keep the email from that day.
- **A 6-digit code is enough to reset a password.** That is why an account gets only 5 wrong tries an hour. The other side of it: someone who knows a username can use up those tries on purpose, and the owner then has to wait up to an hour to reset.
- **A token stays valid for 7 days** and cannot be cancelled early, except by changing or resetting the password, which logs out every device. Log out only forgets it in the browser.
- **The drives list has no pages.** An account can have at most 300 drives, so the server sends all of them. The practice statistics read all problems of one student (at most 3000, plus published sets) for every request.
- **One country.** "Today" is the day in India for everybody. A student who travels sees deadlines by Indian time, which is what the placement office means anyway.
- **Applying through the office.** There is no way to change a snapshot after applying except to withdraw and apply again. A new branch has to be added in the code (see [Models](#models)).
- **A downloaded CSV cannot be taken back.** Withdrawing, or deleting the account, removes a student from later exports only. The export log records who downloaded and when, but it does not stop a download, and admins cannot be limited to certain drives.
- **No notifications.** Students are not told when a drive changes beyond the "Updated by placement office" mark, and the office is not told when someone applies or withdraws.
- **Topics, levels, stages and branches are copied** into the client from the server. A client test fails when the two copies differ, but they still have to be changed in both places.
- **Weakest-topic ties follow the topic list order.** When two topics have the same score, the one earlier in the list is shown first.
- **The theme ripple needs a recent browser.** Firefox has it since version 144. Older browsers switch the theme at once, without the animation.
- **Client tests do not click.** They check rules, requests and the HTML of components. Whole flows (publishing with progress, changing the password, the page at 320 px) were checked in a real browser, but that check is not part of `npm test`.
- **The import matches on the title only.** Two different problems with the same title count as one: the second is skipped. Titles are compared after trimming and ignoring capital letters, not by link.
- **One import is one request of at most 500 rows.** A bigger file has to be split. The sheet's topic and difficulty names are mapped in the browser (`problemImport.js`); a name that is not in the list is reported as an error for that row.
- **The Done checkbox knows two states.** Unticking sets a problem to `todo`, so an `attempted` problem loses that status. "Remaining" counts everything that is not solved (todo and attempted).
- **No timeout on requests.** If the server accepts a request and never answers, the page keeps waiting.
- **Import checks, not full isolation.** `separation.test.js` only looks at server imports (see above).

## Future work

- **Safer login:** an httpOnly cookie instead of localStorage. It needs the API on an address of the same domain (for example `api.jobtrace.ayushcodes.me`), because browsers such as Safari block cookies between two different domains.
- **Email:** verify the address, and send a reset link to people who never set up codes. It needs an email service.
- **Error reports:** a service that tells me when the live server has an error. Today that is only in Render's log.
- **Deadline reminders** a day before a deadline or test.
- **Auto-detecting drives from placement emails** (Gmail API with OAuth), shown as suggestions to confirm.
