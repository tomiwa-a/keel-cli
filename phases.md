# Keel Development Phases

This document outlines the 10-phase roadmap for building Keel, a PR-scoped code alignment platform.

---

## Phase 1: Project Initialization & Foundation (Bun-based)
- [x] **1.1 Directory Structure Setup**: Establish a monorepo setup using Bun workspaces to separate the CLI interface from the core rule-checking libraries.
- [x] **1.2 Environment & Tooling Configuration**: Initialize TypeScript configurations targetting the Bun runtime, along with ESLint (linter), Prettier (formatter), and `bun test` (testing framework).
- [x] **1.3 Basic CLI Interface**: Implement the initial command-line interface utilizing Bun shell utility features or a lightweight tool like `commander` supporting basic flags (`--version`, `--help`).
- [x] **1.4 Logging & Configuration Module**: Build a centralized utility using Bun-native console logging to handle structured stdout/stderr logging, error tracing, and loading of user configuration.
- [x] **1.5 CI/CD Bootstrap**: Configure a GitHub Actions workflow using `oven-sh/setup-bun` to run quality gates (linting, formatting, and `bun test`) automatically on commit.


---

## Phase 2: Policy Markdown Parser
- [x] **2.1 Markdown Policy Schema Definition**: Define the grammar and structural rules for `.keel/policy.md` (e.g. Rule blocks, Type, Severity, From, Forbidden, Message headers).
- [x] **2.2 AST Parser Implementation**: Write a parser utilizing `unified` or `remark` to extract rule definitions from the Markdown AST.
- [x] **2.3 Policy Schema Validation**: Implement validation logic to verify rule fields (e.g., checking if severity is one of `blocker`, `warning`, `info`, and rule types are valid).
- [x] **2.4 CLI Error & Warnings Reporter**: Format parsing/validation errors with specific line numbers and rule highlights to show exactly where the policy contains syntax errors.
- [x] **2.5 Parser Unit Testing**: Add unit tests for successful parsing of complete policies as well as graceful handling of malformed markdown.

---

## Phase 3: Deterministic Policy Compiler
- [x] **3.1 Lockfile Schema Design**: Specify the YAML/JSON schema for `.keel/policy.lock.yaml` mapping out compiled rules, identifiers, and compiler metadata.
- [x] **3.2 AST-to-Lockfile Compiler Engine**: Write the translation logic that maps the human-written Markdown AST to the deterministic lockfile objects.
- [x] **3.3 Rule ID Generation & Path Normalization**: Implement deterministic rule ID hashes (e.g., sha256 of rule content) and clean path/glob normalizations.
- [x] **3.4 `keel compile` CLI Command**: Implement the CLI subcommand to read `.keel/policy.md`, run the compiler, and output `.keel/policy.lock.yaml`.
- [x] **3.5 Compiler Determinism Testing**: Add verification tests ensuring compilation yields identical outputs for identical policy files, invariant of the running platform.

---

## Phase 4: Path & PR Metadata Rule Engines
- [x] **4.1 Glob Path Matching Utility**: Implement glob pattern matching rules (e.g., using `picomatch` or similar) to check file extensions and directories.
- [x] **4.2 PR Metadata Engine**: Create the engine to validate PR titles, body contents, branch names, and metadata against regex/text rules (e.g., checking for linked issue IDs).
- [x] **4.3 Standardized Check Outputs**: Design a uniform structure for rule violations (`RuleViolation`) containing severity, message, rule ID, and target file.
- [x] **4.4 Engine Orchestrator**: Write the run-loop that reads compiled rules from the lockfile and evaluates them against mock PR files and metadata inputs.
- [x] **4.5 Rule Evaluation Testing**: Author integration tests testing multiple edge cases for both path allowed/forbidden scenarios and PR title validations.

---

## Phase 5: AST Parser & TypeScript Import Analyzer
- [x] **5.1 AST Parser Integration**: Configure and integrate a JS/TS parsing module (such as `@babel/parser`, `oxc`, or `typescript` Compiler API).
- [x] **5.2 Import/Require Extractor**: Write static analysis code that inspects ASTs to locate ES import statements, dynamic `import()` calls, and CommonJS `require()` statements.
- [x] **5.3 Path Resolver**: Implement a resolver that maps import paths (including relative paths and custom `tsconfig` paths like `@/*`) to physical file locations on disk.
- [x] **5.4 Scoped Dependency Graph Builder**: Build a module that extracts the import dependencies of only the files changed within a specific commit range or PR.
- [x] **5.5 Resolver Unit Testing**: Test import extraction against standard code layouts, alias setups, and nested monorepo dependencies.

