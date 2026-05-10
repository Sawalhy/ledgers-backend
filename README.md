# NestJS SaaS Backend

Minimal multi-company financial backend built with **NestJS**, **Prisma**, and **PostgreSQL** for the Ledgers take-home assessment.

The system supports JWT auth, multi-company membership, company-scoped transactions, and a dashboard endpoint that returns aggregated revenue and expenses.

---

## How to Run the Project

### Prerequisites

- Node.js 18+
- Docker Desktop (for PostgreSQL)
- npm

### Steps

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment**

   Copy the example file once. At minimum, this gives Prisma a `DATABASE_URL` to read; without it, `prisma migrate` and `prisma db seed` will fail with `Environment variable not found: DATABASE_URL`.

   ```bash
   cp .env.example .env
   ```

   The file already contains values that match the bundled `docker-compose.yml`. **Anything you remove from `.env` is automatically replaced by an in-code default**, so you only need to keep entries you want to override.

   | Variable                  | Required?                          | In-code default          |
   | ------------------------- | ---------------------------------- | ------------------------ |
   | `DATABASE_URL`            | **Required** (Prisma reads it directly; no in-code default) | —                        |
   | `JWT_ACCESS_SECRET`       | Optional                           | `"dev_access_secret"`    |
   | `JWT_REFRESH_SECRET`      | Optional                           | `"dev_refresh_secret"`   |
   | `JWT_ACCESS_EXPIRES_IN`   | Optional                           | `"15m"`                  |
   | `JWT_REFRESH_EXPIRES_IN`  | Optional                           | `"7d"`                   |
   | `PORT`                    | Optional                           | `3000`                   |

   These are the only values the application reads from `.env`.

   The Postgres container itself (`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`) is configured separately inside `docker-compose.yml` and is **not** an app-level setting. If you change those values there, update `DATABASE_URL` in `.env` to match.

   > ⚠️ **Production note:** the JWT secret fallbacks are dev conveniences only. In any non-local environment, real secrets must be supplied via environment variables (and ideally validated at boot with a schema like `joi` or Zod).

3. **Start PostgreSQL**

   ```bash
   docker compose up -d db
   ```

4. **Apply the database schema**

   If `prisma/migrations/` already contains migration files (i.e. you cloned a repo where they were committed):

   ```bash
   npx prisma migrate dev
   ```

   If the `prisma/migrations/` folder is empty (first-time setup), bootstrap it with a named initial migration. This generates `prisma/migrations/<timestamp>_init/`, applies it to the DB, and regenerates the Prisma client:

   ```bash
   npx prisma migrate dev --name init
   ```

   > **Why:** the schema lives in `prisma/schema.prisma`, but Postgres only knows about it after a migration is generated and applied. Without this step you’ll see errors like `The table public.Transaction does not exist`.

5. **(Optional) Seed sample data for manual exploration**

   E2E tests reset and reseed automatically, so this is only needed if you want pre-populated users/companies/transactions for browsing the API by hand:

   ```bash
   npx prisma db seed
   ```

6. **Start the backend**

   ```bash
   npm run start:dev
   ```

The API listens on `http://localhost:3000` by default.

### Run the test suites

| Goal                   | Command                |
| ---------------------- | ---------------------- |
| Unit tests             | `npm run test`         |
| E2E tests (needs DB)   | `npm run test:e2e`     |
| Both                   | `npm run test:all`     |

E2E tests assume PostgreSQL is running and migrated; they reset and reseed the database before every test.

### API Endpoints

| Area         | Endpoint                                           |
| ------------ | -------------------------------------------------- |
| Auth         | `POST /auth/signup`                                |
|              | `POST /auth/login`                                 |
|              | `POST /auth/refresh`                               |
| Companies    | `POST /companies`                                  |
|              | `GET /companies`                                   |
| Transactions | `POST /companies/:companyId/transactions`          |
|              | `GET /companies/:companyId/transactions`           |
| Dashboard    | `GET /companies/:companyId/dashboard`              |

Dashboard response shape:

```json
{
  "totalRevenue": 4150,
  "totalExpenses": 1475
}
```

---

## What Tests Are Being Run

Tests are split into **unit tests** (fast, isolated, mocked dependencies) and **e2e tests** (full Nest app + real Postgres + HTTP).

### Unit Tests

Located alongside the code in `src/**/*.spec.ts`. They construct services manually with **mocked dependencies** so logic is verified without touching the database or Nest's HTTP pipeline.

