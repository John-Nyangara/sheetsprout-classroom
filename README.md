# SheetSprout Classroom

SheetSprout teaches Google Sheets through 16 guided lessons and three projects. Learners can check formulas, turn in homework and read tutor feedback. Tutors can set deadlines, review saved work, return assignments for revision and export class results.

## Try the classroom on this computer

Use Node.js 24. From the project folder run the following commands.

```sh
npm --prefix netlify-app ci
npm --prefix backend ci
npm --prefix backend run dev
```

Open [the local classroom](http://127.0.0.1:8792). Use `tutor@example.test` with password `practice-demo`. Add a learner with the email `learner@example.test`, assign a lesson, then sign out. Use the learner email with the same practice password. Open **My work** to complete and turn in the task.

This preview uses fictional accounts and a temporary PostgreSQL database on the local computer. The records disappear when the preview stops. Use Ctrl+C to stop the preview. The separate `SheetSprout.html` file also opens directly for browser-only practice with no server. Anyone with access to those local profiles can switch views.

## Deploy a new classroom

Keep the repository private. Only the compiled frontend in `netlify-app/dist` belongs on the public website.

1. In [Netlify](https://app.netlify.com/) import the GitHub repository. The root `netlify.toml` sets the frontend base, build and publish folders. Reserve the final site name and copy the HTTPS site origin. The first deploy opens individual practice until you set the API address. The `/practice/` page always stores progress in that browser only. It does not send homework to the tutor.
2. Create a new [Supabase project](https://supabase.com/dashboard/new) near the Render region. Store the database password privately. In Authentication, create a confirmed tutor user with your own email. Copy the account UUID. Set the Site URL and allowed redirect URL to the Netlify URL. Leave email confirmation enabled for signups.
3. Create a [Render Blueprint](https://dashboard.render.com/blueprint/new) from this repository. Select the main branch and use the included `render.yaml`. Set the values listed below in the Render environment. The server prepares a private PostgreSQL schema on startup. Keep this schema outside Supabase's exposed schemas.
4. Check the Render service URL ending in `/health` for `{"ok":true}`. Set `RENDER_API_URL` on Netlify to the Render HTTPS service origin, without a trailing slash or path. Rebuild Netlify.
5. Sign in as the tutor, add one learner and assign a short lesson. Sign in as that learner in another browser, turn it in, and verify that the tutor can send feedback. Check this workflow before retiring any previous classroom.

### Render settings

| Key | Value |
| --- | --- |
| APP_ORIGIN | The exact Netlify HTTPS origin where the class signs in |
| SUPABASE_URL | HTTPS project URL from Supabase |
| SUPABASE_PUBLISHABLE_KEY | A key beginning with `sb_publishable_` from Supabase API Keys |
| DATABASE_URL | Private PostgreSQL session pooler URI from Supabase Connect, with the password URL-encoded |
| TUTOR_USER_ID | The tutor's UUID in Supabase Authentication |
| SUPABASE_DB_CA | Optional CA certificate in PEM format if required by the connection. TLS verification stays enabled. |
| EMAIL_LINKS_ENABLED | Optional. Set to `true` only after configuring outgoing email. |

Store database credentials in Render only. The public configuration endpoint returns the Supabase URL, publishable key and whether email links are enabled. The API verifies each user's Supabase access token, uses the configured tutor ID for privileged actions and links a learner profile to its first verified sign-in. Use a dedicated database account that owns the private schema and tables.

For a service created with the Render CLI, you can put private settings such as `DATABASE_URL` in a Render secret file called `sheetsprout.env`. The start command reads it from `/etc/secrets` using Node's environment file format. Use one `KEY=value` per line. A value set directly in the Render environment takes precedence. Keep the file out of the Git repository and the frontend.

### Learner access

For a small class, disable public registration in Supabase and create confirmed learner accounts there after checking each email. Use a separate temporary password for each learner and share it privately. Add the same email to their SheetSprout profile. Creating a profile alone does not send mail or create credentials. The local demo credentials have no production access.

To enable self-registration and password recovery, configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp) and [redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls) in Supabase. Enable new signups and set `EMAIL_LINKS_ENABLED=true` on Render. Keep confirmation required. Only accounts matched to assigned profiles see classroom data.

## Checking changes

Run `npm --prefix backend test` for HTTP, authorization, grading and revision tests against an in-memory PostgreSQL database. Run `npm --prefix netlify-app run build` with the production API URL configured to create a website build. The backend build extracts the lesson rules from `SheetSprout.html` so the browser and server use the same workbook checks. Render starts only `backend/server.mjs`. Its deployment excludes local preview dependencies.

The new database starts empty. Local practice, local previews and separate hosted classrooms have independent records.
