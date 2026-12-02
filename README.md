# EventHive – Event & Ticket Booking API

Express 5 + TypeScript + PostgreSQL (pg, raw SQL) backend.

## Setup
1. `npm install`
2. Create `.env` with DATABASE_URL, JWT_SECRET, JWT_EXPIRES_IN, PORT
3. `npm run dev` (development) or `npm run build && npm start` (production)

## Endpoints
- POST /api/v1/auth/signup, POST /api/v1/auth/login
- POST/GET /api/v1/events, GET/PATCH/DELETE /api/v1/events/:id
- POST/GET /api/v1/bookings, PATCH /api/v1/bookings/:id/cancel