# Wanas – ونس

**A Community Support Platform**

Wanas is a web-based community support platform designed to connect people who share similar life challenges and experiences. It provides a supportive environment where members can join relevant communities, participate in events, and connect with specialists.

## Project Overview

Wanas focuses on building supportive communities based on shared experiences, such as:

- Cancer survivors.
- Family members and caregivers of cancer patients.
- People going through fertility and IVF journeys.
- Individuals recovering from addiction.

The platform aims to make peer support and access to professional guidance more accessible.


## Project Resources

- **UI/UX Design:** [View Figma Design](https://www.figma.com/make/Gq6N4mb7FJUrGDMxP5zNs0/Support?t=rxKgiYZ9rN7DgiaS-1)
- **Project Management:** [View Trello Board](https://trello.com/invite/b/6b0aaf22d0292717dee16c4e/ATTI0e2837076e4944f414c60d28623d85935EA9983C/wanas-project-management)
- **Presentaion LINK:** [https://docs.google.com/presentation/d/1-eXgh3WvvJwwIB63BREFHRpE9WHrXXly/edit?usp=sharing&ouid=104954970071650914362&rtpof=true&sd=true]

## Tech Stack

### Backend
- PHP
- Laravel 12
- MySQL
- Laravel Sanctum for API authentication
- RESTful APIs

### Frontend
- HTML5
- CSS3
- JavaScript
- Axios

## Implemented Features

### Admin Dashboard

The Admin Dashboard provides administrative tools for managing the platform.

- **Admin Authentication:** Secure admin login and protected API routes.
- **Dashboard Overview:** Statistics and activity summaries.
- **Specialist Verification:** Review and approve or reject specialist applications.
- **Facilitator Applications:** Review facilitator applications and manage their approval status.
- **Reports Management:** View reports and update their statuses.
- **User Management:** Search, filter, view, block, unblock, soft-delete, and restore users.
- **Groups Management:** View, search, archive, activate, soft-delete, and restore groups.
- **Events Management:** View, search, soft-delete, and restore events.
- **Payments Records:** View and filter specialist session payment records.

### Backend API

- RESTful API routes defined in Laravel's `routes/api.php`.
- Controllers handle incoming requests and return JSON responses.
- Request validation to help prevent invalid data.
- Authentication and authorization middleware.
- Appropriate HTTP status codes and error responses.
- Soft deletion and restoration for supported models.

## Project Structure

```text
wanass/
├── app/
│   ├── Http/
│   │   ├── Controllers/
│   │   │   └── Api/
│   │   │       └── Admin/
│   │   └── Middleware/
│   └── Models/
├── database/
│   ├── migrations/
│   └── seeders/
├── public/
│   └── frontend/
│       ├── css/
│       ├── html/
│       └── js/
├── routes/
│   ├── api.php
│   └── web.php
├── tests/
│   └── Feature/
│       └── Api/
│           └── Admin/
└── README.md
```

## Installation and Setup

### Prerequisites

Make sure you have the following installed:

- PHP 8.2 or later, with the required Laravel extensions.
- Composer.
- MySQL.
- A local development environment such as XAMPP.

### 1. Clone the Repository

```bash
git https://github.com/alkayyalirahaf/Wanas.git
cd wanass
```

### 2. Install Dependencies

```bash
composer install
```

## Online consultations (Stream Video MVP)

This feature is video meetings only. It does not change bookings, payment calculations,
Stripe, earnings, or booking completion. No recordings, transcriptions, or AI summaries
are created.

### Local configuration

1. Create a separate Stream Video development app in the [Stream Dashboard](https://dashboard.getstream.io/).
   Use separate production credentials before deployment.
2. Copy the API key and API secret into the Laravel backend's existing `.env`
   (not a frontend environment file):

   ```dotenv
   STREAM_API_KEY=
   STREAM_API_SECRET=
   ```

   Never commit the secret or expose it to React. Do not disable Stream authentication
   or permission checks. Laravel provides a short-lived participant-specific user token.
3. In **Video & Audio → Call Types**, create the custom call type
   `wanas_consultation`. Do not use the default or development call type.

   In **Video & Audio → Roles & Permissions**, select that call type's scope.
   Configure its grants so only `call_member` has permissions, exactly:

   - `read-call`
   - `join-call`
   - `send-audio`
   - `send-video`

   Clear the grants of all other roles in this call type (including user, guest,
   anonymous and administrator/owner roles). Neither participant can create calls,
   add members, modify settings, or end the call directly through the Stream client.
   The assigned specialist ends the call through Laravel's authorized endpoint.
   Use a dedicated Stream app and restrict unused call types as well; the browser
   gets a signed Stream user token, not an API secret or a membership-bypassing call token.

   See [Stream call-type permissions](https://getstream.io/video/docs/api/call-types/permissions/)
   and [restricting call access](https://getstream.io/video/docs/react/guides/joining-and-creating-calls/).
   Set lifecycle to `single_use`; allow only two participants, including the owner
   (no exempt roles); turn off recordings (composite, individual, raw, frame),
   transcription, closed captions, screen sharing, broadcasting, ringing and push
   alerts. Set microphone and camera off by default. The server also supplies explicit
   per-call settings and validates app-level authentication, effective permissions,
   membership and settings
   before issuing credentials. Do not weaken those checks to fix a configuration error.
4. Install dependencies if needed (`composer install`, and `npm install` in
   `frontend/`). After backing up and verifying the intended database, explicitly
   apply the new forward migration:

   ```bash
   php artisan migrate --path=database/migrations/2027_01_01_000002_create_online_sessions_table.php
   php artisan config:clear
   ```

   Existing bookings do not need room records. The migration creates only
   `online_sessions`, with a unique booking ID and unique provider call ID.
   Rollback refuses to discard existing session history.
5. Run the usual Laravel and Vite development servers. Keep Laravel's scheduler
   running (`php artisan schedule:work` locally; the normal scheduled runner in
   production). The `meetings:reconcile` command closes canceled, ended-window
   and otherwise ineligible meetings, retries failed provider termination, and
   refreshes session timestamps. Token expiry on its own does not end an existing
   media connection; the scheduled cleanup must be running.

### Test the meeting

Use separate **test** member and specialist accounts and a confirmed online
appointment with a succeeded payment fixture in a development database. Do not
change historical real bookings or make real payments for a test. The join button
appears from five minutes before the saved start time until the saved end time,
only for the two authorized participants. The member can leave and return during
the valid window; the specialist can end the call for both without changing the
booking status. An ended call cannot be reopened.

The API returns eligibility without credentials on the booking screens and
`GET /api/bookings/{booking}/meeting`; authorized
`POST /api/bookings/{booking}/meeting/join` returns the Stream API key (public),
call type, call ID, scoped user ID and short-lived token. The assigned specialist
can use `POST /api/bookings/{booking}/meeting/end`. Never persist these tokens
in local storage or logs.

For a real camera/microphone test, use separate browser profiles on localhost,
or a properly configured trusted HTTPS frontend/API origin for physical devices.
A plain HTTP LAN IP is not a secure camera/microphone context; the current
Laravel/Sanctum/Axios origin and cookie configuration must match the deployed
HTTPS origin. Mocked desktop/mobile viewport tests do not verify real media.
Test both audio and video, rejoin, unauthorized direct join, and termination
before using the feature for real consultations.

The focused backend suite runs with isolated SQLite and a mocked Stream SDK
transport; it does not call the real provider:

```bash
php vendor/phpunit/phpunit/phpunit --do-not-cache-result tests/Feature/Api/User/OnlineMeetingTest.php
cd frontend
node --test tests/onlineMeeting.test.js
```