---

## Phase 6: Import Boundary & Required File Engines
- [x] **6.1 Import Boundary Validation Logic**: Write the rule evaluator that intersects the scoped dependency graph with forbidden imports declared in the policy.
- [x] **6.2 Required File Checker**: Implement logic verifying that changes matching path rules are accompanied by changes to other specified patterns (e.g., adding `billing.ts` requires updating `billing.test.ts`).
- [x] **6.3 Severity Handler & Aggregator**: Build the logic that maps import boundary/required file failures to blocker status, warnings, or info states.
- [x] **6.4 `keel check` CLI Command**: Integrate all rule engines (Path, Metadata, Imports, Required Files) under a local execution command `keel check`.
- [x] **6.5 Rule Violation Integration Tests**: Create end-to-end integration tests using a local mock repository containing intentionally invalid import patterns.


---

## Phase 7: GitHub PR Webhook & Ingestion Layer
- [x] **7.1 Webhook HTTP Server Scaffold**: Set up an Express/Fastify server or serverless endpoint to receive incoming payloads from the GitHub App.
- [x] **7.2 Webhook Signature Verification**: Implement secure HMAC-SHA256 signature verification matching secret configurations in the GitHub App registration.
- [x] **7.3 Ingestion Parsing Logic**: Extract changed files list, diff contents, PR title, body description, and branch info from incoming `pull_request` webhook payloads.
- [x] **7.4 Fallback Diff Fetcher**: Write an Octokit API fetcher to retrieve full PR diffs for larger pull requests that exceed standard webhook payload size limits.
- [x] **7.5 Webhook Payload Simulation Tests**: Create a suite of tests simulating standard GitHub PR events to verify correct extraction of metadata.


---

## Phase 8: GitHub Reporter & PR Check Integration
- [x] **8.1 GitHub Status Check Reporter**: Connect with GitHub's Checks API to start check runs and report overall status (queued, in-progress, completed, failed).
- [x] **8.2 Markdown Review Comment Generator**: Write a generator that compiles the final Keel review result into a clean, readable Markdown layout with clear headers.
- [x] **8.3 Inline Code Annotations**: Implement line-level GitHub code annotations pointing developers directly to offending import statements.
- [x] **8.4 Single Comment Upsert Logic**: Add checks to identify if Keel has already commented on the PR, updating the existing comment instead of creating new comment threads.
- [x] **8.5 Webhook-to-Comment Integration Tests**: Perform integration tests verifying the full path from receiving a mock PR webhook to posting a status check and comment.


---

## Phase 9: Keel GitHub Action & Runtime Command Verification
- [ ] **9.1 Standalone GitHub Action Packaging**: Package the CLI tool into a Docker or JavaScript Action so teams can run it entirely within their own runner environment.
- [ ] **9.2 Runtime Command Executor**: Write a secure subprocess execution module to trigger custom developer-configured scripts (e.g. `npm run typecheck`, `npm test`).
- [ ] **9.3 Runtime Result Integration**: Parse logs, exit codes, and output files from runtime commands, feeding them directly into the Keel reports.
- [ ] **9.4 Action Config Schema & Inputs**: Define the input parameters (`policy-path`, `github-token`, etc.) in the Action's `action.yml` manifest file.
- [ ] **9.5 Runner Integration Tests**: Set up a test workflow that references the local action to check its own codebase.

---

## Phase 10: Multi-language Support, AI Suggestions, & Optimization
- [ ] **10.1 Go Import Analyzer**: Create a Go analyzer utilizing standard library modules (`go/parser`, `go/ast`) to map Go import boundaries.
- [ ] **10.2 Python Import Analyzer**: Create a Python analyzer using Python's `ast` parsing library to trace imports and modules.
- [ ] **10.3 `keel suggest` CLI Command**: Implement the AI suggestions command using LLM APIs to read workspace structures and suggest initial `.keel/policy.md` files.
- [ ] **10.4 Import Graph Caching Engine**: Design caching mechanisms that save previous file hashes to avoid re-parsing unchanged files during successive PR builds.
- [ ] **10.5 Codebase Optimization & Release**: Profile AST parsing speeds, optimize dependency checks for large monorepos, and bundle the CLI for release.
