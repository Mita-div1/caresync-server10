

# CareSync Server

Backend API for the CareSync telehealth and specialist booking platform. Built with Express.js and MongoDB.

## Live Links

- Live API: https://caresync-server10.onrender.com
- Live site: https://caresync-client10.vercel.app
- Client repository: https://github.com/Mita-div1/caresync-client10

The server runs on a free plan, so the first request after some idle time can take up to a minute.

## Test Accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@caresync.test | Doctor123 |
| Doctor (Operator) | doctor@caresync.test | Doctor123 |
| Patient | patient@caresync.test | Patient123 |

## Main Endpoints

- `POST /api/auth/register` and `POST /api/auth/login`: JWT authentication
- `GET /api/doctors`: search with department, city, fee range, sorting and pagination
- `GET/POST/PUT/DELETE /api/slots`: doctor schedule with overlap protection
- `POST /api/appointments`: booking with double booking prevention
- `PATCH /api/appointments/:id/status`: doctor moves a visit to In-Progress and Completed
- `GET /api/analytics/operator`: MongoDB aggregation for appointments, revenue and ratings
- `GET /api/admin/*`: admin only overview, doctors, users and transactions
- `POST /api/ai`: AI health assistant
- `POST /api/contact`: support tickets

Protected routes use a JWT in the `Authorization: Bearer` header and answer 401 or 403 when access is not allowed.

## Environment Variables

Create a `.env` file (never commit it):


```
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=your_mongodb_connection_string
JWT_SECRET=your_long_random_secret
GEMINI_API_KEY=your_gemini_key
```

## Run Locally


```
npm install
npm start
```