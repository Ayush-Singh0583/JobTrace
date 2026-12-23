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
- **Drives with stages:** add, edit and delete drives. Each drive moves through `interested → applied → test → interview → offer`, or `rejected`. The list can be filtered by stage.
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
| `company`, `role` | required, 2 to 80 characters. The pair must be unique for each user |
| `ctcLPA` | optional, 0 to 100 |
| `stipendPerMonth` | optional, 0 or more |
| `applyDeadline` | required date |
| `testDate` | optional date |
| `stage` | one of the 6 stages, default `interested` |
| `hasCodingTest` | true or false, default false |
| `link` | optional, starts with `http://` or `https://` |
| `notes` | optional, up to 500 characters |
| `isAboveCap` | calculated, not stored: true when `ctcLPA` is 8 or more |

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
| `GET /drives?stage=` | All drives, earliest deadline first. Optional stage filter | 200 | 400 unknown stage |
| `GET /drives/upcoming?days=7` | Drives still at `interested` with a deadline in the next N days | 200 | 400 bad `days` |
| `GET /drives/:id` | One drive | 200 | 400 bad id, 404 not found |
| `POST /drives` | Create a drive | 201 | 400 validation, 409 same company and role exists |
| `PUT /drives/:id` | Change a drive | 200 | 400 bad id or validation, 404, 409 |
| `PATCH /drives/:id/stage` | Change only the stage. Body: `{ "stage": "applied" }` | 200 | 400 bad id or stage, 404 |
| `DELETE /drives/:id` | Delete a drive | 204 | 400 bad id, 404 |
| `GET /drives/:id/prep` | Days to the test (`null` if no test date) and the 3 weakest topics. Served by `prepController` | 200 | 400 bad id, 404 |
| `GET /problems?topic=&level=&status=` | All problems, newest solved first (todo problems last, then by `number`). All three filters optional | 200 | 400 unknown topic, level or status |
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

`client/.env` has one variable, `VITE_API_URL` (default `http://localhost:5000/api`).

`.env` files are git-ignored. Only the `.env.example` files are committed, and they contain placeholders.

**Optional: fill the app with demo data.** To see the app with something in it (this is how the screenshots were made):

```bash
cd server
npm run seed:demo
```

It creates a demo user and gives it all the demo data. **Demo login: `demo@jobtrace.local` / `demo12345`**. It adds 6 drives from made-up companies (such as "Acme Labs" and "Northwind Systems") and 20 practice problems (12 solved, 8 still on the to-do list), with dates counted from today. **It first deletes every drive and every problem in the database that `MONGO_URI` points to** (whoever owns them), so only run it on a database you are happy to clear. It never touches the test database.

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
| `CLIENT_ORIGIN` | the exact address of the Vercel app, for example `https://jobtrace.ayushcodes.me` (no slash at the end). The server allows one address only, so the app must be opened at exactly that address |

`PORT` is set by Render. In Atlas, allow Render to connect (Network Access).

The file `render.yaml` in the repository root describes this service (folder, commands, free plan, health check, variable names), so in Render you can choose **New, Blueprint** and pick the repository instead of filling in the form. It holds no secrets: Render asks for `MONGO_URI` and `CLIENT_ORIGIN` on its page and generates `JWT_SECRET` itself.

**Client on Vercel:** root directory `client`, framework Vite. Set `VITE_API_URL` to `<your-render-url>/api`. It is read when the app is built, so after changing it, deploy again. `client/vercel.json` sends every path to `index.html`, so refreshing on a page like `/drives` works (the routing is done in the browser).

## Tests

```bash
cd server
npm test
```

9 test suites, 95 tests. Every test registers a fresh user and logs in first. They run against a real MongoDB database, one test file at a time.

| Suite | What it covers |
|---|---|
| `rateLimit.test.js` | a limiter built with a limit of 2 answers the 3rd request with 429 in our error shape; the normal limiter is switched off when `NODE_ENV` is "test" so the other tests can log in freely; `trust proxy` is on only in production |
| `auth.test.js` | register (valid, lower-cased email, each validation message, duplicate 409, no password hash in any response), login (wrong password and wrong email give the same 401), `/me`, every private route answers 401 without a token, and user A cannot read, edit or delete user B's drives or problems (404), including the stats, the import and the prep route |
| `drives.test.js` | health check, create and validation, duplicate (409), bad and unknown ids, update validators, stage change, delete, the upcoming list, the 8 LPA flag, the unknown-route 404 |
| `problems.test.js` | create and every validation rule (including a plain date for today and tomorrow), empty optional fields, list order and filters, update, delete, the stats; todo problems (no date), `number`, `companies` and `notes`, the status filter, the Done route (`PATCH /problems/:id/status`), and the stats totals that include todo |
| `import.test.js` | the import route: valid rows, a bad topic or other broken rules reported by row, duplicates skipped (any capital letters, also inside one upload, also when imported twice), 0 and more than 500 rows rejected, 500 rows accepted |
| `weakestTopics.test.js` | the scoring and ordering of weakest topics, ties, ignored attempted problems (pure functions, no database) |
| `prep.test.js` | the prep route: days to test, no test date, past test date, weakest topics changing, bad and unknown ids |
| `separation.test.js` | the server import boundaries between drive code and problem code |
| `separationData.test.js` | with real data: deleting a drive leaves every problem untouched |

The client has a few tests of its own for the CSV parser (quoted fields, line breaks, escaped quotes, byte order mark, blank lines), the sheet mapping (every topic, Done to status, missing columns, more than 500 rows) the page-number helper and the login form rules. They use Node's built-in test runner, so no extra library:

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
- **No password reset.** A forgotten password cannot be recovered, and an email cannot be changed.
- **A token stays valid for 7 days** and cannot be cancelled early. Log out only forgets it in the browser.
- **Pages are cut in the browser.** The Problems table shows 20 rows per page, but the server still sends the whole list, and the practice overview and the stats load all problems into memory. The drives list has no pages.
- **Time zones.** Dates are stored as midnight UTC and shown as the day you picked. "Today" (days left, the upcoming list, the test countdown, the calendar highlight, the "not in the future" rule for solved dates) depends on the time zone of the server and of the browser. If they differ, "today" can be a day apart.
- **One date test depends on the machine's time zone.** The plain-date "tomorrow is rejected" test in `problems.test.js` assumes the server runs in the same time zone as the user. It passes in IST and could fail on a machine set to a very different zone.
- **Company and role names are case-sensitive.** "Google" and "google" count as different drives.
- **The 8 LPA confirm is client-only.** The API itself still accepts a move to "applied" for a drive at or above 8 LPA.
- **Topics, levels and stages are copied** into the client from the server. Nothing checks automatically that the two copies match.
- **Weakest-topic ties follow the topic list order.** When two topics have the same score, the one earlier in the list is shown first.
- **The theme ripple needs a recent browser.** Firefox has it since version 144. Older browsers switch the theme at once, without the animation.
- **Few client-side tests.** Only the CSV parser, the sheet mapping, the page-number helper and the login form rules have client tests. The pages and components were checked by hand in the browser.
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
