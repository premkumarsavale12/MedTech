# Medical Shop Management System

MedTech is a multi-tenant medical shop and pharmacy management application.

## Features

- User authentication, password recovery, profiles, and role-based access
- Super-admin business management and business-owner switching
- Per-business MongoDB tenant databases
- Products, brands, categories, units, stock history, and godowns
- Sales, POS billing, invoices, held invoices, and sales returns
- Purchases, suppliers, purchase returns, and supplier ledgers
- Customer and supplier payments
- Expenses and expense categories
- Quotations and document management
- GST reports and compliance views
- Staff management
- Sales, inventory, purchase, payment, GST, and expense reports
- CSV export and printable reports
- Notifications and inventory assistant chatbot

## Technology Stack

- Frontend: React 19, Vite, React Router, Axios, Tailwind CSS
- Backend: Node.js, Express, Mongoose
- Database: MongoDB
- Tests: Node test runner, Vitest, React Testing Library
- Deployment: Render and GitLab CI

## Project Structure

```text
Medical_Back_end/   Express API, models, services, tenant configuration
Medical_Front_end/  React user interface
```

## Environment Variables

Backend:

```text
MONGO_URI=mongodb://localhost:27017/medtech
JWT_SECRET=at-least-32-random-characters
JWT_EXPIRES_IN=2d
PORT=5000
CLIENT_URL=http://localhost:5173
NODE_ENV=development
GEMINI_API_KEY=optional-chatbot-key
GEMINI_MODEL=gemini-3.5-flash-lite
```

Frontend:

```text
VITE_API_URL=http://localhost:5000
```

The backend rejects startup when `MONGO_URI` or `JWT_SECRET` is missing, and rejects JWT secrets shorter than 32 characters.

## Local Setup

```powershell
cd Medical_Back_end
npm install
npm run dev
```

```powershell
cd Medical_Front_end
npm install
npm run dev
```

Open `http://localhost:5173`. The API health endpoint is `http://localhost:5000/api/health`.

MongoDB is required. Stock transfers and atomic purchase/sale stock mutations require a replica set or sharded cluster for MongoDB transactions.

## Multi-Tenant Database Behavior

The main database stores business registry, authentication users, and login data. Operational data is resolved through the authenticated user's active business and stored in that business-specific database.

- A tenant database name is generated during business setup.
- Tenant database selection is derived from the authenticated token and active business.
- Public invoice lookup accepts only the tenant database needed for that lookup.
- A super-admin must select or create a business before normal tenant operations.

## Tests and Quality Checks

Backend:

```powershell
cd Medical_Back_end
npm test
npm run check
```

Frontend:

```powershell
cd Medical_Front_end
npm test
npm run lint
npm run build
```

## CI/CD

GitLab CI runs backend tests and syntax checks, frontend tests, lint, and production builds. Render deployments are manual deploy-hook jobs and will only run from the configured default branch.

Configure Render environment variables in the service settings and do not commit secrets to the repository.