| Suite                  | What it verifies                                                | What is mocked                                                            |
| ---------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `AuthService`          | Conflict on duplicate email signup                              | `PrismaService` (`user.findUnique`, `user.create`), `JwtService`, `ConfigService` |
| `AuthService`          | Login with valid credentials returns access + refresh tokens    | Same as above; `bcrypt` hash is real to exercise password comparison      |
| `AuthService`          | Invalid refresh token throws `UnauthorizedException`            | Same as above                                                             |
| `CompaniesService`     | `create` issues a Prisma payload with the user as OWNER member  | `PrismaService` (`company.create`)                                        |
| `CompaniesService`     | `listForUser` filters by `memberships.some.userId`              | `PrismaService` (`company.findMany`)                                      |
| `CompaniesService`     | `assertMembership` resolves when membership exists              | `PrismaService` (`membership.findUnique`)                                 |
| `CompaniesService`     | `assertMembership` throws `ForbiddenException` when not a member| `PrismaService` (`membership.findUnique`)                                 |
| `DashboardService`     | Aggregates `REVENUE` and `EXPENSE` totals correctly             | `PrismaService` (`transaction.groupBy`), `CompaniesService.assertMembership` |

**How mocking works:** `PrismaService`, `JwtService`, `ConfigService`, and `CompaniesService` are replaced with plain Jest mock objects (`jest.fn()` for each method used). The service-under-test is constructed directly via `new MyService(prismaMock, ...)` and exercised in isolation.

**Why this style:** services are plain DI classes, so they can be tested without `Test.createTestingModule`. This keeps unit tests fast and focused on business logic, not framework wiring.

### E2E Tests

Located in `test/app.e2e-spec.ts`. They boot the **real** `AppModule`, apply the same global `ValidationPipe` as production, and hit endpoints with **Supertest** against a fresh database (`resetAndSeedTestData()` runs `beforeEach`).

**Nothing is mocked at the application layer** — JWT signing, password hashing, Prisma queries, and SQL all run for real. The only test-side setup is wiping and reseeding rows via Prisma in `prisma/seed-utils.ts`.

| Category            | Test                                                                  | Verifies                                                              |
| ------------------- | --------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Auth flow           | Login + refresh returns both tokens                                   | JWT issuance, refresh path                                            |
| Auth guard          | 401 when no `Authorization` header on protected route                 | `AuthGuard('jwt')` actually rejects unauthenticated calls             |
| Tenant isolation    | 403 dashboard when user is not a company member                       | `assertMembership` enforced                                           |
| Tenant isolation    | 403 transaction creation when user is not a company member            | `assertMembership` enforced on writes too                             |
| Companies CRUD-ish  | User can `POST /companies` then see it in `GET /companies`            | Membership-filtered listing returns own companies                     |
| DTO validation      | Invalid `type` enum on transaction → 400                              | `@IsEnum(TransactionType)` on DTO                                     |
| DTO validation      | Malformed email on signup → 400                                       | `@IsEmail()` on DTO                                                   |
| DTO validation      | Missing `password` on signup → 400                                    | Required-field rule via `@IsString()` + `@MinLength()`                |
| DTO validation      | Unknown extra field on `POST /companies` → 400                        | Global `ValidationPipe` `forbidNonWhitelisted: true`                  |
| DTO validation      | Negative `amount` on transaction → 400                                | `@Min(0.01)` on amount                                                |
| Domain happy path   | Member can create + list company transactions                         | Persistence and tenant-scoped read                                    |
| Domain happy path   | Dashboard returns `4150` revenue / `1475` expenses for seeded company | Prisma `groupBy` aggregation matches deterministic seed data          |

**Determinism:** every test starts from the same baseline (5 users, 3 companies, deterministic membership matrix, 20 transactions). This is why the dashboard expectation can be a hard-coded `4150` / `1475`.

**Validation pipe in tests:** the e2e bootstrap registers the **same** `ValidationPipe` config used in `main.ts` (`whitelist`, `forbidNonWhitelisted`, `transform`). Without this, DTO-rejection tests would not actually exercise the pipe and could produce false positives.

---

## Architecture, Key Decisions, and Trade-offs

This is the most important section. Decisions are split into **what the brief required** and **what I chose** within those requirements, plus the trade-offs each choice carries.

### Architecture overview

```
HTTP request
  -> Controller (thin: HTTP only)
  -> Service (business logic, tenant checks)
  -> PrismaService -> PostgreSQL
```

Folder layout (`src/`):

- `auth/` — signup/login/refresh, JWT strategy, `CurrentUser` parameter decorator, JWT payload type
- `companies/` — company CRUD (create + list) and the shared `assertMembership` primitive
- `transactions/` — company-scoped create/list, depends on `CompaniesService`
- `dashboard/` — Prisma `groupBy` aggregation, depends on `CompaniesService`
- `prisma/` — global `PrismaService` (extends `PrismaClient`)
- `app.module.ts` — composition root (`ConfigModule`, feature modules)
- `main.ts` — bootstrap + global `ValidationPipe`

### Required by the brief

| Area              | Decision driven by the brief                                              |
| ----------------- | ------------------------------------------------------------------------- |
| Stack             | Node + JWT auth + DB (Postgres preferred)                                 |
| Multi-tenant      | Users belong to **multiple** companies → join table required              |
| Transactions API  | Company-scoped create + list                                              |
| Dashboard         | Total revenue and expenses → typed transactions (`REVENUE`, `EXPENSE`)    |

These are not “my” design decisions; they are constraints. The interesting choices are below.

