# Architecture and design decisions

This document explains why the system looks the way it does: what each choice buys, and what it costs. It complements the README, which covers what the project is and how to run it. Identifiers such as `<account-id>` and `docintel.example.com` are placeholders.

## Goals and constraints

- **A production-shaped AWS deployment on a personal budget.** Paid resources exist only while a test session runs.
- **No long-lived secrets where they can be avoided:** no AWS keys in CI, no database password in the application.
- **Least privilege everywhere,** including the identity that runs Terraform.
- **Reproducible:** the whole environment is Terraform, and the create-and-destroy routine is rehearsed.
- **Non-goals:** high availability, multi-region, autoscaling. They are listed under [What I would change for production](#what-i-would-change-for-production).

## Request flow: from upload to answer

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as App (ECS task)
  participant S as S3
  participant D as PostgreSQL
  participant M as Model API
  B->>A: POST /api/documents (file)
  A->>S: store the original file
  A->>D: insert the document row
  B->>A: POST /api/documents/{id}/process
  A->>S: read the file
  A->>D: record the extraction result and status
  B->>A: POST /api/documents/{id}/index (rag mode)
  A->>M: embed the chunks
  A->>D: insert chunk vectors
  B->>A: POST /api/documents/{id}/questions
  A->>D: similarity search (rag) or load the text (full)
  A->>M: answer using only the supplied text
  A->>D: store the question and the answer
  A-->>B: answer with the supporting quote
```

**Analyze** runs as a background step (the API returns HTTP 202 and the page refreshes when it finishes). Every question is answered independently, so a conversation cannot leak context from earlier turns or other documents.

The data model has nine tables: the four authentication tables (`user`, `account`, `session`, `verification`) and `documents`, `document_analyses`, `document_chunks`, `questions` and `answers`.

## Decisions and trade-offs

### Compute: one Fargate task behind an ALB

- **Why:** no instances to patch or size, rolling deployments with a circuit breaker that rolls back a failed release, and a health check on `/api/health` (which deliberately does not touch the database, so a database blip does not cause the load balancer to kill healthy tasks).
- **Cost of the choice:** one task means no redundancy, and a failed deployment is visible to users until it rolls back. Autoscaling is not configured.

### Network: public subnets, no NAT gateway

- **Why:** a NAT gateway costs money every hour it exists, and the tasks need outbound access to the model APIs, ECR, S3, logs and secrets. Tasks therefore run in public subnets with public IPs, but **inbound** traffic reaches them only from the load balancer's security group on one port. S3 traffic goes through a gateway endpoint.
- **Cost of the choice:** outbound access is open, and the tasks have public IPs. A hardened design would use private subnets with a NAT gateway or interface endpoints, and pay for them.
- The database lives in private subnets and accepts connections only from the app's security group.

### Database: RDS PostgreSQL 16 with pgvector

- **Why PostgreSQL with pgvector:** one engine holds relational data and embeddings, so retrieval, ownership checks and the rest of the application share a transaction boundary, and there is no second system to operate.
- **Dev-appropriate settings:** `db.t4g.micro`, single AZ, one day of backups, no final snapshot, no deletion protection. These make teardown fast and cheap, and are not production settings.

### Database access: IAM authentication and a restricted role

- **Why:** the app holds **no database password**. It asks the AWS SDK for a short-lived token (valid for 15 minutes) each time the pool opens a connection, and RDS verifies it against the task role's `rds-db:connect` permission for exactly one database user on exactly one instance.
- **The role:** `docintel_app` can read and write rows. It cannot alter or drop tables, create roles, or touch other schemas.
- **Migrations are separate:** a one-off ECS task, built from a minimal image, applies migrations with the RDS-managed master secret and creates or updates the app role. The long-running app never sees master credentials.
- **TLS is verified,** not merely enabled: the image carries the regional RDS CA bundle and the client requires a valid chain.
- **Cost of the choice:** token creation adds work to the first connection. In the deployed environment the very first readiness check timed out against its 2-second allowance, and the next six all passed in 0.28 to 1.52 seconds. Pre-warming the pool at startup would remove the first-call blip.

### Secrets: only two

The application secrets (the session-signing secret and the model API key) live in one Secrets Manager secret. The task definition references those two values and nothing else. The database master secret is created and rotated by RDS and is readable only by the migration task's execution role.

### Redis as a sidecar

- **Why:** the app needs a cache and rate-limit counters. A sidecar costs nothing extra and starts with the task. It is configured as a pure cache (64 MB, eviction when full, no persistence).
- **Cost of the choice:** state is per task. With more than one task, rate-limit counters would not be shared and each task would enforce its own limit. A managed Redis service would fix that and add a recurring cost.

### Login throttling behind a proxy

Better Auth rate-limits by client IP, but behind a load balancer the IP is in `X-Forwarded-For`, a header the client can forge. The ALB **appends** the real client address as the last entry, so the app trusts only that last entry, stamps it on a private header, and rate-limits on it (10 attempts per 10 minutes in front of Better Auth's own limiter). This was tested against the deployed stack with a forged first entry, and the forged request was limited too.

### Browser protections

A strict content security policy, HSTS, frame denial, `nosniff`, a restrictive referrer policy, a permissions policy, and COOP/CORP headers are set in the application, and API responses are marked `no-store`. The ALB additionally drops invalid headers and no longer sends its `Server` header. One compromise is documented: the policy allows inline scripts, because the framework's Cache Components rendering prevents per-request nonces.

### Terraform in layers, with switches

Resources fall into three groups:

1. **Always on, free or negligible:** network, registries, certificate, secrets, alert topic, CI role, budget, and the audit trail.
2. **Database layer** (`enable_database`).
3. **App layer** (`enable_app`): the service, load balancer, alarms and dashboard.

Turning a switch off removes that layer, so a plain `terraform apply` with no switches destroys everything that costs money. That is deliberate: it makes "I forgot to tear it down" the unlikely failure. Teardown order matters (app layer first, then the database), and the sequence is rehearsed.

### Two Terraform stacks, and why the audit trail moved

- `terraform/bootstrap` (administrator-applied, rarely) creates the permission boundary, the **deploy role**, and the **audit trail**.
- `terraform/environments/dev` (applied routinely) runs **through the deploy role**.

**The deploy role** can manage this project's resources in one region, and cannot create compute instances, IAM users, or read secret values. A role can only be created with the boundary attached; only one managed policy can be attached to project roles; and explicit denies prevent removing a boundary, editing the role itself, or altering the audit trail. The permission list was derived from 86 write actions recorded in CloudTrail during earlier deployments (79 covered by the policy, 7 intentionally left to a person or CI), checked by a coverage script, and then exercised with 33 simulation checks and real API calls.

**The audit trail moved after an incident.** The deploy role originally managed the audit bucket, and a mistaken run planned to remove the bucket's policy, which stopped log delivery for about eleven minutes. Nothing was lost, since the trail retries delivery and Event History is separate, but it showed a design flaw: **the identity being audited must not be able to weaken the audit.** The trail and its bucket now live in the administrator-applied stack, and the deploy role has explicit denies on them.

### Observability

Seven alarms notify an e-mail topic, backed by two log-derived metrics and one dashboard:

| Alarm | Detects |
|---|---|
| No healthy targets | The service is down (missing data counts as breaching, so each new deployment produces one expected ALARM/OK pair) |
| Target 5xx, load balancer 5xx | The app or the load balancer returning errors |
| Slow responses (p95) | Latency over 3 seconds for 15 minutes |
| CPU, memory | Sustained pressure on the task |
| Application errors | Three or more unexpected errors in five minutes, from a log filter |

Model-call failures are counted by a separate log metric and shown on the dashboard.

### CI/CD and supply chain

- **GitHub Actions authenticates to AWS with OIDC,** so there are no stored AWS keys. The CI role can only push images to the two repositories.
- Images are scanned with Trivy before they are published. The gate fails the build on any **fixable CRITICAL** finding, and lists fixable HIGH ones; findings without a published fix cannot be acted on, and are documented instead.
- Builds apply Debian security updates in the runtime base, which removed every fixable finding. Nine base-image findings remain with no fix available, and one of them (a MiniZip bug reported against `zlib1g`) does not apply because the image has no MiniZip library.
- The runtime image runs as a non-root user, has npm, corepack and yarn removed, and carries a built-in health check.
- Dependabot opens grouped updates. Framework releases (Next.js, the model client) are held until they can be verified in a deployment session.

### Model reliability

Gemini sometimes answers `503` ("high demand"). The client retries three times and then shows a generic, user-safe message, and the failure is counted by the log metric. A second provider (Groq) can be selected with one setting for analysis and full-document answers; embeddings for `rag` mode still come from Gemini. A fallback to a second Gemini model after retries is a small change that was not made.

## Failure modes and how they surface

| Failure | What happens | Where you see it |
|---|---|---|
| Model API unavailable | Retries, then a friendly error; the rest of the app keeps working | Log metric, dashboard |
| Database unreachable | Readiness returns 503; pages that need data fail | Alarm via application errors |
| Task unhealthy | Load balancer stops routing; ECS replaces the task | No-healthy-targets alarm |
| Bad deployment | Circuit breaker rolls back to the last good task definition | ECS service events |
| Someone guesses passwords | `401`s, then `429` from the limiter | Application logs |
| Terraform run through the deploy role is missing a permission | `AccessDenied` naming the action; fall back to the administrator, then add the permission | Terraform output, CloudTrail |

## How it was tested

- **Unit tests (54)** cover the pieces that carry security or correctness weight: header construction, client-IP handling, environment validation, IAM token creation, chunking, evidence extraction and error classification.
- **Local proof of the least-privilege database role:** grants listed per table; the app run as that role through a full upload, process, analyze, ask cycle; table write counters rose by exactly the expected amounts; disabling the role's login made readiness fail, and re-enabling it restored service.
- **IAM:** a coverage script compares the policy with recorded activity, a simulation script asserts what must be allowed and denied, and real API calls confirmed that escalation attempts are refused.
- **Deployed checks:** IAM-token logins, vector retrieval, headers, throttling behind the load balancer, the audit trail, and a verified teardown.

## What I would change for production

- Run at least two tasks across two availability zones, with autoscaling, and a multi-AZ database with deletion protection and snapshots.
- Put tasks in private subnets, and add a WAF in front of the load balancer.
- Replace the Redis sidecar with a managed Redis so limits and caches are shared.
- Remove the standing administrator user in favour of single-sign-on with short-lived administrator sessions.
- Pre-warm the database pool at startup, add a fallback model, and add alarm routing beyond e-mail.
- Verify Next.js and the model client upgrades in a deployment session, and load-test before claiming any capacity numbers.
