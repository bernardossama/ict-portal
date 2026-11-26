# ICT Portal

Next.js 14 + Auth.js (Google) + Prisma/Postgres + Vercel Blob. Students code in the browser
(Monaco editor; JavaScript and Python via Web Workers and Pyodide).

## 1. Run it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in (steps 2 to 4 below).
3. `npx prisma db push` creates the tables.
4. `npm run dev`, then open http://localhost:3000

## 2. Database (Neon, free)

1. Create a project at neon.tech.
2. Copy the **pooled** connection string into `DATABASE_URL` and the **direct** one into `DIRECT_URL`.

## 3. Google sign-in

1. console.cloud.google.com: create a project, then APIs & Services, OAuth consent screen (External, add your email as a test user).
2. Credentials, Create credentials, OAuth client ID, Web application.
3. Authorised redirect URIs:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://YOUR-APP.vercel.app/api/auth/callback/google` (add after the first deploy)
4. Put the client ID and secret in `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
5. `AUTH_SECRET`: run `openssl rand -base64 32`.
6. `TEACHER_ACCESS_CODE`: any long secret. Only people who know it can register as teachers.

## 4. Deploy to Vercel

1. Push this folder to a GitHub repo.
2. Vercel, Add New Project, import the repo.
3. Add every variable from `.env.example` under Settings, Environment Variables.
4. Storage tab: create a **Blob** store and connect it to the project (adds `BLOB_READ_WRITE_TOKEN`).
5. Deploy, then add the production redirect URI from step 3.3 in Google Console and redeploy if needed.

## 5. First run checklist

1. Sign in with Google, tick "I am a teacher", enter your teacher access code.
2. Create a group, note its join code.
3. Create a practice set (set opens/deadline), import `public/question-template.csv`.
4. Sign in as a student in another browser or profile, enter the group code, do the set.
5. Check the scores table on the group page.

## CSV columns

`type, prompt, option_a..option_d, correct (A to D), language (python or javascript), code, starter_code, tests, pairs, points`

- types: MCQ, MATCHING, ESSAY, WRITE_CODE, FIND_ERROR, GUESS_OUTPUT
- MATCHING pairs: `term::definition||term::definition`
- WRITE_CODE tests: `code to run => expected output`, separated by `;;` or new lines.
  The student's code runs first, then the test line, and the printed output must equal the expected text.
- Programs that read input: add `<<< line1|line2` before `=>`. Example: `<<< 3|4 => 7` feeds the lines 3 and 4 to input().
  Leave the code part empty when the student's program does all the work itself.
- The whole file is rejected if any row has an error, with row numbers shown.

## Navigation and sections

Desktop shows a sidebar; phones show a hamburger menu.

Teacher: **Dashboard** (analytics), **Students** (search, filter by group or status, sort), **Groups** (share code, edit name or members,
delete; each group has tabs for practice sets, exams, materials and students), **Library** (your own materials, practice sets and exams,
kept apart from any group), **Settings** (name and username).

Student: **Dashboard**, **Practice sets**, **Exams**, **Materials**, **Settings** (profile, join another group).

Library items: materials are shared with groups by linking (one file, many groups). Practice sets and exams in the Library are templates:
assigning one to a group makes an independent copy with its own dates, attempts and results.

## Upgrading the database

This version adds owners to materials and exams, a join table for materials, and usernames. If you already ran `npx prisma db push`
with the earlier version and only have test data, run `npx prisma db push --force-reset` (this wipes the data and you start fresh).
On a brand new database, plain `npx prisma db push` is enough. Remember Prisma reads `.env`, not `.env.local`.

## Attempts

Set "Attempts allowed" when creating a practice set or test (1 for the final exam, more for mock exams).
You can change it later on the set's page. The best attempt counts on the teacher dashboard, and every
attempt gets a new random question order. After upgrading, run `npx prisma db push` again.

## Live input() in the code editor

Students type into a terminal below the editor when the program calls `input()` (Python) or `prompt()` (JavaScript).
This needs the page to be cross-origin isolated, which `next.config.mjs` enables for `/student/assessments/*` only.
The assessment link must be a normal link (it is), because the headers only apply on a full page load.
If anything on that page misbehaves, set `LIVE_INPUT=off` in Vercel: input then falls back to a box where the student types
all inputs first, one per line.

## Known limits (test phase)

- Code questions are run and scored in the student's browser. A determined student could tamper with that,
  and hidden tests are visible in the network tab. The teacher can see the submitted code and override scores.
  For high-stakes tests, move execution to a server runner such as Judge0.
- Uploaded materials use unguessable public URLs (anyone with the link can open it). 4 MB per file.
- Questions cannot be edited after creation (delete and re-add).
