# SingleCart • Next-Gen Virtual Mall Platform 🛍️

[![React](https://img.shields.io/badge/React-18-blue.svg?style=flat-square&logo=react)](https://reactjs.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL%20%26%20Auth-green.svg?style=flat-square&logo=supabase)](https://supabase.com/)
[![Deployment](https://img.shields.io/badge/Deploy-Vercel-black.svg?style=flat-square&logo=vercel)](https://vercel.com/)
[![License](https://img.shields.io/badge/License-MIT-orange.svg?style=flat-square)](LICENSE)
[![CI](https://github.com/AbdullahZafar9/SingleCart/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/AbdullahZafar9/SingleCart/actions/workflows/ci.yml)

> 🚀 **Live Production Deployment**: [**https://singlecart.vercel.app/**](https://singlecart.vercel.app/)  
> Experience the multi-tenant digital mall live in your browser (desktop & mobile).

**SingleCart** is a modern multi-tenant digital mall architecture that bridges the gap between single-vendor ordering systems and multi-store SaaS marketplaces. It enables customers to browse curated boutique storefronts with zero login friction, drop products from multiple independent merchants into a unified cart, and fulfill orders with real-time tracking.

### Try it in 60 seconds

1. Open the [live mall](https://singlecart.vercel.app/mall) and add a product from one store.
2. Jump to a second store and add another product — the cart keeps both tenants.
3. Check out, then track the order with the phone number you entered.

---

## 📸 Product Tour

| Mall Directory | Boutique Storefront |
| :---: | :---: |
| ![SingleCart mall directory](docs/screenshots/mall-directory.jpeg) | ![Kinetics storefront catalog](docs/screenshots/storefront.jpeg) |

<details>
<summary><strong>Admin sign-in (server-verified session)</strong></summary>

![SingleCart admin login](docs/screenshots/admin-login.jpeg)

</details>

---

## 🌟 3-Sided Ecosystem Architecture

```
                               ┌────────────────────────┐
                               │   SingleCart Platform  │
                               └───────────┬────────────┘
                ┌──────────────────────────┼──────────────────────────┐
                ▼                          ▼                          ▼
     ┌─────────────────────┐    ┌─────────────────────┐    ┌─────────────────────┐
     │    Customer Mall    │    │  Retailer Operation │    │    Admin Command    │
     │  (Zero Auth / Free) │    │  (Store-Scoped Auth)│    │  (Master Governance)│
     └─────────────────────┘    └─────────────────────┘    └─────────────────────┘
```

### 1. 🛒 Customer Experience (`/mall`, `/store/:id`)
- **Multi-Store Unified Cart**: Collect items across multiple boutique shops and checkout in a single friction-free transaction.
- **Real-Time Live Order Tracker**: Visual 4-stage pipeline stepper (`Pending` ➔ `Preparing` ➔ `Ready` ➔ `Completed`).
- **Customer Order History Lookup**: Instant access to previous receipts and fulfillment statuses via phone number without requiring account registration.
- **Canvas Digital Receipt**: Generates and downloads high-resolution PNG order summaries directly from the browser.
- **Boutique Catalog & Product Zoom**: Rich product showcase with high-res zoom, verified merchant badges, category filtering, and interactive wishlist.

### 2. 🏪 Retailer Operations Center (`/retailer`)
- **Store-Scoped Theme Isolation**: Dedicated dark/light preferences persisted strictly per individual `shop.id`, preventing theme bleed across merchants.
- **Live Orders Feed**: Real-time incoming order notifications with sound alerts and one-click status transitions.
- **Interactive Catalog Management**: Add, modify, toggle stock availability, and delete products with category dropdown selectors.
- **Custom Store Branding**: Configurable shop banner cover photos, contact details, and location notes.

### 3. 👑 Global Admin Command Center (`/admin`)
- **Automated Tenant Provisioning**: Onboard new stores, generate secure credentials, and dispatch automated welcome emails via EmailJS.
- **Real-Time Revenue Analytics**: Live mall Gross Merchandise Value (GMV), active storefront count, order volume, and Average Ticket Size calculations.
- **Order History & Archive**: Searchable global audit log with multi-factor date filtering and soft/hard record deletion capabilities.
- **Direct Store Access & Controls**: Preview and manage any tenant catalog directly from the administration dashboard.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend Framework** | React 18 (`react-scripts`) |
| **Routing & Navigation** | React Router DOM v7 |
| **Icons & Micro-Interactions** | Lucide React |
| **Styling & Design System** | Modular Vanilla CSS (Light & Obsidian Dark Modes, CSS Grid & Flexbox, Fluid Typography) |
| **Backend & Database** | Supabase (PostgreSQL, Realtime WebSockets, Row Level Security) |
| **Notification Engine** | EmailJS REST API for merchant provisioning alerts |
| **Deployment** | Vercel (Continuous Deployment linked to GitHub `main`) |

---

## 🗄️ Database Architecture & Security Model

SingleCart is powered by **Supabase PostgreSQL** designed around multi-tenant isolation and strict Row Level Security (RLS):
- **Core Entities**: Partitioned into `profiles` (merchants & administrators), `products` (storefront catalogs), and `orders` (per-merchant routed transactions).
- **Row Level Security (RLS)**: Enforces public catalog discovery while strictly restricting order management and catalog mutations to authenticated store managers.
- **SQL Migration Script**: Complete production DDL schema and security policies are maintained in [`supabase/schema.sql`](supabase/schema.sql).

```mermaid
flowchart LR
    subgraph Client["React SPA"]
        Mall["Customer Mall<br/>(no login)"]
        Retail["Retailer Terminal"]
        Admin["Admin Command Center"]
    end

    Auth["Supabase Auth<br/>email / password + JWT"]

    subgraph DB["Supabase PostgreSQL (RLS enforced)"]
        Profiles[("profiles<br/>role: admin / retailer")]
        Products[("products")]
        Orders[("orders")]
        Apps[("store_applications")]
    end

    Mall -->|public read| Profiles
    Mall -->|browse / place order| Products
    Mall --> Orders

    Retail -->|sign in| Auth
    Admin -->|sign in| Auth
    Auth -->|"JWT with auth.uid()"| Retail
    Auth -->|"JWT with auth.uid()"| Admin

    Retail -->|own catalog only| Products
    Retail -->|own orders only| Orders
    Admin -->|"is_admin() bypass"| Profiles
    Admin --> Products
    Admin --> Orders
    Admin --> Apps
```

### Authentication & Roles
Authentication is delegated to **Supabase Auth (GoTrue)** and enforced at the database boundary:
- Passwords are verified server-side and never stored in application tables or `localStorage`.
- Retailer and admin sessions are signed JWTs; every data request is authorized by Postgres RLS using `auth.uid()`.
- Roles live in `public.profiles.role` and are read through a `SECURITY DEFINER` `is_admin()` helper (never from client-supplied metadata).
- `/retailer` and `/admin` are session-guarded routes that re-verify the session and role on every load.
- Retailers can sign in with either their registered email or mobile number; the phone is resolved to the account email before the password is checked.
- Password fields include a show/hide toggle, and both portals link to a shared `/reset-password` flow (Supabase recovery email → choose a new password).
- Retailers can change their password from the **Password** action in the dashboard header; the existing password is re-verified against Supabase before the new one is accepted.
- Deleting a storefront also removes its Supabase Auth login, so an email can be reused safely; onboarding clears logins orphaned by older deletions.
- The five seeded showcase stores can be opened from the retailer login in **demo mode**; their ids are not UUIDs, so every read/write stays in the browser and never touches Supabase.

| Route | Who can enter | Enforced by |
| :--- | :--- | :--- |
| `/mall`, `/store/:id` | Everyone | Public read policies |
| `/retailer` | Signed-in retailer | Session guard + RLS on own rows |
| `/admin` | `profiles.role = 'admin'` | Session guard + `is_admin()` policies |
| Store deletion / data purge | Admin who re-enters their password | Fresh Supabase credential check |

Provisioning and the one-time admin bootstrap are documented in [`supabase/schema.sql`](supabase/schema.sql).

### Password Reset Setup
The forgot-password link sends a Supabase recovery email that returns to `/reset-password`.
In **Supabase → Authentication → URL Configuration**, add both redirect URLs:

```text
https://singlecart.vercel.app/reset-password
http://localhost:3000/reset-password
```

The built-in Supabase email sender is rate-limited and best suited to testing. For dependable
production delivery, connect a custom SMTP provider under **Authentication → SMTP Settings**.

### Demo Storefronts
Retailer login lists the five seeded showcase stores under **Demo Storefronts**. Opening one
enters demo mode (marked with a **Demo** badge in the terminal) with no password. These are
browser-local sample records, not Supabase accounts; use **Onboard Retailer** in the admin panel
to create a real, credentialed store.

### Hybrid Persistence Engine
SingleCart implements an offline-first hybrid synchronization layer for the public catalog:
- Operates in full cloud-connected mode when Supabase credentials are configured.
- Automatically falls back to resilient `localStorage` state with optimistic UI updates when operating offline or during evaluation without external credentials.
- Administrative and retailer authorization **always** requires a verified Supabase session; the local fallback is never trusted for privileged access.

---

## 🗂️ Project Structure

```text
SingleCart/
├── src/
│   ├── Components/
│   │   ├── Customer/        # Mall, storefronts, cart, checkout, tracking
│   │   ├── Retailer/        # Store-scoped catalog and order terminal
│   │   ├── Admin/           # Provisioning, applications, analytics, audits
│   │   └── Shared/          # Route guards, password field, reset flow, logo, footer
│   ├── Data/
│   │   ├── mallStore.js     # Hybrid cloud + local persistence layer
│   │   └── initialMallData.js # Seeded demo storefronts and catalogs
│   ├── Services/
│   │   ├── authService.js   # Supabase Auth, sessions, roles, re-auth
│   │   └── emailService.js  # Retailer credential delivery
│   ├── CSS/                 # Modular design system (light + dark)
│   └── supabaseClient.js    # Client bootstrap
├── supabase/
│   └── schema.sql           # Tables, RLS policies, triggers, bootstrap
├── docs/screenshots/        # Product tour used in this README
└── vercel.json              # SPA rewrite rules
```

---

## 🚀 Quickstart & Local Setup

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/AbdullahZafar9/SingleCart.git
cd SingleCart
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
REACT_APP_SUPABASE_URL=https://your-project.supabase.co
REACT_APP_SUPABASE_ANON_KEY=your-anon-key
REACT_APP_EMAILJS_SERVICE_ID=your-service-id
REACT_APP_EMAILJS_TEMPLATE_ID=your-template-id
REACT_APP_EMAILJS_PUBLIC_KEY=your-public-key
```

> EmailJS variables are inlined at build time. On Vercel, add the same three
> `REACT_APP_EMAILJS_*` variables under **Settings → Environment Variables** and
> redeploy; otherwise credential emails fall back to the **Send via Gmail** button.

### 3. Launch Development Server
```bash
npm start
```
The application will launch at `http://localhost:3000`.

---

## ✅ Testing & Continuous Integration

Every push and pull request runs the unit tests and a production build on GitHub Actions
([workflow](.github/workflows/ci.yml)).

```bash
npm test -- --watchAll=false   # 55 tests across 5 suites
npm run build                  # what CI verifies after the tests
```

| Suite | Protects against |
| :--- | :--- |
| `src/Data/mallStore.test.js` | The empty-mall regression, remote + demo data merging, UUID/numeric id guards, product and order sync |
| `src/Services/authService.test.js` | Phone → email login, friendly error mapping, profile creation, password reset/update, and admin re-authentication checks |
| `src/Components/Shared/PasswordInput.test.jsx` | Eye toggle masks/reveals the password and forwards the input ref |
| `src/Services/emailService.test.js` | Retailer provisioning: orphaned login cleanup, duplicate-email guidance, and resilience when the cleanup helper is missing |
| `src/Components/Shared/RouteGuards.test.jsx` | Signed-out redirects, session hydration state, and protected admin/retailer routes |

The Supabase client is mocked in tests, so the suite runs offline with no credentials or live database.

---

## 📱 Mobile & Desktop Responsiveness
- **Mobile First**: Dynamic viewport scaling, full-width touch drawers, responsive category filter chips with invisible horizontal momentum scrolling, and touch-optimized action targets (>= 44px).
- **Laptop & Desktop**: Centered max-width containers, multi-column product grids, real-time analytics side panels, and keyboard accessibility.

---


## 📄 License
This project is open source and available under the [MIT License](LICENSE).

---


## 👨‍💻 Author & Connect

**Abdullah Zafar**

- 🌐 **GitHub**: [@AbdullahZafar9](https://github.com/AbdullahZafar9)
- 📧 **Email**: [qazia7513@gmail.com](mailto:qazia7513@gmail.com)
- 📸 **Instagram**: [@abdullahqazi__](https://www.instagram.com/abdullahqazi__?igsi=eWZ0c2lzazB3OHJn)
- 💬 **WhatsApp**: [+92 323 0539065](https://wa.me/923230539065)
- 🐦 **X (Twitter)**: [@_qaziabdullah_](https://x.com/_qaziabdullah_)

---

## ⭐ Support

If you like this project or find it helpful, please consider giving it a **⭐ Star** on GitHub!

