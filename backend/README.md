# Professional Job & Professional Networking Platform Backend

A production-oriented backend for a modern job, recruitment, professional networking, AI recruitment, messaging, subscription, payment, advertisement, and administration platform.

## Technology Stack

- Node.js
- Express.js
- JavaScript
- ES Modules
- MongoDB
- Mongoose
- Joi
- JWT
- Grok/xAI
- Chapa
- Cloudinary
- Jest

## Architecture

The backend follows a layered architecture:

```text
HTTP Request
    ↓
Route
    ↓
Middleware
    ↓
Joi Validation
    ↓
Controller
    ↓
Service
    ↓
Repository
    ↓
Mongoose Model
    ↓
MongoDB
```

## Subscriptions

The platform has two plans: Free (the default for accounts without an active Pro subscription) and Pro. Subscription plans are configured in the `subscription_plans` system setting through the authenticated admin system-settings API. Its `free` and `pro` objects contain prices, durations, feature flags, and limits; invalid values are rejected. AI settings remain independently controlled by the existing AI settings and provider configuration.

Authenticated clients can use:

- `GET /api/v1/subscriptions/plans` for plan details.
- `GET /api/v1/subscriptions/access` for effective access and remaining Ask AI/attachment usage.
- `POST /api/v1/subscriptions` and `POST /api/v1/subscriptions/verify` for Pro checkout and provider-verified activation.

Usage counters are stored in the `FeatureUsage` MongoDB collection. Free and Pro usage resets at 00:00 UTC on the first day of each calendar month, including for yearly Pro subscriptions. Free employers may AI-screen applicants for one distinct job per month; Pro employers may screen applicants for ten distinct jobs per month. Each job consumes one allowance regardless of the number of its applicants screened, and AI screening still requires the administrator's AI setting and provider to be enabled. Usage records use a unique user, feature, and month key, so repeated requests share the same monthly quota and upgrading or downgrading within a month does not create a second quota. Expired and cancelled subscriptions lose Pro access without deleting account or subscription-history data. Advertising campaigns remain separately paid; active Pro employers receive the admin-configured campaign discount (15% by default).

## Docker Compose

Docker Compose runs the API and an authenticated MongoDB service. MongoDB is available only on the Compose network, and its data is stored in the persistent `mongodb_data` volume. The API's scheduled job and advertisement expiration tasks run in the API process; there is no separate worker or Redis service.

Before starting, add `MONGO_ROOT_USERNAME` and a long, URL-safe `MONGO_ROOT_PASSWORD` to the existing `.env` file. `.env.example` documents these variables; replace its placeholders rather than using them as production credentials. Do not overwrite an existing `.env` file.

Run these commands from the `Backend` directory:

```sh
docker compose config --quiet
docker compose build
docker compose up -d
docker compose ps
docker compose logs -f api mongodb
```

The API is published on `http://localhost:4090` by default, with a health endpoint at `/health`. To stop or restart without deleting persistent database data:

```sh
docker compose stop
docker compose restart
```