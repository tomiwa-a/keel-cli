# Keel

**Architecture guardrails for AI-era pull requests.**

Keel is a PR-scoped code alignment platform that checks whether a pull request fits your project's architecture, conventions, and intent before a human reviewer opens the diff.

Linters check style.

Tests check correctness.

Keel checks whether the code belongs.

---

## Why Keel exists

AI has made it easier than ever to ship code quickly.

That speed is powerful, but it creates a new problem: teams can now generate code faster than they can review whether it actually fits the project.

A pull request can compile, pass tests, and still be wrong for the codebase.

Common examples:

- UI code imports directly from the database layer.
- A billing task unexpectedly modifies authentication.
- A new provider ignores the existing adapter pattern.
- A feature adds files in the wrong module.
- A PR passes CI but violates the architecture the team agreed on.
- A reviewer leaves the same comments every sprint.

Existing tools mostly enforce correctness.

Keel enforces alignment.

---

## What Keel does

Keel reads your project policy, analyzes pull requests, and reports whether the changes respect your architecture guardrails.

It checks:

- changed files
- imports and dependencies
- module boundaries
- naming conventions
- required companion files
- task or issue scope
- build/typecheck/test results
- architectural drift
- implementation alignment with the PR intent

Keel is designed to work like a senior engineer reviewing the shape of the change, not just the syntax.

---

## Core idea

Keel turns human-readable engineering standards into deterministic pull request checks.

```
.keel/policy.md
        ↓
Keel compiler
        ↓
.keel/policy.lock.yaml
        ↓
PR analysis engine
        ↓
GitHub status check + PR comment
```

The policy file is written for humans.

The lockfile is generated for machines.

AI can help suggest rules, but enforcement is deterministic.

---

## Example

A team writes this in `.keel/policy.md`:

```markdown
## Rule: Frontend cannot import database code

Type: import-boundary
Severity: blocker

From:

- src/app/\*\*
- src/components/\*\*
- src/features/\*\*

Forbidden:

- src/server/db/\*\*

Message:
Frontend code should call API routes or server actions instead of importing database code directly.
```

Keel compiles it into `.keel/policy.lock.yaml`:

```yaml
rules:
  - id: frontend-cannot-import-database
    type: import-boundary
    severity: blocker
    from:
      - src/app/**
      - src/components/**
      - src/features/**
    forbidden:
      - src/server/db/**
    message: Frontend code should call API routes or server actions instead of importing database code directly.
```

Then a developer opens a PR with:

```tsx
// src/components/UserCard.tsx
import { db } from "@/server/db";
```

Keel comments on the PR:

```
❌ Keel guardrail failed

Rule:
Frontend cannot import database code

File:
src/components/UserCard.tsx

Violation:
src/components/UserCard.tsx imports src/server/db/index.ts

Why:
Frontend code should call API routes or server actions instead of importing database code directly.
```

---

## What makes Keel different

Most tools answer:

> Does this code compile?

Keel answers:

> Does this code follow how this project is supposed to be built?

| Tool                  | Checks                                              |
| --------------------- | --------------------------------------------------- |
| ESLint / Ruff         | Syntax, style, local lint rules                     |
| Prettier / gofmt      | Formatting                                          |
| SonarQube / CodeQL    | Bugs, smells, security                              |
| CI                    | Tests, builds, typechecks                           |
| GitHub Copilot Review | General AI code review                              |
| **Keel**              | Architecture, boundaries, project policy, PR intent |

---

## Project goals

Keel aims to help teams:

1. reduce repeated PR review comments,
2. prevent architectural drift,
3. make unwritten conventions explicit,
4. keep AI-generated code aligned with project structure,
5. give senior engineers a way to encode project knowledge,
6. review PRs faster without lowering standards.

---

## How it works

```
Developer opens PR
        ↓
Keel receives GitHub webhook
        ↓
Keel fetches changed files and diff
        ↓
Keel loads .keel/policy.lock.yaml
        ↓
Language analyzers inspect changed files
        ↓
Keel builds a PR impact graph
        ↓
Guardrail engine runs checks
        ↓
Keel posts GitHub status + PR comment
```

---

## Architecture

