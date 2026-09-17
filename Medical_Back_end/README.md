# Medical Shop Management System - Backend

This is the backend API for a Medical Shop / Pharmacy Management System.

## Features

- Express.js server
- MongoDB connection with Mongoose
- JWT-ready auth structure
- Centralized error handling
- API response wrapper
- Health check endpoint

## Setup

1. Install dependencies:
   npm install
2. Copy the environment example:
   copy .env.example .env
3. Update the environment variables with your local values.
4. Start the server:
   npm run dev

## API

### GET /api/health

Returns:

```json
{
  "success": true,
  "message": "Medical Shop API is running"
}
```