### My engineering choices

1. **NestJS over plain Express**
   - Module/controller/service structure scales better than ad-hoc Express.
   - Built-in DI makes services testable via direct construction with mocks (see unit tests).
   - First-class request validation (`ValidationPipe` + `class-validator`) means validation is enforced at the HTTP boundary, not scattered across handlers.
   - Trade-off: more upfront ceremony than Express. Mitigated because the project still has only ~30 source files.

2. **Prisma over a hand-written data layer**
   - Schema-first source of truth (`prisma/schema.prisma`), generated typed client, straightforward migrations.
   - DB queries stay readable in TypeScript (e.g. `groupBy` in the dashboard).
   - Trade-off: very advanced queries may need `$queryRaw`. None required here.

3. **Tenant safety via a single `assertMembership` primitive**
   - All company-scoped endpoints (transactions, dashboard) call `CompaniesService.assertMembership(userId, companyId)` before reading or writing.
   - Centralizes the rule so it can be unit-tested directly (it is).
   - Trade-off: the rule has to be remembered for every new company-scoped endpoint. A guard like `CompanyMemberGuard` plus a `@CompanyId()` parameter decorator is the natural next step as the API grows.

4. **DTOs + global `ValidationPipe` for input contracts**
   - Class DTOs (`SignupDto`, `CreateTransactionDto`, etc.) describe the shape and rules of every request body.
   - Global pipe runs them with `whitelist`, `forbidNonWhitelisted`, and `transform`. Unknown fields are rejected, query/body strings are coerced (e.g. `@Type(() => Number)`).
   - Trade-off: stricter API contract — clients cannot send extra fields. This is intentional (avoids mass-assignment surprises) and is exercised by an explicit e2e test.

5. **JWT access + refresh, header-based**
   - Access token (15m) + refresh token (7d), both signed.
   - Bearer token in `Authorization` header → no cookie/CSRF surface to manage in this minimal API.
   - Trade-off: stateless tokens are simple but harder to revoke instantly. Production hardening would add refresh-token rotation, server-side revocation, and rate limiting on `/auth/login` and `/auth/signup`.

6. **`AuthGuard('jwt')` directly, no custom guard wrapper**
   - The earlier code had a one-line `JwtAuthGuard extends AuthGuard('jwt')`. It was removed because it added a layer without functionality at the current scope.
   - Trade-off: when extension is needed (custom error message, role checks layered on top), adding a named guard back is a small refactor.

7. **Deterministic e2e tests via reset + reseed**
   - Each e2e test calls `resetDatabase` (FK-safe `deleteMany` order) and re-inserts a fixed dataset, so assertions like `totalRevenue: 4150` can be hard-coded with confidence.
   - Trade-off: assumes `DATABASE_URL` points at a dev/test database. A separate `.env.test` would be the clean production-grade setup.

8. **Thin controllers, business logic in services**
   - Controllers only resolve HTTP inputs (`@Body()`, `@Param()`, `@CurrentUser()`) and delegate.
   - All rules (membership, validation post-pipe, persistence) live in services.
   - Trade-off: a small amount of indirection for very simple endpoints, paid back as soon as a rule needs to be reused (e.g., `assertMembership` is consumed by both transactions and dashboard).

### Cross-cutting trade-off summary

| Choice                                  | Upside                                | Cost / risk                                     | Production next step                                              |
| --------------------------------------- | ------------------------------------- | ----------------------------------------------- | ----------------------------------------------------------------- |
| JWT in `Authorization` header           | Simple, stateless, no CSRF surface    | Hard to revoke instantly                        | Refresh-token rotation, server-side revocation list               |
| Prisma                                  | Fast iteration, type safety           | Edge cases need raw SQL                         | `$queryRaw` for advanced reports / stored procs                   |
| `assertMembership` in service           | Centralized, easy to test             | Must remember per new endpoint                  | `CompanyMemberGuard` + `@CompanyId()` parameter decorator         |
| Global `ValidationPipe` strict mode     | Clean API contracts                   | Less forgiving to client typos                  | OpenAPI/Swagger so the contract is published                      |
| DB-wipe-and-reseed e2e                  | Deterministic assertions              | Assumes a test database                         | Dedicated `.env.test` and a separate Postgres schema/db           |
| No custom guard wrapper                 | Less indirection                      | Future extension needs a small refactor         | Reintroduce `JwtAuthGuard` when adding roles or audit metadata    |

### What I would build next given more time

- Roles beyond membership (e.g. only `OWNER` can rename or invite).
- `PATCH /companies/:id` and richer transaction filtering (date range, type).
- Pagination on `GET .../transactions`.
- Global exception filter for a consistent error JSON shape.
- OpenAPI/Swagger and a structured logger with `requestId` + `userId`.

---

## Seed Data Shape

- 5 users (`user1@example.com` … `user5@example.com`, password `Password123`)
- 3 companies (A, B, C)
- 20 transactions across the three companies
- Overlapping memberships including a non-member case used by tenant-isolation tests
