# Medical Shop Management System - Backend

Express and MongoDB API for the Medical Shop Management System.

## Setup

Install dependencies with `npm install`, then configure `MONGO_URI` and `JWT_SECRET` in the environment. Start locally with `npm run dev` or run production with `npm start`.

## Per-client databases

Each business is assigned a unique MongoDB database name when its business setup is created. The business registry (`Business`), login users (`User`), and authentication data stay in the main database configured by `MONGO_URI`. All operational data (products, sales, purchases, suppliers, stock, expenses, reports, and notifications) is queried from the business's own database.

The `databaseName` value is generated from the medical/shop name plus a random suffix, so two clients with the same name still receive separate databases. The authenticated API resolves this database from the user's linked business and sets a request-scoped tenant context. Tenant data is never selected from a client-provided business ID.

Public invoice links include the tenant database name in their `tenant` query parameter. The public endpoint accepts that parameter only for the invoice lookup and does not expose other tenant operations.

## Business login and super-admin switching

- A business owner can log in using the exact `medicalName` and the owner's password.
- The existing email/password login remains supported.
- Normal login uses an explicit `businessOwner` login mode. Email/password login resolves the owner account, verifies the account is not a super-admin, and loads its linked business database.
- The login page accepts a medical name or Gmail address in one identifier field.
- A `superAdmin` can log in with Gmail/password, open Business Setup, and select any existing business.
- The login page has a **Super Admin Login** link. This dedicated mode accepts only a super-admin Gmail/password and redirects to Business Setup.
- Selecting a business creates a new access token containing that business's ID. The selected business remains active after page reload.
- A super-admin can create a new business from Business Setup by choosing `Create a new business`. The new business receives its own database and is not assigned to the super-admin's permanent `businessId`.
- When creating a business, the super-admin must enter the business owner's password. The system creates an `admin` owner account using the supplied email and mobile, so that owner can log in with email/password.
- A super-admin can select any business in Business Setup and use **Delete selected business**. Deletion permanently removes the business record, all linked users, and the business's tenant database.
- A super-admin can select a previously created business and edit its business details. The owner email and mobile are synchronized to the owner account. An optional new password updates the owner's login password; leaving it blank keeps the current password.

## Reset project data

The reset command drops the configured main database and every tenant database referenced by its business records, then creates a fresh super-admin account.

```powershell
npm run reset:data -- --confirm=RESET_ALL_DATA --email=<gmail> --password=<password>
```

This operation is irreversible. The reset command requires the explicit confirmation value and only drops tenant databases referenced by the current project database.

## Validation

- `npm test` runs backend unit tests using Node's built-in test runner.
- `npm run check` syntax-checks backend JavaScript files.
- GitHub Actions runs backend tests and syntax checks plus frontend lint and production build on pushes to `main`. After both checks pass, it triggers Render deployments using the `RENDER_BACKEND_DEPLOY_HOOK` and `RENDER_FRONTEND_DEPLOY_HOOK` repository secrets. Create a deploy hook for each Render service, add both URLs under **GitHub repository → Settings → Secrets and variables → Actions**, and disable Render's built-in auto-deploy to avoid duplicate deployments. Deployment runs only after a push to `main`; `workflow_dispatch` runs the validation jobs without deploying.

## Notifications

The backend runs a daily check at 08:00 server-local time and creates in-app alerts for products expiring within 30 days, customer invoices overdue by at least 7 days, and supplier balances outstanding. Notifications are available at `/api/notifications`; users can mark one or all as read. Alerts are persisted and de-duplicated per user and day.

## Godown stock

Authenticated godown and transfer endpoints are mounted under `/api/inventory`:

- `GET/POST /godowns`, `GET/PUT/PATCH/DELETE /godowns/:godownId`
- `GET /godowns/:godownId/stock`
- `POST /godowns/:godownId/stock/allocate` with `{ productId, quantity }` to explicitly assign unlocated legacy stock
- `GET /transfers` and `POST /transfers` with `{ productId, sourceGodownId, destinationGodownId, quantity, notes? }`

`GodownStock` stores a unique product/business/godown balance. Transfers update both location balances and record a `TRANSFER` movement in one MongoDB transaction; `Product.currentStock` remains the aggregate and is unchanged by a transfer. The aggregate equals assigned location balances plus any unassigned legacy stock. Products with a legacy `godownId` have remaining legacy stock treated as belonging to that location. Legacy stock without a godown remains unassigned until the allocation endpoint is used; it cannot be transferred directly.

Inventory mutations use the exported helpers from `services/godownStockService.js`: `applyGodownStockChange({ businessId, userId, productId, godownId, quantityChange, type, reference?, notes?, session? })` applies one signed location change; `applyStockChangeAcrossGodowns({ businessId, userId, productId, quantityChange, type, godownId?, preferredGodownIds?, reference?, notes?, session? })` allocates outgoing changes across locations when none is selected; `applyGodownStockChanges({ changes, session })` applies grouped deltas in a caller transaction; and `restoreGodownStock({ businessId, userId, productId, quantity, allocations, type?, reference?, notes?, session })` restores recorded allocations where they still exist. All update location balances, aggregate stock, and movements atomically. Purchase/sale create, edit, cancel and return flows, manual adjustments, and product opening stock use these helpers. Sale and purchase items persist location allocations for later reversal. If no godown exists, aggregate stock remains explicitly unassigned; imported opening stock is assigned to the default godown when configured. MongoDB must support transactions (replica set or sharded cluster).

## Health check

`GET /api/health` returns a status response when the API is running.