```
┌──────────────────────┐
│      GitHub PR        │
└──────────┬───────────┘
           │ webhook
           ▼
┌──────────────────────┐
│   Keel GitHub App     │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│  PR Ingestion Layer   │
│  - changed files      │
│  - diff metadata      │
│  - PR title/body      │
│  - linked issue/task  │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│  Analysis Engine      │
│  - path checks        │
│  - import graph       │
│  - symbol extraction  │
│  - runtime checks     │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ Guardrail Engine      │
│ - blocker             │
│ - warning             │
│ - info                │
└──────────┬───────────┘
           │
           ▼
┌──────────────────────┐
│ GitHub Reporter       │
│ - status check        │
│ - PR comment          │
│ - annotations         │
└──────────────────────┘
```

---

## Policy files

Keel uses two policy files.

```
.keel/
├── policy.md
└── policy.lock.yaml
```

### `policy.md`

Human-readable project policy.

This is where the team writes rules in a format that is easy to understand and review.

### `policy.lock.yaml`

Generated deterministic policy.

This is the file Keel actually enforces. It is generated from `policy.md` by the Keel compiler.

The lockfile exists so PR checks are stable and repeatable.

AI can suggest rules, but AI is not required for enforcement.

---

## Determinism model

Keel separates rule authoring from rule enforcement.

```
AI suggestions       → optional
Human review         → required
Policy compilation   → deterministic
PR enforcement       → deterministic
```

Commands:

```bash
keel suggest    # optional AI-assisted rule suggestions
keel compile    # deterministic policy.md → policy.lock.yaml
keel check      # deterministic PR/local check
```

`keel compile` does not call an LLM.

Given the same `policy.md`, compiler version, and repository structure, it should produce the same `policy.lock.yaml`.

---

## Guardrail severities

Every rule has a severity.

| Severity  | Behavior                              |
| --------- | ------------------------------------- |
| `blocker` | Fails the PR check                    |
| `warning` | Comments on the PR but does not block |
| `info`    | Appears in the Keel report only       |

Recommended usage:

- Use `blocker` for deterministic, low-false-positive rules.
- Use `warning` for rules that need human judgment.
- Use `info` for observations and suggestions.
- Use AI checks as advisory first, not blockers.

---

## Supported guardrails

### 1. Path rules

Control where files can be added or modified.

```markdown
## Rule: Billing changes stay in billing module

Type: path-scope
Severity: warning

When PR title contains:

- billing
- payment
- subscription

Allowed:

- src/features/billing/\*\*
- src/server/billing/\*\*
```

### 2. Import boundaries

Prevent invalid dependencies between layers or modules.

```markdown
## Rule: UI cannot import server database code

Type: import-boundary
Severity: blocker

From:

- src/app/\*\*
- src/components/\*\*

Forbidden:

- src/server/db/\*\*
```

### 3. Naming conventions

Enforce file, directory, or symbol naming.

```markdown
## Rule: React components use PascalCase

Type: naming
Severity: warning

Files:

- src/components/\*_/_.tsx

Convention:

- PascalCase
```

### 4. Required files

Require tests, schemas, docs, or changelog updates.

```markdown
## Rule: New services require tests

Type: required-file
Severity: warning

When changed:

- src/server/\*_/_.service.ts

Require one of:

- "\*.test.ts"
- "\*.spec.ts"
```

### 5. PR metadata

Require task IDs, linked issues, or migration notes.

```markdown
## Rule: PR must reference a task

Type: pr-metadata
Severity: blocker

Require:

- task-id
```

---

## Language support

Keel is designed as a language-agnostic rule engine with language-specific analyzers.

```
TypeScript files → TypeScript analyzer
Go files         → Go analyzer
Python files     → Python analyzer
                         ↓
              normalized project graph
                         ↓
                shared guardrail engine
```

The rule engine is shared.

Only parsing and import resolution are language-specific.

### Planned language support

| Language                | Status  |
| ----------------------- | ------- |
| TypeScript / JavaScript | Phase 1 |
| Go                      | Phase 2 |
| Python                  | Phase 3 |
| Java                    | Later   |
| C#                      | Later   |
| Rust                    | Later   |

---

## PR impact graph

Keel builds a scoped graph of what the PR changed.

Example:

```
PR #42: Add Paystack support

Changed files:
- src/server/billing/paystack-provider.ts
- src/features/billing/payment-form.tsx
- src/server/auth/session.ts

Impact:
- Billing module changed
- Auth module changed unexpectedly
- New provider added
- No test added for provider
- UI imports server SDK directly
```

