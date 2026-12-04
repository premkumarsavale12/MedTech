# Medical Shop Management System - Backend

Express and MongoDB API for the Medical Shop Management System.

## Setup

Install dependencies with `npm install`, then configure `MONGO_URI` and `JWT_SECRET` in the environment. Start locally with `npm run dev` or run production with `npm start`.

## Validation

- `npm test` runs backend unit tests using Node's built-in test runner.
- `npm run check` syntax-checks backend JavaScript files.
- GitLab CI runs backend tests and checks plus frontend lint and production build. Optional manual Render deployment jobs are enabled on the default branch when `RENDER_BACKEND_DEPLOY_HOOK` and `RENDER_FRONTEND_DEPLOY_HOOK` are configured as CI variables. Use these hooks only if Render auto-deploy is disabled.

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