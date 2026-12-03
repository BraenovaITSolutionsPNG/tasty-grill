# Tasty Grill — MEAN Stack

This project is a **MEAN** application:

- **M**ongoDB (Mongoose ODM)
- **E**xpress (Node.js REST API)
- **A**ngular (frontend SPA)
- **N**ode.js

## Layout

```
server/    Express + Mongoose API (TypeScript)
client/    Angular application (TypeScript)
```

## Getting started

```bash
npm install
cp .env.example .env        # then edit MONGODB_URI / JWT_SECRET
npm run seed                # optional demo tenant + starter menu
npm run dev                 # server on :4000, Angular on :4200
```

## Scripts

```bash
npm run dev          # run server + client together
npm run dev:server   # API only (http://localhost:4000)
npm run dev:client   # Angular only (http://localhost:4200)
npm run build        # build both
npm run start        # serve the built API
npm run seed         # seed demo data
npm run lint         # lint both workspaces
```

## Domain notes

- Multi-tenant: every restaurant-scoped document carries `restaurantId`; the API
  scopes every query to the signed-in user's active staff memberships.
- Currency is **PGK (Kina)** with a `K` prefix everywhere.
- Auth is **JWT + bcrypt**; the token is sent as a Bearer token by the Angular
  HTTP interceptor.