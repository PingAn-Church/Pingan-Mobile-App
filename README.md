# Ping-An Admin Console (`admin-web`)

A desktop web console for Ping-An's administrators and instructors. It talks to the
**same Spring Boot server** (`../backend`) as the phone app, under the same rules: the
server makes every permission decision, and the console only hides what a role can't do.

> FYP26 project. Work happens on the branch **`feature/admin-web-setup`**.

---

## 1. Get the code

If you already have the repository:

```bash
git fetch origin
git checkout feature/admin-web-setup
git pull
```

If you don't have it yet:

```bash
git clone https://github.com/PingAn-Church/Pingan-Mobile-App.git
cd Pingan-Mobile-App
git checkout feature/admin-web-setup
```

We both work directly on `feature/admin-web-setup`. To avoid clashes:

1. **Pull before you start**, and again before you push: `git pull`
2. Commit small and often, with a clear message, then `git push`.
3. If `git push` is refused, someone pushed first: run `git pull`, fix any conflict it reports, then push again.
4. **Never** use `git push --force`. It can delete the other person's work.
5. Agree who is working on which screen, so we rarely edit the same file at the same time.

---

## 2. What you need installed

| Tool | Version | Notes |
|---|---|---|
| Docker Desktop | any recent | Runs the database, Redis and RabbitMQ. Must show **"Engine running"**. |
| Java (JDK) | 21 recommended | Temurin 21 from adoptium.net. Java 24 also worked for us. |
| Node.js | 18 or newer | Comes with `npm`. |

**Windows:** if `npm` says *"running scripts is disabled on this system"*, run this once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

---

## 3. One-time setup (local test server)

Everything below runs on **your own laptop** with **test data only**. Never point the console
at the live church server while developing, and never copy real member data into your setup.

### 3a. Start the database, Redis and RabbitMQ (Docker)

Run each line once:

```bash
docker run -d --name pingan-postgres -e POSTGRES_DB=pingan_mobile_app -e POSTGRES_USER=pingan_user -e POSTGRES_PASSWORD=devpassword -p 5432:5432 postgres:16
docker run -d --name redis-fyp -p 6379:6379 redis:7.0
docker run -d --name rabbitmq-fyp -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

If a name "is already in use", that container already exists. Just start it in Docker Desktop.

### 3b. Server settings file

Create **`backend/env.properties`** (it is git-ignored, so it is never committed):

```properties
DB_URL=jdbc:postgresql://localhost:5432/pingan_mobile_app
DB_USER=pingan_user
DB_PASSWORD=devpassword
IP_ADDR=0.0.0.0

spring.data.redis.host=localhost
spring.rabbitmq.host=localhost

# Lets the console (http://localhost:3000) call the server from the browser
APP_CORS_ORIGINS=http://localhost:3000
```

Do **not** edit `backend/env.properties.example`. That is the shared template.

### 3c. Create a test administrator (once)

From the `backend` folder, with the server **not** running:

```powershell
# Windows
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--app.tool=seed-admin --app.seed.admin.email=admin@test.com --app.seed.admin.password=12345678 --app.seed.admin.reset-password=true"
```

```bash
# Mac / Linux
./mvnw spring-boot:run "-Dspring-boot.run.arguments=--app.tool=seed-admin --app.seed.admin.email=admin@test.com --app.seed.admin.password=12345678 --app.seed.admin.reset-password=true"
```

The first run downloads a lot (5–10 minutes). It stops by itself when done.

Test login: **`admin@test.com` / `12345678`** (local test server only).

### 3d. Install the console's packages (once)

```bash
cd admin-web
npm install
```

---

## 4. Every day: start everything

1. Open **Docker Desktop** and make sure `pingan-postgres`, `redis-fyp` and `rabbitmq-fyp` are running.
2. **Terminal 1: server**
   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run      # Mac/Linux: ./mvnw spring-boot:run
   ```
   Ready when you see **`Started ChatApplication`**.
3. **Terminal 2: console**
   ```bash
   cd admin-web
   npm start
   ```
   Opens http://localhost:3000. The sidebar's bottom corner shows **Server connected** (green).

Your data is kept in the `pingan-postgres` container between restarts. **Never delete that
container** (`docker rm`), or the test data is gone.

| Run this… | …from this folder |
|---|---|
| `mvnw spring-boot:run` (server) | `backend` |
| `npm start`, `npm test`, `node scripts/…` | `admin-web` |
| `git status`, `git add`, `git commit` | the main folder (`Pingan-Mobile-App`) |

---

## 5. Demo data (optional)

With the server running, from `admin-web`:

```bash
node scripts/seed-demo.js
```

This creates three church-themed sample courses (one left as a draft) through the real API.
It is safe to run twice, and it refuses to run against anything but `localhost`.

Sample members waiting for approval (fake people, password `x`, they cannot log in):

```bash
docker exec pingan-postgres psql -U pingan_user -d pingan_mobile_app -c "insert into users (first_name, last_name, email, password, is_verified_user, is_admin) values ('伟','陈','chen.wei@test.com','x',false,false), ('Grace','Ng','grace.ng@test.com','x',false,false), ('Joshua','Teo','joshua.teo@test.com','x',false,false);"
```

Sample announcement (its picture shows "unavailable" because it is fake):

