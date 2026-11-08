# Database migrations

`initializeAuthSchema()` records the existing idempotent schema bootstrap as `0001_legacy_schema` for databases already in use. Subsequent numbered SQL files are applied in lexical order, each exactly once, inside a transaction. Add future schema changes as `NNNN_description.sql`; do not add new recurring schema changes to application startup code.
