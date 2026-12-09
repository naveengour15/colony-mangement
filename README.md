# SmartColony (Next.js + NestJS + TypeScript)

Complete monorepo migration of **SmartColony** with Next.js App Router frontend, NestJS REST API backend, and dual pluggable storage (`JsonStorageProvider` and `MongoStorageProvider`).

## Structure

```text
smartcolony-next/
  backend/        # NestJS TypeScript API + Storage Abstraction + Seed & Migration scripts
  frontend/       # Next.js 15 App Router + TypeScript + Tailwind CSS
  storage/json/   # Entity-wise JSON files (created on seed/runtime)
  docs/           # Complete architecture, API, storage, RBAC & deployment docs
```

## Quick Start (JSON Storage Mode)

### 1. Backend
```powershell
cd backend
npm install
npm run seed
npm run start:dev
```
Runs on `http://localhost:4000/api`.

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Runs on `http://localhost:3000`.

## Default Seeded Credentials
- **President**: Mobile `9800000001` / Password `password`
- **Resident**: Mobile `9800000002` / Password `password`
- **Colony Admin**: Email `admin@shingaporeradhakunj.test` / Password `tenantadmin123456`
- **SuperAdmin**: Email `naveengour15@gmail.com` / Password `superadmin123456`

## Switching to MongoDB
Set in `backend/.env`:
```env
STORAGE_TYPE=mongodb
MONGODB_URI=mongodb://localhost:27017/smartcolony
```
And run `npm run migrate:mongo:dry` followed by `npm run migrate:mongo`.