```bash
docker exec pingan-postgres psql -U pingan_user -d pingan_mobile_app -c "insert into announcements (title, image_url, announcement_link, created_at) values ('主日崇拜 Sunday Service 10am', 'https://example.com/a1.jpg', 'https://example.com', now());"
```

---

## 6. What's in the console

| Screen | What it does | Who sees it |
|---|---|---|
| **Login** | Real sign-in, automatic token refresh, "session expired" box that keeps unsaved work | Everyone |
| **Overview Dashboard** | Live counts: sign-ups waiting, reports, short answers to grade, members, courses, announcements | Everyone (member/report counts: admins only) |
| **Course Studio** | Courses, sections, video and reading lessons, quizzes with all 5 question types, learner preview, reordering, crash-proof drafts | Everyone |
| **Announcements** | List, publish (picture uploaded first), edit, delete with confirmation | Administrators |
| **User Directory** | Approve sign-ups (bulk), remove approval, give or remove Administrator / Instructor roles | Administrators |

### Code layout

```
admin-web/
├── scripts/seed-demo.js        demo courses for presentations/testing
└── src/
    ├── api.ts                  ALL server calls (one place), token refresh, error messages
    ├── App.tsx                 layout, sign-in state, role-aware screens
    ├── Sidebar.tsx             navigation + live server status
    ├── Login.tsx
    ├── Dashboard.tsx
    ├── Announcements.tsx
    ├── UserManagement.tsx      member approval queue
    ├── RoleDialog.tsx          administrator / instructor roles
    ├── CourseEditor.tsx        Course Studio entry (list ↔ editor)
    ├── courses/
    │   ├── ui.tsx              shared styles, dialogs, cover image
    │   ├── CourseList.tsx
    │   ├── CourseDetailsForm.tsx
    │   ├── CourseContent.tsx   sections, lessons, quizzes
    │   ├── QuizEditor.tsx      quiz settings + question list
    │   └── QuestionForm.tsx    the 5 question types + learner preview
    └── *.test.tsx              automated tests (npm test, then press a)
```

**Conventions**
- Every server call goes through `src/api.ts`. Don't call `axios`/`fetch` from screens.
- Never show success unless the server confirmed it. Show `getErrorMessage(err)` on failure.
- Destructive actions get a confirmation that **names** what will happen.
- The server address comes from `REACT_APP_API_BASE_URL` (default `http://localhost:8080`).

---

## 7. Troubleshooting (things we actually hit)

| Problem | Fix |
|---|---|
| `npm error … Could not read package.json` | You're in the wrong folder. `cd admin-web` first. |
| `.\mvnw.cmd is not recognized` | You're in the wrong folder. `cd backend` first. |
| `npm.ps1 cannot be loaded… scripts is disabled` | See the Windows note in section 2, or use `npm.cmd start`. |
| Docker: `failed to connect to the docker API` | Docker Desktop isn't open. Start it and wait for "Engine running". |
| Server: `password authentication failed for user "your-db-user"` | `backend/env.properties` still has the example values. Replace it with section 3b. |
| Server: `Port 8080 was already in use` | An old `fyp-backend` Docker container is running. `docker stop fyp-backend` then `docker update --restart=no fyp-backend`. Don't kill Docker's own processes. |
| Login always says wrong password | Check the account exists: `docker exec pingan-postgres psql -U pingan_user -d pingan_mobile_app -c "select id, email, is_admin from users;"`. Re-run 3c if needed. |
| `Module not found … does not match the corresponding name on disk` | A file or folder name has different capital letters (e.g. `Courses` vs `courses`). Rename it, then restart `npm start`. |
| Picture uploads fail with "storage is not available" | Expected locally: uploads need the church's cloud storage keys (ask the maintainer for test keys). |
| Sidebar says "Server unreachable" | The server isn't running, or crashed. Check Terminal 1. |

---

## 8. Rules

- **Never commit** `.env`, `backend/env.properties`, `infra/.env` or anything with passwords or keys.
  The repo is public, and CI fails the build if a credential file is tracked. Check `git status` before every commit.
- **Never use real member data** locally, and never paste real member names, messages or phone numbers into an AI tool.
- Only add `admin-web` files in commits unless a change elsewhere is intended: `git add admin-web`.

---

## 9. Status and next steps

**Done:** real login and session handling · announcements · member approval with bulk approve ·
roles · Course Studio (courses, sections, lessons, quizzes, drafts) · live dashboard · role-aware
navigation · live server status · automated tests for the main flows.

**Next (see the problem statement's definition of done):**
- Events (date/time pickers, calendar, check-ins)
- Reported-messages queue and short-answer grading queue
- Pictures and videos library, storage view
- Course Studio stage 3: drag-and-drop, whole-course outline and learner preview
- Chinese interface (DoD 8)
- Deactivate/delete accounts, logging of destructive actions (DoD 7)
- CI, deployment to Vercel, developer docs (DoD 9, 10), and the timed phone-vs-console study (DoD 4)

**Known issues**
- Server: any instructor can edit or delete **any** course; ownership isn't checked. To be raised with the maintainer (server change, not a console change).
- `src/App.test.tsx` is the old Create React App template test and fails. To be replaced when CI is set up.
