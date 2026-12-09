# MongoDB Setup Guide

1. Install and start MongoDB locally (or provision MongoDB Atlas).
2. Update `backend/.env`:
   ```env
   STORAGE_TYPE=mongodb
   MONGODB_URI=mongodb://localhost:27017/smartcolony
   ```
3. Run the migration script if moving existing JSON data:
   ```powershell
   cd backend
   npm run migrate:mongo:dry
   npm run migrate:mongo
   ```
4. Restart the NestJS backend (`npm run start:dev` or `npm run start:prod`).
