# Ping-An Admin Console (`admin-web`)

A web console for Ping-An's administrators and instructors. It uses the **same server**
(`../backend`) as the phone app. All console code is in this `admin-web` folder, on the
branch **`feature/admin-web-setup`**.

Git only shares the code. The database, test account and settings file below live on each
person's own laptop, so do the one-time setup once on yours.

---

## 1. Get the branch

If you already have the repository on your laptop, from its main folder:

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

**Working together on this branch**
- `git pull` before you start, and again before you push.
- If `git push` is refused, run `git pull` first, then push again.
- Never use `git push --force`.
- Run git commands from the main folder (`Pingan-Mobile-App`), and only add console files: `git add admin-web`.

---

## 2. Install

- **Docker Desktop** (must show "Engine running")
- **Java 21** (Temurin 21 from adoptium.net)
- **Node.js 18+**

Windows only, if `npm` says *"running scripts is disabled"*:
`Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned`

---

## 3. One-time setup on your laptop

**a) Database, Redis and RabbitMQ.** Run each line once:

```bash
docker run -d --name pingan-postgres -e POSTGRES_DB=pingan_mobile_app -e POSTGRES_USER=pingan_user -e POSTGRES_PASSWORD=devpassword -p 5432:5432 postgres:16
docker run -d --name redis-fyp -p 6379:6379 redis:7.0
docker run -d --name rabbitmq-fyp -p 5672:5672 -p 15672:15672 rabbitmq:3-management
```

If Docker says a name **is already in use**, that container already exists. Just start it in Docker Desktop.

**b) Server settings.** Create the file `backend/env.properties` with:

```properties
DB_URL=jdbc:postgresql://localhost:5432/pingan_mobile_app
DB_USER=pingan_user
DB_PASSWORD=devpassword
IP_ADDR=0.0.0.0
spring.data.redis.host=localhost
spring.rabbitmq.host=localhost
APP_CORS_ORIGINS=http://localhost:3000
```

**c) Test admin account.** From the `backend` folder (first run takes 5–10 minutes):

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--app.tool=seed-admin --app.seed.admin.email=admin@test.com --app.seed.admin.password=12345678 --app.seed.admin.reset-password=true"
```

(Mac: use `./mvnw` instead of `.\mvnw.cmd`.) Login: **admin@test.com / 12345678**

**d) Console packages.** From the `admin-web` folder: `npm install`

**e) Sample data (optional).** With the server running (step 4), from `admin-web`:
`node scripts/seed-demo.js`

---

## 4. Every day

1. Open **Docker Desktop**. Start `pingan-postgres`, `redis-fyp` and `rabbitmq-fyp` if they're stopped.
2. Terminal 1, from `backend`: `.\mvnw.cmd spring-boot:run`. Wait for **Started ChatApplication**.
3. Terminal 2, from `admin-web`: `npm start`. This opens http://localhost:3000.

The sidebar's bottom corner should say **Server connected** (green).

---

## 5. How the code is organised

```
admin-web/src/
├── api.ts               every server call goes through here
├── App.tsx, Sidebar.tsx layout and navigation
├── Dashboard.tsx, Announcements.tsx, UserManagement.tsx, RoleDialog.tsx, Login.tsx
├── CourseEditor.tsx     Course Studio entry
├── courses/             Course Studio screens, quiz editor, shared ui.tsx
└── *.test.tsx           automated tests (run: npm test, then press a)
```

- Add server calls to `api.ts`, not inside screens.
- Show an error when something fails (`getErrorMessage(err)`); never show fake success.
- Ask for confirmation before anything destructive, naming what will happen.

---

## 6. If something goes wrong

| Problem | Fix |
|---|---|
| `Could not read package.json` / `mvnw.cmd is not recognized` | Wrong folder: `cd admin-web` or `cd backend`. |
| `failed to connect to the docker API` | Open Docker Desktop and wait for "Engine running". |
| Docker: `port is already allocated` (5432) | PostgreSQL is already installed on your laptop and using that port. Stop that PostgreSQL service, or ask for help. |
| Server: `password authentication failed` | Check `backend/env.properties` matches step 3b. |
| Server: `Port 8080 was already in use` | Another server is already running. Close the other terminal, or check Docker for a running backend container. |
| Sidebar says **Server unreachable** | The server isn't running. Check Terminal 1. |
| Picture uploads fail | Expected locally: uploads need the church's storage keys. |
| VS Code keeps showing Gradle / Android errors | Ctrl+Shift+P → "Open Workspace Settings (JSON)" → add `"java.import.gradle.enabled": false` |

---

## 7. Rules

- **Never commit** `.env`, `env.properties` or any file with passwords. The repo is public. Check `git status` first.
- **Test data only.** Never use or paste real member data anywhere, including AI tools.
