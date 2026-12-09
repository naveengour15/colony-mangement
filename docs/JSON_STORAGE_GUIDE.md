# JSON Storage Guide

When `STORAGE_TYPE=json`, `JsonStorageProvider` stores each entity in its own file under `JSON_STORAGE_DIR` (default `../storage/json/`).

## Features
- **Entity-wise separation**: 25 distinct `.json` files (e.g., `users.json`, `tenants.json`, `maintenance_bills.json`, `smart_utilities.json`, `audit_logs.json`).
- **Concurrency safety**: Per-collection async promise queue prevents race conditions during parallel writes.
- **Atomic writes & Backups**: Writes to a temporary file and renames atomically, after saving `<collection>.bak.json` in `backups/`.
- **Corrupt file recovery**: Invalid JSON is automatically backed up to `backups/<collection>.corrupted.<timestamp>.json` and re-initialized safely.
- **Soft deletes**: `delete(col, id, { soft: true })` sets `deletedAt` and `restore(col, id)` clears it.
