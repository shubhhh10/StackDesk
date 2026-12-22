# Contributing

Use Node 24, a feature branch and a clean demo tab. Read the domain rules in docs/architecture.md. A small change should include the failing example, the fix and a test. For UI changes include keyboard steps, a narrow viewport check and screenshots containing only fictional data.

Run npm ci, npm run lint, npm run typecheck, npm test and npm run build. Run the PostgreSQL test against a new local database for any storage change. Do not point tests at a shared instance. Run the legacy suite if changing Python. Format with npm run format.

For schema changes add the next numbered SQL migration, document backup and rollback and update the command schema and student projection. Never commit .env files, reader information or connection strings. Report security issues privately to the repository maintainer.
