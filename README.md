# Arief Blog — Backend API

**Live:** API at [arief-blog-backend.vercel.app](https://arief-blog-backend.vercel.app)

**REST API powering the blog on [arief.pro](https://arief.pro): posts, comments, newsletter subscriptions, an SEO sitemap and an AI "ask this blog" assistant. Built with Node.js, Express and MySQL, deployed as a Vercel serverless function.**

![Node.js](https://img.shields.io/badge/Node.js-Express%204-339933?logo=node.js&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-mysql2-4479A1?logo=mysql&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI-gpt--4o--mini-412991?logo=openai&logoColor=white)
![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?logo=vercel)

---

## Overview

This service is the content backend for a personal blog. A single admin signs in to publish, edit and delete posts; readers browse posts by slug, leave comments and subscribe to the newsletter. When a new post is published, every subscriber gets an email notification. Each post also has an AI assistant that answers reader questions using only that post's content, and can export the answer as a PDF.

## Key Features

- **Blog CRUD** with automatic, URL-safe slugs (`slugify`); create accepts a single post or an array for bulk import
- **Admin authentication** with JWT (2-hour tokens) protecting create, update and delete
- **Comments** per post (name + comment, keyed by post slug)
- **Newsletter:** subscribe endpoint with duplicate check, confirmation email, and a BCC broadcast to all subscribers when a post is published (Nodemailer over SMTP)
- **AI "Ask the blog" agent** (`POST /api/ask/ask`): answers questions from the post's own content with OpenAI `gpt-4o-mini`, returns bullet points, flags out-of-scope questions, applies a basic content filter and can generate a downloadable PDF of the answer (PDFKit)
- **SEO:** dynamic `sitemap-blog.xml` built from the database and a `robots.txt` that points to it
- **Self-initialising schema:** the `blogs` and `admin_users` tables are created on start-up if missing
- **Serverless-ready:** the Express app is exported for Vercel and only calls `listen()` outside production

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js (ES modules) |
| Framework | Express 4, CORS, body-parser |
| Database | MySQL via `mysql2/promise` connection pool (TLS in production) |
| Auth | JSON Web Tokens (`jsonwebtoken`) |
| Email | Nodemailer (SMTP) |
| AI | OpenAI Node SDK (`gpt-4o-mini`) |
| Documents | PDFKit |
| Hosting | Vercel (`@vercel/node`, configured in `vercel.json`) |

## Project Structure

```
arief-blog-backend/
├── server.js              # App entry: middleware, routes, DB init, Vercel export
├── config/
│   ├── db.js              # MySQL connection pool
│   └── initDB.js          # Creates core tables if they do not exist
├── routes/                # blogRoutes, adminRoutes, commentRoutes, newsletterRoutes, askRoutes
├── controllers/           # Request handlers (blogs, comments, subscribers, ask agent)
├── models/                # SQL queries for blogs, comments and subscribers
├── middlewares/
│   └── authMiddleware.js  # Verifies the admin JWT
├── utils/
│   ├── sendEmail.js       # Subscription confirmation and new-post notification emails
│   └── generateSitemap.js # Builds sitemap-blog.xml from the blogs table
├── public/robots.txt      # Served statically
└── vercel.json            # Routes every request to server.js
```

## API Reference

Base path: `/api`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/test` | — | Health check |
| `POST` | `/api/admin/login` | — | Admin login, returns a JWT |
| `GET` | `/api/blogs` | — | List all posts |
| `GET` | `/api/blogs/slug/:slug` | — | Get one post by slug |
| `GET` | `/api/blogs/:slug` | — | Same as above (short form) |
| `POST` | `/api/blogs` | Bearer JWT | Create one post, or several from an array; notifies subscribers |
| `PUT` | `/api/blogs/:id` | Bearer JWT | Update a post |
| `DELETE` | `/api/blogs/:id` | Bearer JWT | Delete a post |
| `GET` | `/api/comments/:postId` | — | Comments for a post |
| `POST` | `/api/comments/add` | — | Add a comment (`slug`, `name`, `comment`) |
| `POST` | `/api/newsletter/subscribe` | — | Subscribe an email address |
| `POST` | `/api/ask/ask` | — | Ask the AI assistant about a post (`slug`, `query`) |
| `GET` | `/sitemap-blog.xml` | — | XML sitemap of all posts |

Authenticated requests send `Authorization: Bearer <token>`.

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- A MySQL 8 database
- An SMTP mailbox for newsletter emails
- An OpenAI API key (only for the ask endpoint)

### Install

```bash
git clone https://github.com/sulthanularief148/arief-blog-backend.git
cd arief-blog-backend
npm install
```

### Environment variables

Create a `.env` file in the project root (it is git-ignored):

```env
PORT=4000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_NAME=your_db_name

JWT_SECRET=a_long_random_string
ADMIN_USERNAME=your_admin_username
ADMIN_PASSWORD=your_admin_password

EMAIL_HOST=smtp.your-provider.com
EMAIL_PORT=465
EMAIL_USER=you@example.com
EMAIL_PASS=your_smtp_password

OPENAI_API_KEY=your_openai_api_key
```

| Variable | Purpose |
|---|---|
| `DB_*` | MySQL connection (TLS is required when `NODE_ENV=production`) |
| `JWT_SECRET` | Signs admin tokens |
| `ADMIN_USERNAME`, `ADMIN_PASSWORD` | The single admin login |
| `EMAIL_*` | SMTP server for newsletter emails (secure connection, e.g. port 465) |
| `OPENAI_API_KEY` | Used by the ask endpoint; get one from the OpenAI platform |

### Database

On start-up the server creates the `blogs` and `admin_users` tables. The `comments` and `subscribers` tables used by the comment and newsletter endpoints must already exist in the database.

### Run

```bash
npm start          # nodemon server.js (auto-reload) on http://localhost:4000
npm run server     # plain node server.js
```

## Available Scripts

| Command | What it does |
|---|---|
| `npm start` | `nodemon server.js` |
| `npm run server` | `node server.js` |
| `npm run build` | No-op (no build step is needed) |

## Deployment

`vercel.json` builds `server.js` with `@vercel/node` and routes every path to it. Set the environment variables above in the Vercel project settings with `NODE_ENV=production`, then deploy with the Vercel CLI or a Git integration.

## License

ISC (as declared in `package.json`).

---

Built by Sulthanul Arief — WebFarm Technovate (https://webfarmtech.com) · https://arief.pro
