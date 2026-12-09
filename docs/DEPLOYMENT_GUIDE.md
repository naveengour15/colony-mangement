# Deployment Guide

## Backend (NestJS)
```powershell
cd backend
npm ci
npm run build
npm run start:prod
```
Ensure `JWT_SECRET`, `JWT_REFRESH_SECRET`, `FRONTEND_URL`, `STORAGE_TYPE`, and `JSON_STORAGE_DIR` (or `MONGODB_URI`) are configured in `.env`.

## Frontend (Next.js)
```powershell
cd frontend
npm ci
npm run build
npm run start
```
Set `NEXT_PUBLIC_API_URL` and `NEXT_PUBLIC_BACKEND_ORIGIN` to your deployed NestJS API URL.
