# Real-Time Chat Backend

Real-time chat application backend built with Node.js, TypeScript, Express.js, Socket.IO, Prisma ORM, and PostgreSQL. Built with **Node.js**, **TypeScript**, **Express 5**, **Socket.IO**, **Prisma (PostgreSQL)**, **Redis**, **BullMQ**, **Prometheus**, and **Swagger**.

## ✨ Key Features

- **JWT Authentication**: Access + refresh tokens with rotation, revocation, and brute-force protection.
- **Conversations & Messages**: 1:1 and group chats, participant management, soft-delete messages, pagination.
- **Real-Time Messaging**: Socket.IO with Redis adapter for horizontal scaling, typing indicators, read receipts.
- **Security**: Helmet, CORS, Zod validation, rate limiting, input sanitization.
- **Monitoring**: Prometheus metrics, Winston structured logging, health checks.
- **Background Jobs**: BullMQ for async tasks (e.g., welcome emails).
- **Documentation**: Swagger/OpenAPI docs for REST APIs.
- **Containerization**: Docker + docker-compose for full-stack development.

## 🧱 Architecture Overview

Follows a strict layered architecture for maintainability and scalability:

1. **Routes** → 2. **Controllers** → 3. **Services** → 4. **Database**

- **Routes**: Define endpoints and middleware.
- **Controllers**: Handle HTTP requests/responses, delegate to services.
- **Services**: Contain business logic (static classes with static methods).
- **Database**: Prisma ORM with optimized queries and transactions.

Design Decisions:

- **Stateless API**: Session state in JWT + Redis for rate limiting/pub-sub.
- **Refresh Token Persistence**: Server-driven invalidation with reuse detection.
- **Read Receipts**: Separated table for scalable fan-out.
- **Soft-Delete**: `deletedAt` on messages for audit trails.
- **Validation**: Zod schemas for all inputs (REST and Socket).
- **Error Handling**: Custom `ApiError` class with consistent responses.

## 🗄 Database Schema (Prisma)

See `prisma/schema.prisma` for the full schema with optimized indexes.

## 🚀 Getting Started

### Prerequisites

- Node.js >= 18.18.0
- PostgreSQL
- Redis
- Docker (optional, for full-stack)

### Local Setup

1. Clone the repository:

   ```bash
   git clone <repo-url>
   cd chat-app
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set up environment:

   ```bash
   cp .env.example .env
   # Edit .env with your secrets (DATABASE_URL, JWT_SECRETS, REDIS_URL, etc.)
   ```

4. Set up database:

   ```bash
   npm run prisma:generate
   npm run prisma:migrate --name init
   ```

5. Run the app:

   ```bash
   npm run dev  # Development with nodemon
   # Or
   npm run build && npm start  # Production
   ```

6. Visit:
   - API: `http://localhost:4000/api/v1/health`
   - Swagger Docs: `http://localhost:4000/api-docs`
   - Metrics: `http://localhost:4000/metrics`

### Docker (Full Stack)

```bash
docker compose up --build
```

Includes app, PostgreSQL, Redis, and worker service.

## 🛡 Security 

- **Helmet & CORS**: Hardened headers and cross-origin policies.
- **Input Validation**: Zod schemas reject malformed payloads.
- **Rate Limiting**: Redis-based on auth endpoints and sensitive operations.
- **Password Hashing**: bcrypt with 12 rounds.
- **Token Security**: Rotation, revocation, and reuse detection.
- **Audit Logs**: Security events logged for monitoring.

## 📦 API Examples

### Authentication

```http
POST /api/v1/auth/register
{
  "name": "Alice",
  "email": "alice@example.com",
  "password": "SecurePass123"
}

POST /api/v1/auth/login
{
  "email": "alice@example.com",
  "password": "SecurePass123"
}

POST /api/v1/auth/refresh
{
  "refreshToken": "<token>"
}

POST /api/v1/auth/logout
{
  "refreshToken": "<token>"
}

GET /api/v1/auth/sessions  # List active sessions
DELETE /api/v1/auth/sessions/{id}  # Revoke session
DELETE /api/v1/auth/sessions  # Revoke all
```

### Conversations

```http
GET /api/v1/conversations?page=1&limit=10
POST /api/v1/conversations
{
  "name": "Group Chat",
  "isGroup": true,
  "participantIds": ["user-id-1", "user-id-2"]
}

GET /api/v1/conversations/{id}
POST /api/v1/conversations/{id}/participants
{
  "userId": "user-id",
  "role": "MEMBER"
}

DELETE /api/v1/conversations/{id}/participants/{userId}
```

### Messages

```http
GET /api/v1/conversations/{id}/messages?page=1&limit=20
DELETE /api/v1/messages/{id}  # Soft-delete
```

### Users

```http
GET /api/v1/users?q=alice&page=1&limit=10
```

## 🔌 Socket.IO Events

| Event                          | Payload                                                            | Description            |
| ------------------------------ | ------------------------------------------------------------------ | ---------------------- |
| `join_conversation`            | `{ conversationId: string }`                                       | Join conversation room |
| `send_message`                 | `{ conversationId: string, content: string, messageType: 'TEXT' }` | Send message to room   |
| `typing_start` / `typing_stop` | `{ conversationId: string }`                                       | Typing indicators      |
| `message_read`                 | `{ messageId: string }`                                            | Mark message as read   |
| `connect`                      | N/A                                                                | Authenticate with JWT  |
| `disconnect`                   | N/A                                                                | Handle user offline    |

## 📊 Monitoring & Metrics

- **Health Checks**: GET `/api/v1/health` (DB, Redis status).
- **Metrics**: GET `/metrics` (Prometheus format).
  - Counters: `http_requests_total`, `message_sent_total`, `auth_login_failures_total`.
  - Histograms: `http_request_duration_seconds`.
  - Gauges: `active_websocket_connections`.

## 🧪 Testing

- **Unit Tests**: Services tested independently.
- **Integration Tests**: Full HTTP cycle with test DB.
- **Socket Tests**: Real-time features with Socket.IO client.

Run tests:

```bash
npm test  # Placeholder; add Jest config
```

## 🗂 Project Structure

```
src/
├── config/          # Environment & app configuration
├── controllers/     # Thin HTTP request handlers
├── services/        # Business logic (static classes)
├── middleware/      # Auth, validation, error handling
├── types/           # TypeScript interfaces
├── validators/      # Zod schemas for input validation
├── utils/           # Helpers (errors, async handler)
├── routes/          # Route definitions
├── socket/          # Socket.IO event handlers
├── queue/           # BullMQ worker & job definitions
├── swaggerSchemas.ts # Swagger component schemas
└── server.ts        # App entry point
```

## 🧪 Next Steps (Not Yet Implemented)

- **Presence & Auto-Join**: Online/offline broadcast and auto-join conversations on connect.
- **Read Receipts Broadcast**: Real-time emission to participants.
- **Message Edit/Delete**: Full CRUD with hard delete options.
- **File/Image Upload**: Storage abstraction, URL signing, virus scan.
- **Search**: Full-text message and conversation search.
- **Profile Updates**: User name/avatar changes.
- **Conversation Management**: Rename, avatar, archive/pin/mute.
- **Role Management**: Promote/demote admins in groups.
- **Reactions & Threads**: Emoji reactions and reply threads.
- **Push Notifications**: FCM/APNS gateway.
- **E2E Encryption**: Key management for secure messaging.
- **Testing Suite**: Jest for unit/integration, Socket.IO tests.
- **CI/CD**: ESLint, Prettier, Husky, GitHub Actions.
- **Performance**: Caching, DataLoader for N+1 prevention.
