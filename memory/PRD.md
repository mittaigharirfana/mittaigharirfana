# Freshwala Inventory Management System - PRD

## Original Problem Statement
Build a comprehensive "Freshwala Inventory Management System" with:
1. **Admin Panel**: Complete inventory management with dashboard, products, suppliers, sales tracking, and reporting
2. **Customer Shop**: E-commerce platform with product catalog, cart, checkout (COD + Razorpay), subscriptions, and customer accounts

## User Personas
- **Admin**: Manages inventory, views orders, tracks sales and purchases
- **Customer**: Browses products, places orders, manages subscriptions

## Core Requirements
- Product catalog with categories (Milk, Curd, Ghee, Paneer, Pickles)
- Shopping cart and multi-step checkout
- Payment: Cash on Delivery + Razorpay (live keys configured)
- Customer accounts with order history and address management
- Subscription model for dairy products
- Minimum order value: ₹100, Local delivery fee: ₹15

## What's Been Implemented

### Admin Panel (Complete)
- Dashboard with sales charts and low stock alerts
- CRUD operations for products and suppliers
- Purchase and sales tracking
- Customer order management view
- JWT authentication

### Customer Shop (Complete)
- Product catalog with category filtering
- Shopping cart functionality
- Multi-step checkout (COD + Razorpay)
- Customer registration/login
- Order history and account management
- Subscription page with custom subscription form

### UI Updates (January 13, 2026)
- Header text changed to "Freshness at your doorsteps - Hyderabad"
- Hero section text changed to "Freshness at Your Doorsteps"
- WhatsApp icon updated to proper WhatsApp logo (header + footer)
- Contact details added: Phone 8125995777, WhatsApp 8978152777, Email info@freshwala.online

## Tech Stack
- **Frontend**: React, TailwindCSS, shadcn/ui, Recharts
- **Backend**: FastAPI, Motor (async MongoDB)
- **Database**: MongoDB
- **Payments**: Razorpay (live keys)

## Login Credentials
| Role | URL | Email | Password |
|------|-----|-------|----------|
| Admin | /login | admin@freshwala.com | admin123 |
| Customer | /shop/login | demo@freshwala.com | demo123 |

## Key Files
- `/app/backend/server.py` - All backend logic
- `/app/frontend/src/App.js` - All frontend UI
- `/app/backend/.env` - Environment variables (DB, JWT, Razorpay keys)

## Pending/Future Tasks

### P1 - Upcoming
- Finalize custom subscription backend logic
- Differentiate delivery fees by location (local ₹15 vs out-of-city weight-based)

### P2 - Future
- Integrate real Email service (SendGrid/similar)
- Integrate WhatsApp Business API (Twilio/similar)
- Remove fixed subscription plans (keep only custom option)

### Refactoring (Recommended)
- Split App.js into separate page/component files
- Split server.py into routers and services

## Mocked Features
- Email notifications (backend function exists, not connected to service)
- WhatsApp notifications (backend function exists, not connected to service)
