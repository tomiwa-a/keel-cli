# Keel Policy

## Rule: Frontend cannot import database code
Type: import-boundary
Severity: blocker

From:
- src/app/**
- src/components/**
- src/features/**

Forbidden:
- src/server/db/**

Message:
Frontend code should call API routes or server actions instead of importing database code directly.

## Rule: New services require tests
Type: required-file
Severity: warning

When changed:
- src/server/**/*.service.ts

Require one of:
- "*.test.ts"
- "*.spec.ts"

Message:
New backend services should include tests.

## Rule: PR must reference a task
Type: pr-metadata
Severity: blocker

Require:
- task-id

Message:
Every PR must reference a task or issue ID.
