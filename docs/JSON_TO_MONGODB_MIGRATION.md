# JSON to MongoDB Migration Guide

Use `backend/scripts/migrate-json-to-mongo.ts` to migrate all entity JSON files into MongoDB collections while preserving UUIDs, timestamps, and foreign-key relationships.

## Commands
- **Dry Run** (validates all JSON files without touching MongoDB):
  ```powershell
  cd backend
  npm run migrate:mongo:dry
  ```
- **Live Migration** (creates a pre-migration backup in `storage/json/backups/` and inserts non-duplicate records):
  ```powershell
  cd backend
  npm run migrate:mongo
  ```
