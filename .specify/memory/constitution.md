<!--
Sync Impact Report
- Version change: no prior version -> 1.0.0 (initial adoption of project-specific
  principles from the unresolved scaffold).
- Modified principles: scaffold placeholders -> Behavior Compatibility;
  GraphQL as an Intermediary; Existing Tests as Contracts; Security Parity;
  Incremental, Verifiable Migration.
- Added sections: Architecture Constraints; Development Workflow.
- Removed sections: none.
- Follow-up TODOs: establish the original ratification date; create a feature
  specification for the GraphQL migration and its scope.
-->

# Cafetería Origen Constitution

## Core Principles

### I. Behavior Compatibility
All existing user-visible functionality and documented API behavior MUST be
preserved throughout and after architectural changes. A change to a behavior,
contract, or user flow requires explicit approval in the feature specification,
including its impact and migration plan; it MUST NOT be introduced as an
incidental effect of moving code to GraphQL.

### II. GraphQL as an Intermediary
GraphQL MUST provide the frontend-facing query and mutation layer for the
migration, delegating business operations to the existing service layer.
Resolvers MUST NOT duplicate business rules or access the database directly.
Existing REST endpoints MUST remain compatible while current consumers or
tests depend on them; their deprecation or removal requires explicit approval
and a backwards-compatible migration plan.

### III. Existing Tests as Contracts
The existing functional tests MUST continue to pass and MUST NOT be deleted,
weakened, or rewritten merely to accommodate the migration. Tests may be
changed only to correct a demonstrated test defect, with equivalent behavior
still covered. New GraphQL operations MUST have tests for their behavior and
for relevant authorization and error cases.

### IV. Security Parity
GraphQL MUST preserve the security guarantees of the existing application,
including authentication, authorization, session behavior, input validation,
CSRF protections where applicable, and safe error handling. Every resolver
MUST enforce the same access rules as the operation it exposes; schema
visibility alone is not authorization.

### V. Incremental, Verifiable Migration
The migration MUST proceed in small, reviewable steps. Each step MUST preserve
working behavior, pass the applicable existing tests, and add focused tests
for new GraphQL behavior. Changes MUST be reversible where practical, and
failures MUST be reported rather than hidden by fallback behavior.

## Architecture Constraints

The project uses TypeScript, Express, PostgreSQL, and a static web frontend.
GraphQL MUST fit into this stack without replacing the service layer or
changing data ownership. The schema is the contract between the frontend and
the GraphQL layer; resolvers adapt that contract to existing services. Any
proposed change to these constraints MUST be justified in its feature
specification.

## Development Workflow

Before implementation, the feature specification MUST inventory the existing
features, REST operations, relevant authorization rules, and tests affected
by the work. The baseline functional suite MUST be run before and after the
migration; new behavior MUST be covered by additional focused tests. Reviews
MUST verify behavior compatibility, service-layer reuse, security parity, and
that no existing test was weakened to obtain a passing result.

## Governance

This constitution governs feature specifications, plans, implementation, and
reviews. Amendments MUST be made in a reviewed change that states its
rationale and impact. Every amendment MUST update the version and amendment
date: MAJOR for incompatible principle changes or removals, MINOR for new or
materially expanded principles, and PATCH for clarifications that do not
change requirements. Feature work MUST identify any conflict with these
principles before implementation and resolve it through an approved
constitution amendment or a revised feature scope. Compliance is checked
during planning and code review, including review of test results and
compatibility impacts.

**Version**: 1.0.0 | **Ratified**: TODO(RATIFICATION_DATE): original adoption date unknown | **Last Amended**: 2026-12-16
