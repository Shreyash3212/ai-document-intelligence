# AI Document Intelligence Platform

Upload a PDF, DOCX or TXT file, get an AI analysis of it, and ask questions that are answered **only from that document**, with the supporting quote shown next to each answer. The application runs on AWS (ECS Fargate behind an HTTPS load balancer, RDS PostgreSQL, S3), and the whole environment is built with Terraform and can be created and destroyed on demand.

The project is as much about the engineering around the app as the app itself: least-privilege IAM, passwordless database login, a CI pipeline that scans images before publishing them, and a rehearsed create-and-destroy deployment routine.

> All identifiers in this document (domain, account ID, bucket names) are placeholders such as `<account-id>` and `docintel.example.com`.

## Contents

- [What it does](#what-it-does)
- [Architecture](#architecture)
- [Tech stack](#tech-stack)
- [Security model](#security-model)
- [CI/CD](#cicd)
- [Repository layout](#repository-layout)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Deploy to AWS and tear it down](#deploy-to-aws-and-tear-it-down)
- [What was verified](#what-was-verified)
- [Cost and guardrails](#cost-and-guardrails)
- [Known limitations and next steps](#known-limitations-and-next-steps)
- [Lessons learned](#lessons-learned)

## What it does

- Email and password sign-up and login (Better Auth).
- Upload PDF, DOCX or TXT files up to 10 MB. Files are stored in S3 (or on local disk in development) and their text is extracted.
- **Analyze**: an AI-generated analysis of the document.
- **Ask**: every question is answered independently, using only the document. The answer shows the quoted passage it relied on, and says so when the information is not in the document.
- Two question-answering modes, chosen with `QA_MODE`:
  - `rag`: the document is split into chunks, embedded, stored in PostgreSQL with pgvector, and the most similar chunks are retrieved for each question.
  - `full`: the whole document is placed in the prompt.
- Gemini is the default model provider. Groq can be used for analysis and full-document answers (`LLM_PROVIDER=groq`); embeddings for `rag` mode come from Gemini.
- Redis-backed rate limiting and caching, plus liveness (`/api/health`) and readiness (`/api/health/ready`) endpoints.

## Architecture

```mermaid
flowchart LR
  browser(["Browser"])
  llm["Gemini / Groq API"]
  subgraph aws["AWS, region ap-south-1"]
    subgraph vpc["VPC"]
      subgraph pub["Public subnets"]
        alb["Application Load Balancer<br/>HTTPS, source IP allow-list"]
        task["ECS Fargate task<br/>Next.js app + Redis sidecar"]
      end
      subgraph priv["Private subnets"]
        rds[("RDS PostgreSQL 16<br/>pgvector, IAM authentication")]
      end
    end
    s3[("S3<br/>documents bucket")]
    secrets["Secrets Manager<br/>2 application secrets"]
    obs["CloudWatch<br/>alarms, dashboard, logs"]
  end
  browser -->|HTTPS| alb --> task
  task -->|"IAM auth token over TLS"| rds
  task --> s3
  task --> secrets
  task --> llm
  task -.-> obs
```

- **Network:** one VPC with two public and two private subnets across two availability zones, an internet gateway, and an S3 gateway endpoint. There is no NAT gateway. The load balancer accepts traffic only from an allow-list of source addresses.
- **Compute:** one Fargate task (0.5 vCPU, 1 GB) runs the app container plus a small Redis sidecar. The deployment circuit breaker rolls back a failed release automatically.
- **Database:** RDS PostgreSQL 16 (`db.t4g.micro`, encrypted storage, not publicly accessible) in private subnets. The app connects as a restricted database user with **IAM authentication**: it requests a short-lived token instead of holding a password.
- **Migrations:** a separate one-off ECS task applies migrations with the RDS-managed master secret and creates the restricted app role. The running app never sees the master credentials.
- **TLS:** HTTPS terminates at the load balancer with an ACM certificate. The app verifies the RDS certificate chain using a CA bundle baked into the image.

## Tech stack

| Area | Choice |
|---|---|
| App | Next.js 16 (Turbopack, Cache Components), TypeScript, Tailwind, Zod 4 |
| Auth | Better Auth |
| Data | PostgreSQL 16 + pgvector, Drizzle ORM, `pg` |
| Cache and limits | Redis |
| AI | Gemini (default), Groq (optional) |
| Storage | Amazon S3 (local disk in development) |
| Containers | Multi-stage Docker build; separate `runner` and `migrator` images |
| Infrastructure | Terraform (modular), AWS provider 6.x |
| CI/CD | GitHub Actions with OIDC federation to AWS (no stored AWS keys) |
| Quality | Vitest (54 unit tests), ESLint, strict TypeScript |

## Security model

| Area | Control | How it is checked |
|---|---|---|
| Browser | Content-Security-Policy, HSTS, `X-Frame-Options: DENY`, `nosniff`, Referrer-Policy, Permissions-Policy, COOP/CORP, `Cache-Control: no-store` on API routes | Unit tests for the header builder; headers read from the real HTTPS endpoint |
| Edge | TLS 1.3-capable policy, HTTP redirected to HTTPS, invalid headers dropped, `Server` header removed on both listeners | `curl` against the deployed load balancer |
| Login abuse | Per-client limiter in Redis (keyed on the last `X-Forwarded-For` entry, which the load balancer appends) in front of Better Auth's own limiter | Forged-header test against the deployed stack |
| Database access | App logs in with IAM tokens as a role that can read and write rows only (no schema changes, no `CREATE ROLE`); no database password stored in the task definition | Role privilege tests; task definition shows exactly two secrets |
| Secrets | Two application secrets in Secrets Manager; the database master secret is managed by RDS | Task definition inspection |
| Containers | Non-root user, npm/corepack/yarn removed from runtime images, Debian security updates applied at build time, health check built in | Local image inspection |
| Supply chain | Every image is scanned before publishing; Dependabot with grouped updates; main branch ruleset | CI results |
| CI access to AWS | OIDC role limited to pushing images to two repositories | OIDC check workflow |
| Terraform access | A scoped **deploy role** instead of administrator credentials for day-to-day work (see below) | 33 policy-simulation checks plus real API calls |
| Audit | Multi-region CloudTrail with log-file validation, stored in an encrypted private bucket; the deploy role cannot alter the trail or its bucket policy | Real API call returns an explicit deny |
| Account | Budget alerts, S3 public-access block at account level, a read-only hygiene script | `scripts/account-hygiene.ps1` |

### How the Terraform deploy role works

Terraform is split into two stacks:

- `terraform/bootstrap` is applied rarely, by an administrator. It creates the **permission boundary**, the **deploy role**, and the audit trail.
- `terraform/environments/dev` is applied routinely, **through the deploy role** (one-hour sessions).

The deploy role can manage only this project's resources, in one region. It cannot launch compute instances or functions, cannot create IAM users, and cannot read secret values. Privilege escalation is blocked three ways:

1. A role can only be created if the permission boundary is attached.
2. Only the ECS task-execution managed policy can be attached to project roles.
3. Explicit denies stop it from removing a boundary, editing its own permissions, or changing the audit trail.

The permission list started from the API calls recorded in CloudTrail during earlier deployments, was checked with a coverage script, and was then tested against the real IAM service.

## CI/CD

`.github/workflows/ci.yml` runs two jobs:

1. **Lint, type-check, test, build:** ESLint, `tsc`, Vitest, and a production build.
2. **Build, scan and publish images:** builds both Docker targets, scans them with Trivy, and, on `main` only, pushes them to ECR through an OIDC-assumed role.
   - Trivy lists fixable HIGH and CRITICAL findings, and **fails the build on any fixable CRITICAL** finding. Findings with no published fix are ignored by the gate and documented under [Known limitations](#known-limitations-and-next-steps).
   - Image tags are `<commit>-<run>-<attempt>`.
   - Images are built without provenance attestations so the registry holds plain manifests.

Dependabot opens grouped weekly updates (React with React DOM, Better Auth with its adapters, Next.js with its ESLint config, GitHub Actions). A ruleset on `main` requires the two CI checks; the repository owner can bypass it.

## Repository layout

```text
.github/workflows/        CI pipeline and an OIDC connectivity check
drizzle/                  SQL migrations
public/                   Static assets
scripts/
  migrate.mjs             Applies migrations and creates the restricted app role
  account-hygiene.ps1     Read-only account security checks
  deploy-role-simulation.ps1   IAM policy simulation (allowed and denied cases)
  policy-coverage.ps1     Compares the deploy role with recorded Terraform activity
  terraform-usage.ps1     Summarises recorded API calls from CloudTrail history
src/
  app/                    Pages and API routes (auth, documents, health)
  config/                 Environment parsing and validation
  db/                     Database client, schema, IAM token support
  lib/                    Security headers, client IP handling, helpers
  services/               Analysis, indexing, Q&A, extraction, Redis, model clients
terraform/
  bootstrap/              Permission boundary, deploy role, audit trail (administrator-applied)
  environments/dev/       The application environment
  modules/                network, ecr, database, ecs-cluster, migrator, app-secrets,
                          web, certificate, alerts, observability, github-oidc,
                          budget, audit-trail
Dockerfile                Multi-stage build (runner and migrator targets)
docker-compose.yml        Local Postgres and Redis (plus app and tools profiles)
```

The PowerShell helper scripts take your bucket names from the `DOCINTEL_STATE_BUCKET` and `DOCINTEL_DOCS_BUCKET` environment variables (or from the `-StateBucket` and `-DocumentsBucket` parameters), and run with `powershell -ExecutionPolicy Bypass -File scripts\<name>.ps1`.

## Run it locally

Requirements: Node.js 22, Docker, and a Gemini API key (or a Groq key for `full` mode).

```bash
npm install
docker compose up -d postgres redis      # Postgres on host port 5433, Redis on 6380
# create .env.local (see Configuration), then:
docker compose --profile tools run --rm migrate   # applies migrations, creates the app role
npm run dev                              # http://localhost:3000
```

Quality checks:

```bash
npm test            # 54 unit tests
npx tsc --noEmit    # type check
npm run lint
npm run build
```

Other scripts: `npm run db:generate` creates a migration from schema changes, and `npm run db:migrate` applies migrations with drizzle-kit directly. An `app` profile in `docker-compose.yml` runs the production image against the same Postgres and Redis.

## Configuration

| Variable | Purpose |
|---|---|
| `DATABASE_URL` **or** `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Database connection |
| `DB_AUTH` | `password` (default) or `iam` for token-based login |
| `DB_SSL_CA_FILE` | CA bundle for verified TLS (required for `iam`) |
| `BETTER_AUTH_SECRET` | At least 32 characters |
| `APP_URL` | Public base URL of a deployment |
| `STORAGE_PROVIDER` | `local` or `s3`, with `AWS_REGION` and `AWS_S3_BUCKET` for `s3` |
| `LLM_PROVIDER` | `gemini` (default) or `groq` |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Gemini settings |
| `GROQ_API_KEY`, `GROQ_MODEL` | Required when `LLM_PROVIDER=groq` |
| `QA_MODE` | `rag` (default) or `full` |
| `REDIS_URL` | Redis connection |

The configuration is validated at startup, and an invalid combination fails fast with a readable message.

## Deploy to AWS and tear it down

Costly resources (database, load balancer, service) exist only when switched on, so the environment is created for a test session and removed afterwards.

**One-time setup (administrator credentials):**

1. Create a remote state bucket and a `backend.hcl` for each stack (kept out of git).
2. `terraform/bootstrap`: copy `terraform.tfvars.example` to `terraform.tfvars`, fill in your bucket names, then `terraform init -backend-config=backend.hcl` and `terraform apply`.
3. `terraform/environments/dev`: set the domain, the source-IP allow-list (`alb_allowed_cidrs`), the alert e-mail address (`alarm_email`), `deploy_role_arn`, `permissions_boundary_arn`, and the image tags from your ECR repositories. Add the certificate's DNS validation record at your DNS provider the first time.

**A deployment session** (from `terraform/environments/dev`; quote the `-var` arguments in PowerShell):

```text
terraform apply "-var=enable_database=true"                       # database layer
# run the migration task:  terraform output -raw migrate_run_command
terraform apply "-var=enable_database=true" "-var=enable_app=true"   # app, alarms, dashboard
# point a DNS CNAME at the load balancer, or test with curl --resolve
```

**Teardown (in this order):**

```text
terraform apply "-var=enable_database=true"     # removes the app layer
terraform apply                                  # removes the database layer
```

A plain `terraform apply` with no switches deliberately destroys every paid resource. After teardown, confirm that no load balancer, service, database or public IP address remains, and delete the temporary DNS record.

## What was verified

Checked against the deployed environment, from command output and logs:

| Claim | Evidence |
|---|---|
| The app logs in to RDS with IAM tokens and no stored password | Six consecutive readiness checks returned `database: ok` (0.28 to 1.52 s); the task definition holds exactly two secrets |
| Upload, indexing and vector search work in the cloud | `Document indexing completed` and `Retrieval completed` in the service log |
| Security headers on the HTTPS endpoint | All headers present; no `Server` or `X-Powered-By` header |
| Login throttling behind the real load balancer | Three `401` responses, then `429`; a forged `X-Forwarded-For` is also limited; the limiter's JSON error includes `retry-after` |
| The audit trail records the deploy role | CloudTrail lookups list calls made by the role's session |
| The deploy role works and cannot escalate | Real create, update and delete calls succeeded; creating an unbounded role, attaching an administrator policy, and removing a boundary were each refused |
| Teardown leaves nothing running | Empty results for load balancers, services, databases, addresses and alarms |

Measured teardown durations: ECS service 2 min 40 s, database 1 min 51 s, load balancer 17 s.

Not recorded: browser-side checks from the deployment session (console output on the live site, cookie flags, framing test, alarm e-mail receipt). Treat those as untested for the deployed build.

## Cost and guardrails

The environment is created only for sessions and destroyed afterwards. The always-on parts (network, registries, secrets, CloudTrail, the budget) are free or negligible. While running, cost is dominated by the load balancer, the database instance and one Fargate task.

Guardrails:

- A monthly budget counts **gross usage with credits excluded**, so alerts still fire on an account funded by credits. Budget data refreshes about once a day, so it is a safety net and not a real-time limit.
- CloudTrail records every API call, including Terraform's own.
- `scripts/account-hygiene.ps1` checks root MFA, root access keys, key age, public-access blocks, budgets and trail status.

## Known limitations and next steps

- Single task, single-AZ database, no autoscaling, no WAF. These are acceptable for a demonstration, not for production.
- The content security policy allows inline scripts, because the framework's Cache Components rendering prevents per-request nonces.
- The first database connection after a cold start can exceed the readiness check's 2-second allowance and report `database: down` once. Pre-warming the pool would remove it.
- The Redis sidecar is per task, so the cache is not shared between tasks, and it logs a kernel `overcommit_memory` warning that Fargate does not let you change.
- The administrator user used for bootstrap still has full permissions. It is a break-glass identity, and CloudTrail plus the budget are the compensating controls.
- Newer Next.js and `@google/genai` releases are held back until they can be verified in a deployment session.
- **Accepted image-scan findings:** after the build applies Debian security updates, nine findings remain in base-image OS packages, none with a published fix at the time of scanning (gzip, libacl1, libsystemd0 and libudev1, libtinfo6 and ncurses, perl-base, and a MiniZip issue reported against `zlib1g` that does not apply because the image contains no MiniZip library). No Node package in the image has a finding. Scanners disagree on severity for some packages.
- A dev-tooling advisory remains in `npm audit` (esbuild, reached through `drizzle-kit`); the package is not present in the production image.

## Lessons learned

- **A permission list built from recorded activity can still miss something.** The first teardown through the scoped role failed on deregistering ECS task definitions, which AWS evaluates against all resources and not the project's ARNs. Checking action names was not enough; resource patterns needed testing too, and the simulation script now includes that case.
- **The identity being audited must not be able to weaken the audit.** A refresh glitch led one run to plan the destruction of the audit bucket's policy. Nothing was lost, but the trail was briefly unable to deliver logs. The audit resources now live in the administrator-applied stack, and the deploy role has explicit denies on them.
- **Rehearse destruction as carefully as creation.** Targeted replacement of a VPC fails if the internet gateway is still attached; the environment is rebuilt by tearing down whole layers in order.
- **Read the plan, every time.** A plan that differs from the one you just reviewed is a reason to stop, not to confirm.