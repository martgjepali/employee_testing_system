# Employee assessments

The home page is the bilingual sample workspace. The pilot workspace at `/pilot` uses server-side accounts, assignments, scoring, and results.

## Run the pilot locally

Use Node.js 22.13 or later for the built-in SQLite driver.

1. Copy `.env.example` to `.env.local`.
2. Set `ASSESSMENT_ADMIN_EMAILS` to a comma-separated list of administrator email addresses.
3. Set `ASSESSMENT_LOCAL_MAIL=1` to print one-time sign-in links to your development terminal. This option works only with `next dev` and a loopback HTTP origin.
4. Run `npm run dev` and open `http://localhost:3000/pilot`.
5. Request your administrator sign-in link. In the pilot workspace, add an employee and prepare a question bank. New sessions require exactly 100 questions with six choices and one correct answer each. For a rehearsal, the Question bank can add 100 bilingual sample questions, 20 per subject. Create and open a session, then send the employee’s invitation from the session.
6. Open the employee link in a private browser window to keep the administrator signed in. Submit the assessment, then close the session from the administrator window to release the result. Results also release after the scheduled closing date in the configured firm time zone.

The demo and pilot use separate data. A pilot starts empty.

The result detail shows mistakes by subject in the selected assessment and across the employee’s available assessments. Select a mistake count to see the incorrect answers in that subject. Existing sessions retain their original question format.

## Real inbox delivery

Set `ASSESSMENT_ORIGIN` to the app’s HTTPS origin. Set `ASSESSMENT_FROM` to an address on your verified Resend sending domain and `RESEND_API_KEY` to your sending key. Store both configuration and credentials in the deployment environment. [Resend email API documentation](https://resend.com/docs/api-reference/emails/send-email)

Set `ASSESSMENT_DATABASE_PATH` to a writable persistent volume on a single Node.js server. Back up the SQLite database with a SQLite-aware backup process. The default time zone for testing windows is `Europe/Tirane`. Assessment windows include the entire closing day.

## Checks

- `npm run build` checks the production build.
- `npm run lint -- app` checks the application source.

Automatic emails containing assessment results, Excel and PDF exports, and device kiosk mode are outside this pilot.
