# Database Setup & Local Deployment Instructions

## Quick Start

### 1. Install Dependencies
```bash
npm install
```

### 2. Initialize Database
```bash
npm run db:init
```

This command will:
- Create the SQLite database with all tables and indexes
- Migrate all data from JSON files to the database
- Database file: `data/eglise_vivante.db`

### 3. Run Development Server
```bash
npm run dev
```

The application will be available at: **http://localhost:3000**

## Database Information

### Location
- **Database File**: `data/eglise_vivante.db` (SQLite)
- **Schema**: See `DATABASE_SCHEMA.md` for detailed table information

### Tables Created
1. **users** - User accounts (admin, members)
2. **pastors** - Pastor/leadership profiles
3. **ministries** - Church ministry departments
4. **events** - Church events and conferences
5. **sermons** - Sermon/message records
6. **blogs** - Blog articles and devotionals
7. **testimonials** - Member testimonies
8. **prayer_requests** - Prayer requests
9. **donations** - Donation records
10. **event_registrations** - Event registrations
11. **ministry_applications** - Volunteer applications
12. **media** - Media files (images/videos)
13. **settings** - Application settings

## Available NPM Scripts

| Script | Purpose |
|--------|---------|
| `npm run dev` | Start development server with hot reload |
| `npm run db:setup` | Create database schema |
| `npm run db:migrate` | Migrate data from JSON to SQLite |
| `npm run db:init` | Run both setup and migration |
| `npm run build` | Build for production |
| `npm run start` | Run production build |
| `npm run clean` | Clean build artifacts |

## Accessing the Application

- **Frontend**: http://localhost:3000
- **API Server**: http://localhost:3000 (same port)

### Default Test Accounts

| Email | Password | Role |
|-------|----------|------|
| admin@eglisevivantekabuga.org | See seeds | admin |
| member@eglisevivantekabuga.org | See seeds | member |

## Data Files

The application loads initial data from JSON files in the `data/` directory:
- `users.json` - User accounts
- `pastors.json` - Pastor profiles
- `ministries.json` - Ministry information
- `events.json` - Church events
- `sermons.json` - Sermon library
- `blogs.json` - Blog articles
- `testimonials.json` - Member testimonies

## Database Features

- **SQLite 3** for reliable local storage
- **Foreign Key Constraints** for data integrity
- **Indexes** for optimized queries
- **Timestamps** for audit trails
- **Status Enums** for controlled values

## Troubleshooting

### Port Already in Use
If port 3000 is busy, the development server will prompt you for an alternative.

### Database Issues
If you encounter database errors:
```bash
# Reset database and recreate
rm data/eglise_vivante.db
npm run db:init
```

### Missing Dependencies
If you get module errors:
```bash
npm install
npm run db:init
```

## API Documentation

The server at `http://localhost:3000` provides the following endpoints:
- Authentication endpoints (login, register, password reset)
- User profile management
- Event registration and management
- Ministry applications
- Blog and sermon retrieval
- Prayer request submission
- Donation tracking
- Media upload and management

See `server.js` for complete endpoint documentation.
