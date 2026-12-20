# JobTrace

A placement drive tracker that warns about drives at or above 8 LPA, with a DSA practice log next to it.

## Live demo

- **App:** https://jobtrace.ayushcodes.me
- **API:** https://jobtrace-api.onrender.com/api (health check: https://jobtrace-api.onrender.com/api/health)
- **Demo login:** `demo@jobtrace.local` / `demo12345`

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
- **Drives with stages:** add, edit and delete your own drives. Each drive moves through `interested → applied → test → interview → offer`, or `rejected`. Every row has a **Campus** or **Off-campus** tag, and the list can be filtered by stage and by source.
- **8 LPA warning and confirm:** a drive at or above 8 LPA shows a warning. Moving it to "applied" asks for confirmation first.
- **Calendar:** a month view of every apply deadline and test date. Click a day to see what is on it, click an entry to open the drive.
- **Add to Google Calendar:** a link on the drive page and in the calendar's day list. It opens Google Calendar with the event filled in. No sign-in and no API.

### Practice

- **Overview** (like a study sheet's dashboard): tiles for Solved, Remaining, Complete (%), and Easy, Medium and Hard as "solved / total". A "By difficulty" table and a "By topic" table (Solved, Remaining, Total, % done, with a thin progress bar per topic), your 3 weakest topics, and your 5 most recent problems.
- **Problem log as a table:** Done (a real checkbox), #, Topic, Question (linked), Difficulty (green, yellow or red pill), Companies, Remarks, Edit and Delete. Ticking Done marks the problem solved with today's date; unticking puts it back on the to-do list. Filter by topic, level and status (todo, solved, attempted). The table shows 20 problems per page, with Previous, numbered pages and Next under it. On a phone the Companies and Remarks columns are hidden.
- **CSV import:** the "Import CSV" button on the Problems page reads a study-sheet CSV in the browser, shows how many problems it found, then adds them. Problems whose title is already in your log (any capital letters) are skipped, and a row with a mistake is reported without stopping the others. See [CSV import](#csv-import).
- **To-do list:** a problem can be `todo` (not started, no date). Only solved problems count in the stats and the weakest topics.
- **Weakest topics:** each solved problem scores easy 1, medium 2, hard 3 for its topic. The lowest scores are your weakest topics. Topics with nothing solved come first. Attempted problems earn no score.

### Also

- **Prep panel:** on a drive that has a coding test, the drive page shows the days left to the test and your 3 weakest topics.
- **Login:** register and log in with an email and password. Each person sees only their own drives and problems. The token is kept in the browser, and the header shows your name and a Log out button.
- **Problem sets from the admin:** an admin can publish a set of questions (like a study sheet) to every account. The questions appear in your Problems list as to-do items with a "From: <set name>" tag, and a Set filter shows only one set's problems. See [Admin](#admin).
- **Light and dark theme:** a toggle in the header. The new theme spreads out from the button as a ripple.

## Tech stack

| Part | What |
|---|---|
| Client | React 19, Vite 8, React Router 7, plain CSS with theme variables |
| Server | Node.js, Express 5 |
| Database | MongoDB (Atlas or local) with Mongoose 9 |
| Tests | Jest and Supertest |
| Lint | oxlint |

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
│   └── src/
│       ├── api/          one small function per API route (client.js does the fetch and errors)
│       ├── components/   reusable pieces (forms, lists, calendar grid, dialogs, theme toggle)
│       ├── hooks/        useDrive, useTheme
│       ├── pages/        one file per screen
│       ├── utils/        pure helpers (dates, 8 LPA rule, calendar grid, Google Calendar link,
│       │                 csv.js and problemImport.js for the CSV import) and their tests
│       └── constants.js  stages, topics, levels, the 8 LPA cap
├── server/
│   ├── src/
│   │   ├── config/       db connection and constants
│   │   ├── controllers/  driveController, problemController, prepController
│   │   ├── middleware/   notFound, errorHandler
│   │   ├── models/       Drive, Problem
│   │   ├── routes/       driveRoutes, problemRoutes, prepRoutes
│   │   ├── utils/        prep.js (scoring, totals and day counting, no database), plainDate.js
│   │   ├── app.js        builds the Express app
│   │   └── server.js     connects to the database and starts listening
│   ├── scripts/      seedDemo.js (optional demo data)
│   ├── data/         your own CSV files (git-ignored, see CSV import)
│   └── tests/
└── docs/screenshots/
```

### Models

**User**

| Field | Rule |
|---|---|
| `name` | required, 2 to 60 characters |
| `email` | required, valid format, saved in lower case, unique |
| `passwordHash` | a bcrypt hash (10 rounds). The password itself is never stored, and the hash is never sent in a response |

**Drive**

| Field | Rule |
|---|---|
| `user` | required, the owner (set by the server from the login token) |
| `company`, `role` | required, 2 to 80 characters (for off-campus drives; a tracked campus drive has none of its own). The pair must be unique for each user |
| `ctcLPA` | optional, 0 to 100 |
| `stipendPerMonth` | optional, 0 or more |
| `applyDeadline` | required date (off-campus drives) |
| `testDate` | optional date |
| `source` | `campus` (tracked from the placement office) or `offcampus` (your own), default `offcampus`. Drives saved before this field existed count as off-campus |
| `campusDrive` | campus drives only: which `CampusDrive` this tracks. Unique for each user |
| `stage` | one of the 6 stages, default `interested` |
| `hasCodingTest` | true or false, default false |
| `link` | optional, starts with `http://` or `https://` |
| `notes` | optional, up to 500 characters |
| `isAboveCap` | calculated, not stored: true when `ctcLPA` is 8 or more |

**CampusDrive** (made by the placement office)

| Field | Rule |
|---|---|
| `company`, `role` | required, 2 to 80 characters |
| `ctcLPA`, `stipendPerMonth`, `applyDeadline`, `testDate`, `hasCodingTest`, `link` | the same rules as a student's drive |
| `description` | optional, up to 2000 characters |
| `eligibility` | `branches` (a list of names, empty = every branch) and `minCgpa` (optional, 0 to 10) |
| `status` | `draft`, `published`, `closed` or `cancelled`, default `draft`. Students see only `published` drives |
| `publishedAt`, `isArchived` | set by the publish and archive actions |

**Profile** (one per student, private to them)

| Field | Rule |
|---|---|
| `user` | required, unique: one profile per student |
| `fullName` | required, 2 to 80 characters |
| `usn` | required, 6 to 20 letters and digits, saved in capitals |
| `branch` | required, 2 to 40 characters |
| `phone` | required, a 10-digit Indian mobile number (starts with 6, 7, 8 or 9) |
| `cgpa` | required, 0 to 10, at most 2 decimals |
| `tenthPercent`, `twelfthPercent` | required, 0 to 100, at most 2 decimals |

The email is not in the profile: it comes from the account. The same rules run in the browser (`client/src/utils/profileValidation.js`) and on the server.

**Application** (a student applied to a campus drive through the office)

| Field | Rule |
|---|---|
| `user`, `campusDrive` | required. The pair is unique, so a student has one application per drive |
| `profileSnapshot` | a **copy** of the profile taken at the moment of applying: `fullName`, `usn`, `branch`, `phone`, `email`, `cgpa`, `tenthPercent`, `twelfthPercent`. Later profile edits do not change it |
| `appliedAt` | when they applied (set again if they withdraw and apply again) |
| `status` | `applied` or `withdrawn`. A withdrawn application is left out of everything the office sees |

**ExportLog** (one row each time an admin downloads a drive's applicants as CSV)

| Field | Rule |
|---|---|
| `admin`, `campusDrive` | required: who downloaded, and for which drive |
| `rowCount` | how many students were in the file |
| `exportedAt` | the time of the download |

**Problem**

| Field | Rule |
|---|---|
| `user` | required, the owner (set by the server from the login token) |
| `title` | required, 2 to 120 characters |
| `link` | optional, starts with `http://` or `https://` |
| `topic` | required, one of 20 topics (arrays, strings, hashing, two-pointers, sliding-window, stack-queue, linked-list, binary-search, recursion, trees, graphs, dp, greedy, heap, 2d-arrays, searching-sorting, backtracking, binary-search-trees, tries, bit-manipulation) |
| `level` | required: easy, medium or hard |
| `status` | `solved`, `attempted` or `todo`, default `solved` |
| `solvedOn` | date, default today, cannot be in the future. Required unless the status is `todo`: a todo has no date, and the server removes the date when a problem goes back to todo |
| `number` | optional whole number, 1 or more (the `#` in a study sheet) |
| `companies` | optional text, up to 300 characters |
| `notes` | optional text, up to 500 characters (the sheet's "Remarks") |
| `minutesTaken` | optional whole number, 1 to 300 |

### How the two sections stay separate

Drive code and problem code live in their own files and do not import each other:

- Drives: `models/Drive.js`, `controllers/driveController.js`, `routes/driveRoutes.js`
- Problems: `models/Problem.js`, `controllers/problemController.js`, `routes/problemRoutes.js`, `utils/prep.js`

The one feature that needs both, "prep for a drive's coding test", is in **`controllers/prepController.js`** (and `routes/prepRoutes.js`). It is the only bridge: it reads one drive and your solved problems.

`server/tests/separation.test.js` checks these import boundaries on the server. It reads the source files and fails if a drive file imports a problem file, a problem file imports a drive file, or any file other than the bridge (and `app.js`, which only wires routes) uses both. It is a check on imports, not proof of full isolation: the two sections still share the database, `config/constants.js`, the error middleware, and on the client the header and the prep panel.

## API

Base path: `/api`. Every route except `/health`, `/auth/register` and `/auth/login` needs the header `Authorization: Bearer <token>` and answers **401** without a good one. A drive or problem that belongs to someone else answers **404**, the same as one that does not exist. Errors always use the shape described under [Validation and error handling](#validation-and-error-handling).

| Method and path | What it does | Success | Errors |
|---|---|---|---|
| `GET /health` | Server and database status | 200 | |
| `POST /auth/register` | Create an account. Body: `{ name, email, password }` (password 8 to 72 characters). Answers `{ token, user }` | 201 | 400 validation, 409 email already used |
| `POST /auth/login` | Body: `{ email, password }`. Answers `{ token, user }`. A wrong email and a wrong password give the same message | 200 | 400 missing field, 401 wrong email or password |
| `GET /auth/me` | The logged-in user: `{ user }` | 200 | 401 |
| `GET /drives?stage=&source=` | All your drives (campus and off-campus), earliest deadline first. Optional filters. A campus drive comes with the office's fields filled in, plus `campusStatus`, `officeUpdated`, `eligibility` | 200 | 400 unknown stage or source |
| `GET /campus-drives` | The drives the placement office published, newest first. Each has `tracked` (the id of your own entry, or `null`), `application` (`applied`, `withdrawn` or `null`) and `applyBlockedReason` (why you cannot apply right now, or `null`) | 200 | |
| `GET /profile`, `PUT /profile` | Read your profile (`{ profile, email, isComplete }`, `profile` is `null` until saved) and save it (all 7 fields required) | 200 | 400 validation (a message for each field) |
| `POST /campus-drives/:id/apply` | Apply via the placement office: saves the snapshot, tracks the drive and moves it to `applied` (a drive already further along stays where it is). Answers `{ application, drive }` | 201 | 400 incomplete profile, deadline passed, drive not published (closed or cancelled), branch not allowed, CGPA below the minimum; 404 draft, archived or unknown; 409 already applied |
| `POST /campus-drives/:id/withdraw` | Take the application back. The stage goes from `applied` back to `interested` | 200 | 400 deadline passed, 404 no application |
| `POST /campus-drives/:id/track` | Start tracking a published drive. Answers your own drive entry | 201 | 400 bad id, 404 not found, draft or archived, 409 already tracking, or the drive is closed or cancelled |
| `GET /drives/upcoming?days=7` | Drives still at `interested` with a deadline in the next N days | 200 | 400 bad `days` |
| `GET /drives/:id` | One drive | 200 | 400 bad id, 404 not found |
| `POST /drives` | Create your own (off-campus) drive | 201 | 400 validation, 409 same company and role exists |
| `PUT /drives/:id` | Change a drive. For a tracked campus drive only `stage` and `notes` are used | 200 | 400 bad id or validation, 404, 409 |
| `PATCH /drives/:id/stage` | Change only the stage. Body: `{ "stage": "applied" }` | 200 | 400 bad id or stage, 404 |
| `DELETE /drives/:id` | Delete a drive. For a campus drive this is "untrack": only your entry goes | 204 | 400 bad id, 404 |
| `GET /drives/:id/prep` | Days to the test (`null` if no test date) and the 3 weakest topics. Served by `prepController` | 200 | 400 bad id, 404 |
| `GET /problems?topic=&level=&status=&set=` | All problems, newest solved first (todo problems last, then by `number`). All filters optional. `set` is a problem set id. A problem that came from a set has `source.setId.name` | 200 | 400 unknown topic, level or status, or bad set id |
| `GET /problems/sets` | The problem sets this user has problems from: `[{ _id, name }]` (fills the Set filter) | 200 | |
| `GET /problems/stats` | Solved counts per topic and level, the weakest topics, and `all`: the totals of every problem whatever its status (total, per level, per topic) | 200 | |
| `POST /problems` | Log a problem | 201 | 400 validation |
| `POST /problems/import` | Import many problems. Body: `{ "rows": [ { title, topic, level, status, number, link, companies, notes } ] }`, 1 to 500 rows. Answers `{ added, skipped, errors: [{ row, message }] }` | 200 | 400 no rows, not an array, more than 500 |
| `PUT /problems/:id` | Change a problem | 200 | 400 bad id or validation, 404 |
| `PATCH /problems/:id/status` | The Done checkbox. Body: `{ "status": "solved" }` (date becomes today, an already solved problem keeps its date) or `{ "status": "todo" }` (date removed) | 200 | 400 bad id or other status, 404 |
| `DELETE /problems/:id` | Delete a problem | 204 | 400 bad id, 404 |
| any other URL | | | 404 |

## Setup

You need:

- **Node.js 20.19 or newer** (Vite 8 needs it)
- A **MongoDB** database. A free MongoDB Atlas cluster works. You need two databases on it: one for the app and one for the tests (see [Tests](#tests))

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

| Variable | Meaning |
|---|---|
| `PORT` | Port for the API. Default `5000` |
| `MONGO_URI` | Connection string for the app's database |
| `MONGO_URI_TEST` | Connection string for a **different** database, used only by the tests |
| `CLIENT_ORIGIN` | Where the React app runs, for CORS. Default `http://localhost:5173` |
| `JWT_SECRET` | A long random text that signs the login tokens. The server will not start without it. Make one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `ADMIN_JWT_SECRET` | A second long random text that signs the **admin** tokens. It must be different from `JWT_SECRET`. The server will not start without it, or if the two are the same |

`client/.env` has one variable, `VITE_API_URL` (default `http://localhost:5000/api`).

**Use a separate database for local work.** Keep the live database (the one Render uses) and a local one apart, for example `placement_prep` for the live site and `placement_prep_dev` for your own testing, and point `MONGO_URI` in `server/.env` at the `_dev` one. The server prints the database it connected to when it starts (`MongoDB connected (database: "placement_prep_dev")`), so check that line. `seed:demo` and `create:admin` only run on a name ending in `_dev` unless you add `--allow-live`.

`.env` files are git-ignored. Only the `.env.example` files are committed, and they contain placeholders.

**Optional: fill the app with demo data.** To see the app with something in it (this is how the screenshots were made):

```bash
cd server
npm run seed:demo
```

It creates a demo user and gives it all the demo data. **Demo login: `demo@jobtrace.local` / `demo12345`**. It adds 6 drives from made-up companies (such as "Acme Labs" and "Northwind Systems") and 20 practice problems (12 solved, 8 still on the to-do list), with dates counted from today. **It first deletes every drive and every problem in the database that `MONGO_URI` points to** (whoever owns them), so only run it on a database you are happy to clear. It never touches the test database. As a safety net it **refuses to run unless the database name ends in `_dev`** (for example `placement_prep_dev`); to run it on another database on purpose, add `--allow-live`: `npm run seed:demo -- --allow-live`.

To see the placement office with some data, run `npm run seed:office` (same safety rule: only on a database whose name ends in `_dev`). It makes 5 made-up students (`asha`, `bhavya`, `chirag`, `divya`, `esha` `@office-demo.local`, password in `server/scripts/seedOffice.js`) with complete profiles and 3 published campus drives (9 LPA, one with a coding test, one for ISE with a CGPA of at least 8.0), and some applications: one student applies and withdraws, one only tracks, two are refused by the eligibility rules. Running it again replaces only what it made.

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

Other client commands: `npm run lint` and `npm run build`.

## CSV import

On the Problems page, **Import CSV** adds many problems from a study-sheet file. Keep your own files in `server/data/` (git-ignored through `server/data/*.csv`; the app never reads that folder, you pick the file in the browser).

The first row must be a header. These columns are read (their order does not matter), and **Topic, Question and Difficulty must be there**:

| Column | Becomes |
|---|---|
| `Done` | `TRUE` gives status `solved` (date = the day of the import), anything else gives `todo` |
| `#` | `number` |
| `Topic` | `topic` (see below) |
| `Question` | `title` |
| `Difficulty` | `level`: Easy, Medium, Hard become easy, medium, hard |
| `Link` | `link` |
| `Companies` | `companies` |
| `Remarks` | `notes` |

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

| Variable | Value |
|---|---|
| `NODE_ENV` | `production`. This turns on `trust proxy`, so the login rate limit sees each visitor's real IP address instead of Render's |
| `MONGO_URI` | the connection string of the app's database |
| `JWT_SECRET` | a long random text |
| `ADMIN_JWT_SECRET` | another long random text, different from `JWT_SECRET` |
| `CLIENT_ORIGIN` | the exact address of the Vercel app, for example `https://jobtrace.ayushcodes.me` (no slash at the end). The server allows one address only, so the app must be opened at exactly that address |

`PORT` is set by Render. In Atlas, allow Render to connect (Network Access).

The file `render.yaml` in the repository root describes this service (folder, commands, free plan, health check, variable names), so in Render you can choose **New, Blueprint** and pick the repository instead of filling in the form. It holds no secrets: Render asks for `MONGO_URI` and `CLIENT_ORIGIN` on its page and generates `JWT_SECRET` and `ADMIN_JWT_SECRET` itself.

**Client on Vercel:** root directory `client`, framework Vite. Set `VITE_API_URL` to `<your-render-url>/api`. It is read when the app is built, so after changing it, deploy again. `client/vercel.json` sends every path to `index.html`, so refreshing on a page like `/drives` works (the routing is done in the browser).

## Admin

The admin panel is the **placement office**. It has a sidebar with **Overview** (totals: students, published drives, problem sets, applications), **Campus drives** and **Problem sets**. Admins and students are completely separate: different collection, different login, different token, different pages.

**Privacy.** An admin never sees a student's drives, stages, notes or problems. The office sees counts (for example "12 students track this drive, 3 at Applied"). The **only** personal data it can see is the profile snapshot a student chose to share by applying to a specific campus drive (see [Privacy: what is shared, and when](#privacy-what-is-shared-and-when)). There is no admin route that lists students, profiles or a student's drives.

**Making an admin.** There is no sign-up page and no API route for it. Admins are made only from the server's terminal:

```bash
cd server
npm run create:admin -- --email you@example.com --name "Your Name"
```

It asks for the password twice (typed hidden, 8 to 72 characters), stores only a bcrypt hash, and refuses an email that already exists. Like `seed:demo`, it **refuses to run unless the database name ends in `_dev`**. To make an admin in the live database, add `--allow-live` (`npm run create:admin -- --allow-live --email ... --name ...`) and check the database name it prints. Then open `/admin` in the client (for example `http://localhost:5173/admin`) and log in.

**How the two logins are kept apart:**

- Admins live in their own `admins` collection. A token is signed with `ADMIN_JWT_SECRET` (not `JWT_SECRET`) and carries `aud: "admin"`; it lasts 1 day. A user token has no `aud`, and the user check rejects any token that has one.
- `/api/admin/*` is guarded by `requireAdmin`, which accepts admin tokens only. Every other private route is guarded by `requireAuth`, which accepts user tokens only. A user token on an admin route and an admin token on a user route both answer 401.
- Admin login has its own rate limit (10 tries per 15 minutes per IP) and the same message for a wrong email and a wrong password.
- In the browser the admin token has its own key in localStorage (`jobtrace-admin-token`). A 401 on an admin call clears only that token and goes to `/admin/login`; a user on `/admin` is sent to `/admin/login`, and an admin token on a user page is not a login, so it goes to `/login`.
- Admins see counts only: totals of users, sets and published sets, and per-set numbers. There is no route that lists users or their problems.

### Campus vs off-campus

- **Campus drive:** made by the office in **Campus drives**. It starts as a **draft** (students cannot see it). **Publish** makes it visible; **Close** (applications are over) or **Cancel** (called off) end it; an ended drive can then be **archived** (hidden from the office's normal list). A published drive is never deleted, because students may be tracking it: only a draft can be deleted. A published drive can still be edited, a closed or cancelled one cannot.
- **Track:** a student's **Track** button creates their own drive entry with `source: "campus"` and a `campusDrive` pointer (one per student and campus drive). The entry stores only the student's part: the stage (starts at `interested`) and notes. The official fields (company, role, CTC, stipend, deadline, test date, coding test, link, description, eligibility) are read from the campus drive each time (`populate`), so an office change reaches every tracker at once. The server ignores any attempt to change official fields, `source` or `campusDrive` from the student's side. **Untrack** (the delete button) removes only that student's entry.
- **Applying through the office** is a separate button from Track. Before anything is sent, the student sees a dialog listing exactly the 8 fields that will be shared (name, USN, branch, phone, email, CGPA, 10th %, 12th %), and the 8 LPA warning when it applies. On confirm the server saves an `Application` with a **copy** of the profile, tracks the drive if it is not tracked yet, and sets the stage to `applied`. The server refuses (with a plain message) when: the profile is incomplete, the deadline has passed (the deadline day itself is still open), the drive is not published (closed, cancelled, draft, archived), the branch is not in the drive's list (capitals ignored), or the CGPA is below the minimum. Applying twice is a 409. The Campus drives page shows the same reason under the disabled button.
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

**What publishing does.** For every user it creates a `todo` problem for each question, with `source: { setId, itemId }` so the app knows where it came from. Rules:

- A user who already has a problem with the same title (capitals ignored) is skipped for that question. The publish answer shows how many users it reached, how many problems were added and how many were skipped.
- A unique index on user + `source.itemId` makes it safe to publish again: nothing is added twice. Publishing again after adding questions gives users only the new ones, and never changes a problem the user already has (their solved status, date and notes stay).
- A user who **deleted** a copy gets it back on the next publish, because the app cannot tell "deleted" from "never received".
- With "auto-assign to new users" on, a published set is also given to every new account when it registers. If this fails, the registration still works.
- Unpublishing stops new accounts from getting the set. Users keep what they have.

**Editing a question later does not change what users already received.** Each user's copy is their own problem. Changing, adding or removing a question in the set only affects users on the next "Publish again", and only by adding what they do not have yet.

**Statistics (counts only).** For one set: how many users have it, the average percent solved (each user's solved copies divided by the copies they hold from this set), and the 5 most and least solved questions with how many users solved each. Nothing names a user.

**Admin routes** (all under `/api/admin`, all need the admin token except login):

| Method and path | What it does |
|---|---|
| `POST /auth/login` | `{ email, password }` gives `{ token, admin }`. 401 for a wrong email or password, 429 when limited |
| `GET /auth/me` | The logged-in admin |
| `GET /overview` | `{ students, publishedDrives, problemSets, applications }` |
| `GET /campus-drives?archived=` | Campus drives, newest first, each with `studentsTracking`. Archived ones only with `archived=true` |
| `POST /campus-drives` | Make a drive (always a draft). 400 for rule errors |
| `GET`, `PUT`, `DELETE /campus-drives/:id` | View; change (draft or published only, 409 otherwise); delete (drafts only, 409 otherwise) |
| `POST /campus-drives/:id/publish`, `/close`, `/cancel`, `/archive` | Change the status. 409 when the drive is not in the right status (publish: draft; close and cancel: published; archive: closed or cancelled) |
| `GET /campus-drives/:id/stats` | Counts only: `{ studentsTracking, byStage, applications }`. `applications` leaves out withdrawn ones |
| `GET /campus-drives/:id/export` | The applicants as a CSV file (`text/csv`, a download). Written to the export log first. 404 unknown drive, 400 bad id |
| `GET /campus-drives/:id/exports` | Export history, newest first: `{ exportedAt, rowCount, adminName }` (at most 50) |
| `GET /campus-drives/:id/applicants` | The students who applied (not the withdrawn ones): `fullName`, `usn`, `branch`, `phone`, `email`, `cgpa`, `tenthPercent`, `twelfthPercent`, `appliedAt`. The only personal data the office can read |
| `GET /sets`, `POST /sets` | List sets (with `itemCount`). Create from `{ name, description, autoAssignNewUsers, items }`; answers `{ set, errors: [{ row, message }] }` and leaves out bad rows. 409 if the name exists |
| `GET /sets/:id`, `PUT /sets/:id`, `DELETE /sets/:id` | View (with `usersTotal`), change name, description or auto-assign, delete (409 if still published) |
| `POST /sets/:id/items`, `PUT` and `DELETE /sets/:id/items/:itemId` | Add, change, remove a question (409 for a repeated title) |
| `POST /sets/:id/publish`, `POST /sets/:id/unpublish` | Publish (answers `{ users, added, skipped, set }`, 400 for an empty set) or unpublish |
| `GET /sets/:id/stats` | `{ usersAssigned, averageSolvedPercent, mostSolved, leastSolved }` |

## Tests

```bash
cd server
npm test
```

15 test suites, 184 tests. Every test registers a fresh user and logs in first. They run against a real MongoDB database, one test file at a time.

| Suite | What it covers |
|---|---|
| `adminAuth.test.js` | admin login (no hash in the answer, `aud` claim), the same 401 for a wrong email and a wrong password, `/me`, no admin register route, a user token is refused on admin routes and an admin token on user routes, forged and wrong-audience tokens, every admin route answers 401 without a token |
| `applicantExport.test.js` | the CSV helper (formula characters, quotes, commas, line breaks), the export (header and rows match the table, `=1+1` and `@SUM` are escaped, withdrawn and tracking-only students are left out, only the 9 columns, empty drive, unknown drive, safe file name), the export history (every download logged with admin, drive, time and count, per drive, newest first, no file when the log cannot be saved) and access (a student token is refused, an admin token cannot read any student route, no admin route lists students) |
| `applications.test.js` | the profile (every rule, edges, own profile only, email from the account), applying (snapshot, tracks and moves to applied, a drive further along is not moved back, twice is 409 even for two clicks at once, incomplete profile, deadline, CGPA and branch, closed, cancelled, draft and archived drives, the reasons shown in the list), withdrawing (off the office's list and counts, stage back, not after the deadline, apply again with a new copy) and privacy (the applicants list holds only snapshot fields and does not follow later profile edits; user and admin tokens cannot cross over) |
| `campusDrives.test.js` | making and running a campus drive (rules, draft, publish, close, cancel, archive, delete only drafts), the student list and Track (twice does not duplicate, a student cannot change official fields, office changes and closing reach trackers, untrack removes only your entry, off-campus drives and the source filter, old drives without a source), and privacy (the stats hold no ids, names or notes; no admin route lists students; user and admin tokens cannot cross over) |
| `problemSets.test.js` | create a set (bad rows reported by row number, duplicate name 409), item add, edit and remove, publish (todo problems with `source`, publishing twice adds nothing, republish adds only new items, user progress survives, same-title skip), auto-assign for new accounts, unpublish, delete only when unpublished, counts-only statistics, the user side (set name, `/problems/sets`, `?set=` filter, `source` cannot be forged) |
| `dbGuard.test.js` | the rule that stops `seed:demo` and `create:admin` from running on a database whose name does not end in `_dev` (name read from the connection string, refused without `--allow-live`, allowed with it). It never connects to a database |
| `rateLimit.test.js` | a limiter built with a limit of 2 answers the 3rd request with 429 in our error shape; the normal limiter is switched off when `NODE_ENV` is "test" so the other tests can log in freely; `trust proxy` is on only in production |
| `auth.test.js` | register (valid, lower-cased email, each validation message, duplicate 409, no password hash in any response), login (wrong password and wrong email give the same 401), `/me`, every private route answers 401 without a token, and user A cannot read, edit or delete user B's drives or problems (404), including the stats, the import and the prep route |
| `drives.test.js` | health check, create and validation, duplicate (409), bad and unknown ids, update validators, stage change, delete, the upcoming list, the 8 LPA flag, the unknown-route 404 |
| `problems.test.js` | create and every validation rule (including a plain date for today and tomorrow), empty optional fields, list order and filters, update, delete, the stats; todo problems (no date), `number`, `companies` and `notes`, the status filter, the Done route (`PATCH /problems/:id/status`), and the stats totals that include todo |
| `import.test.js` | the import route: valid rows, a bad topic or other broken rules reported by row, duplicates skipped (any capital letters, also inside one upload, also when imported twice), 0 and more than 500 rows rejected, 500 rows accepted |
| `weakestTopics.test.js` | the scoring and ordering of weakest topics, ties, ignored attempted problems (pure functions, no database) |
| `prep.test.js` | the prep route: days to test, no test date, past test date, weakest topics changing, bad and unknown ids |
| `separation.test.js` | the server import boundaries between drive code and problem code |
| `separationData.test.js` | with real data: deleting a drive leaves every problem untouched |

The client has a few tests of its own for the CSV parser (quoted fields, line breaks, escaped quotes, byte order mark, blank lines), the sheet mapping (every topic, Done to status, missing columns, more than 500 rows), the page-number helper, the login form rules and the problem-set CSV helper (Done column ignored, bad rows named). They use Node's built-in test runner, so no extra library:

```bash
cd client
npm test
```

**The test database is protected.** The tests delete data and drop the whole database when they finish, so they must never touch your real one. Before connecting, `tests/testDb.js` checks `MONGO_URI_TEST` and stops with a clear message if:

- `MONGO_URI_TEST` is missing,
- it is the same as `MONGO_URI`, or
- it uses the same database name as `MONGO_URI`.

Nothing is touched in those cases.

## Screenshots

| | |
|---|---|
| Dashboard | ![Dashboard](docs/screenshots/dashboard.png) |
| Drives | ![Drives](docs/screenshots/drives.png) |
| Calendar | ![Calendar](docs/screenshots/calendar.png) |
| Drive page with prep panel | ![Drive page](docs/screenshots/drive-prep.png) |
| Practice overview | ![Practice overview](docs/screenshots/practice-overview.png) |
| Practice by topic | ![Practice by topic](docs/screenshots/practice-topics.png) |
| Problem log | ![Problem log](docs/screenshots/problems.png) |
| Dark theme | ![Dark theme](docs/screenshots/dark-theme.png) |

## AI development experience: Code0

How I used Code0 while building JobTrace: five tasks, what it did, and how I checked the result.

<!-- REVIEW: this whole section is a draft. Edit it into your own words. The only records on disk are the two files in .code0/tasks and the four commits that carry a Code-Zero co-author line (tests and theme). Everything about the reviews is written from what you told me, so check each one. -->

### Task 1

**Task:** A review of step 4 (the drive list and form) found five problems. I asked for them to be fixed as part of step 5: the 8 LPA confirm also in the drive form, a clear error when the server sends back something that is not JSON, a "Back to drives" link when a drive cannot be loaded, a field error for number input like "1e" instead of saving it as empty, and removing a drive that is already deleted.

**How Code0 helped:** The review gave the five findings.
<!-- REVIEW: no Code0 record of this review exists on disk. Confirm it was Code0, then say in one line what it flagged first. -->

**What I verified:** I checked each fix in the browser: the confirm appears when I mark a drive as applied with a CTC of 8 or more, "1e" shows a field error, a deleted drive's row disappears, and a bad drive link shows the error with "Back to drives".

**Outcome:** All five fixed. The 8 LPA confirm is still client-only, which is listed under known limitations.

### Task 2

**Task:** Add server tests with Jest and Supertest, using a separate test database that can never be the real one.

**How Code0 helped:** It added the safety helper `tests/testDb.js` and the Jest config, wrote `tests/drives.test.js` (12 tests for create, validation, duplicates, update, stage change, delete, the upcoming list, the 8 LPA flag and the 404), ran them, and checked whether they exposed a real app bug. It flagged the "Test suite failed to run" result that appears when the guard refuses to start.

**What I verified:** I read that failure and confirmed it was expected: the guard stops the run when `MONGO_URI_TEST` is missing or points at the same database as `MONGO_URI`. After the test database was set up the suite passed.

**Outcome:** The tests found no bug in the app code. The guard is kept, and the later test files (problems, prep, separation) use it too. Today: 6 suites, 49 tests, all passing.
<!-- REVIEW: "found no bug in the app code" comes from my notes of that step. Check it still matches what you remember. -->

### Task 3

**Task:** Restyle the client with a beige and brown theme, light and dark modes, a sun/moon toggle in the header, and a ripple when switching.

**How Code0 helped:** It added the theme variables in `index.css`, an inline script in `index.html` that sets the theme before the page paints (so there is no flash), the `useTheme` hook, and the `ThemeToggle` component. The ripple uses the browser's View Transitions API and falls back to an instant switch when the browser lacks it or the user prefers reduced motion. It also restyled the dashboard cards.

**What I verified:** I clicked the toggle in the browser in both directions: the page changes theme, the choice is saved and survives a reload, and the button's label changes between "Switch to dark mode" and "Switch to light mode". I also took the dark-theme screenshot with the real toggle.

**Outcome:** Working in Chrome. The ripple does not run in Firefox (it switches instantly), which is listed under known limitations.
<!-- REVIEW: add anything you checked yourself, such as contrast or reduced motion. I have not recorded those checks. -->

### Task 4

**Task:** A review of the practice log and the calendar page, after both were built.

**How Code0 helped:** The review pointed at accessibility gaps and missing edge-case tests.
<!-- REVIEW: nothing on disk shows Code0 did this review (the practice and calendar commits have no Code-Zero line). The findings above are guessed from the fixes in Task 5. Write what it really said, or remove this task. -->

**What I verified:** <!-- REVIEW: write what you checked yourself, or leave this out. -->

**Outcome:** The findings were fixed in Task 5.

### Task 5

**Task:** Fix what the practice and calendar review found.

**How Code0 helped:** The changes: Edit and Delete buttons now say which item they belong to (screen readers), the problem form moves focus to the title when you start editing, the calendar's selected-day list is announced when it changes, two tests for plain dates (today accepted, tomorrow rejected), and `separationData.test.js`, which checks with real data that deleting a drive leaves every problem alone.
<!-- REVIEW: the commit for these changes has no Code-Zero line. Say whether Code0 wrote them or you did. -->

**What I verified:** I ran the server tests (6 suites, 49 tests, all passing), the client lint (clean) and the client build (succeeds).

**Outcome:** Fixed and committed.

## Validation and error handling

**Server (the real check).** Every rule lives in the Mongoose models, so the API rejects bad data no matter who calls it. Updates also run the rules (`runValidators`).

Every error has the same shape, so the client handles them in one place:

```json
{ "error": { "message": "Validation failed", "details": { "company": "Company is required" } } }
```

| Situation | Status |
|---|---|
| Bad id format, unknown filter value, bad `days` | 400 |
| A model rule is broken (the `details` object says which field and why) | 400 |
| Body that is not valid JSON | 400 |
| Id is valid but nothing has it, or it belongs to another user | 404 |
| No token, or a bad or expired one | 401 |
| Unknown URL | 404 |
| Same company and role already exists for you, or the email is already registered | 409 |
| More than 10 login tries, or 10 register tries, from one IP address in 15 minutes (`express-rate-limit`, numbers in `config/constants.js`). Each of the two routes has its own count. The message is "Too many attempts. Try again in a few minutes." | 429 |
| Anything unexpected | 500, with a plain message and no stack trace |

**Client.**

- The forms check the same rules before sending and show the message under the field. If the server still answers 400, its `details` are shown under the same fields. Other errors appear as one message at the top of the form.
- Number fields are text inputs with a pattern check, so something like `1e` is an error and not a silent empty value.
- A double click on a save button sends one request.
- Every page has a loading state, an error state with "Try again", and an empty state. If the API is down you see a readable message, not a blank page.
- Deleting something that is already gone counts as success.
- Responses that are not JSON are reported as "Unexpected response from the server".

## Known limitations

- **The token is kept in localStorage.** Any script that runs on the page (an XSS bug) could read it. An httpOnly cookie would be safer, but needs CSRF protection and more setup.
- **The login limit is per IP address and kept in the server's memory.** It starts again when the server restarts, and several servers would each count on their own. Behind a proxy or host, Express needs `trust proxy` set, or every visitor looks like the same address. Only login and register are limited, not the other routes.
- **Admin limits.** There is no password change or reset for admins, and a token stays valid for 1 day. An admin token is kept in localStorage too. Publishing handles users in batches of 200 in one request, which is fine for a small user base but would need a background job for a very large one.
- **No password reset.** A forgotten password cannot be recovered, and an email cannot be changed.
- **A token stays valid for 7 days** and cannot be cancelled early. Log out only forgets it in the browser.
- **Pages are cut in the browser.** The Problems table shows 20 rows per page, but the server still sends the whole list, and the practice overview and the stats load all problems into memory. The drives list has no pages.
- **Time zones.** Dates are stored as midnight UTC and shown as the day you picked. "Today" (days left, the upcoming list, the test countdown, the calendar highlight, the "not in the future" rule for solved dates) depends on the time zone of the server and of the browser. If they differ, "today" can be a day apart.
- **One date test depends on the machine's time zone.** The plain-date "tomorrow is rejected" test in `problems.test.js` assumes the server runs in the same time zone as the user. It passes in IST and could fail on a machine set to a very different zone.
- **Company and role names are case-sensitive.** "Google" and "google" count as different drives.
- **The 8 LPA confirm is client-only.** The API itself still accepts a move to "applied" for a drive at or above 8 LPA.
- **Topics, levels and stages are copied** into the client from the server. Nothing checks automatically that the two copies match.
- **Weakest-topic ties follow the topic list order.** When two topics have the same score, the one earlier in the list is shown first.
- **The theme ripple does not show in Firefox.** The theme still switches, just without the animation.
- **Few client-side tests.** Only the CSV parser, the sheet mapping, the page-number helper, the login form rules and the set-import helper have client tests. The pages and components (including the admin pages) were checked by hand in the browser.
- **The import matches on the title only.** Two different problems with the same title count as one: the second is skipped. Titles are compared after trimming and ignoring capital letters, not by link.
- **One import is one request of at most 500 rows.** A bigger file has to be split. The sheet's topic and difficulty names are mapped in the browser (`problemImport.js`); a name that is not in the list is reported as an error for that row.
- **The Done checkbox knows two states.** Unticking sets a problem to `todo`, so an `attempted` problem loses that status. "Remaining" counts everything that is not solved (todo and attempted).
- **No timeout on requests.** If the server accepts a request and never answers, the page keeps waiting.
- **Import checks, not full isolation.** `separation.test.js` only looks at server imports (see above).

## Future work

- **Safer login:** password reset by email, and an httpOnly cookie instead of localStorage.
- **Deployment:** API on a host such as Render, client on Netlify or Vercel, database already on Atlas.
- **Deadline reminders** a day before a deadline or test.
- **Auto-detecting drives from placement emails** (Gmail API with OAuth), shown as suggestions to confirm.