This lets Keel review the change like a product engineer:

- What changed?
- Which modules are affected?
- Does it match the task?
- Does it respect the architecture?
- Does it follow existing patterns?
- Did it introduce drift?

---

## Runtime checks

Keel can also run or consume runtime checks.

Examples:

```yaml
runtime:
  checks:
    - name: Typecheck
      run: npm run typecheck

    - name: Unit tests
      run: npm test

    - name: Build
      run: npm run build
```

For safety, runtime checks should run inside CI, not on Keel's own servers.

The recommended model is:

```
Keel GitHub App + Keel GitHub Action
```

The GitHub Action runs in the repository's CI environment and reports results back to Keel.

---

## GitHub integration

Keel integrates with GitHub through:

- GitHub App installation
- pull request webhooks
- commit status checks
- PR comments
- optional GitHub Action
- repository policy files

---

## Example PR comment

```
Keel Review

Status: Blocked

Summary:
This PR mostly implements billing changes, but it introduces an unexpected dependency from the frontend into the server database layer.

Blockers:
1. Frontend cannot import database code
   File: src/features/billing/payment-form.tsx
   Import: src/server/db

Warnings:
1. Billing PR touches auth module
   File: src/server/auth/session.ts
   Reason: PR title and task scope suggest this should stay within billing.

2. New provider has no test
   File: src/server/billing/paystack-provider.ts

Runtime:
✅ Typecheck passed
✅ Unit tests passed
✅ Build passed

Recommendation:
Fix the database import and explain or remove the auth change.
```

---

## MVP scope

The first version of Keel focuses on GitHub and TypeScript projects.

### Phase 1

- GitHub App
- PR webhook receiver
- changed file detection
- `.keel/policy.md`
- deterministic compiler
- `.keel/policy.lock.yaml`
- path rules
- import boundary rules for TypeScript/JavaScript
- naming rules
- required file rules
- GitHub status check
- PR comment reporter

### Phase 2

- Keel GitHub Action
- runtime command checks
- Go analyzer
- project graph cache
- better annotations

### Phase 3

- AI-assisted rule suggestions
- AI advisory review summaries
- pattern consistency warnings
- task/issue scope checks
- dashboard

---

## Non-goals

Keel is not trying to replace:

- CI
- linters
- formatters
- GitHub reviews
- static security scanners
- human reviewers

Keel complements them by enforcing project-specific architecture and alignment rules.

---

## Development status

Keel is experimental.

The current goal is to prove one loop:

```
Define policy
→ open PR
→ Keel analyzes changes
→ Keel blocks or warns with a clear reason
```

---

## Local development

```bash
git clone https://github.com/tomiwa-a/keel.git
cd keel

pnpm install
pnpm dev
```

---

## Example policy

```markdown
# Keel Policy

## Rule: Frontend cannot import database code

Type: import-boundary
Severity: blocker

From:

- src/app/\*\*
- src/components/\*\*
- src/features/\*\*

Forbidden:

- src/server/db/\*\*

Message:
Frontend code should call API routes or server actions instead of importing database code directly.

## Rule: New services require tests

Type: required-file
Severity: warning

When changed:

- src/server/\*_/_.service.ts

Require one of:

- "\*.test.ts"
- "\*.spec.ts"

Message:
New backend services should include tests.

## Rule: PR must reference a task

Type: pr-metadata
Severity: blocker

Require:

- task-id

Message:
Every PR must reference a task or issue ID.
```

---

## Roadmap

- [ ] GitHub App setup
- [ ] Pull request webhook ingestion
- [ ] Policy markdown parser
- [ ] Deterministic policy compiler
- [ ] Policy lockfile generation
- [ ] Path rule engine
- [ ] TypeScript import analyzer
- [ ] Import boundary engine
- [ ] Required file rules
- [ ] GitHub PR comments
- [ ] GitHub status checks
- [ ] GitHub Action runner
- [ ] Go analyzer
- [ ] AI-assisted policy suggestions
- [ ] Project graph cache
- [ ] Dashboard

---

## Why the name Keel?

A keel keeps a ship stable and aligned while it moves forward.

Keel does the same for a codebase.

It lets teams ship quickly without drifting away from the architecture that keeps the project maintainable.

---

## License

MIT
