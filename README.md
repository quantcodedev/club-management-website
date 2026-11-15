# L33TL3G10N — Tech Club Management Platform

Centralized student technology club platform for academic resources, technical events, official notices, peer networking with server-side privacy controls, and project showcase with team recruitment.

## Architecture
- **Frontend**: React 19 + TypeScript + Tailwind CSS v4 (`Bricolage Grotesque`, `Plus Jakarta Sans`, `JetBrains Mono`)
- **Backend**: Node.js + Express (`server.ts`, `server/src/`)
- **Persistence**: Built-in `node:sqlite` (`data/l33tl3g10n.db`) with foreign keys, unique constraints, and transactional operations, plus `database/schema.sql` reference DDL.
- **File Storage**: Validated local storage in `uploads/` via `multer` (allowlisted extensions & MIME types, 10 MB limit, randomized filenames).

## Core Modules
1. **Authentication & RBAC**: `bcryptjs` password hashing, HTTP-only session cookies (`l33t_session`), server-enforced `STUDENT` and `ADMIN` roles.
2. **Academic Resource Repository**: Upload, search, filter by subject/semester/category, paginate, and download.
3. **Notice Board**: Public and members-only bulletins, pinned highlights, and admin publish/edit/archive workflows.
4. **Events & Registrations**: Transactional seat booking with deadline, capacity, and duplicate-registration prevention, plus admin attendee rosters.
5. **Network Directory & Privacy**: Filterable student profiles with server-side enforcement of `PUBLIC` / `MEMBERS` / `PRIVATE` visibility, email hiding, and per-platform link visibility.
6. **Projects & Team Recruitment**: Project creation, recruitment open/close toggles, recruitment application form with explicit contact-sharing consent, owner review (`Under Review`, `Accepted`, `Rejected`), automatic team membership creation, and notifications.
7. **Admin Console**: Live platform metrics, audit logs, member moderation, and content archiving.

## Demo Accounts (Seeded Automatically on First Boot)
- **Administrator**: `harsh.admin@l33tl3g10n.edu` / `Admin@L33t2026`
- **Student**: `aanya.verma@l33tl3g10n.edu` / `Student@L33t2026`

## Local Commands
- `npm run dev` — Start full-stack Express + Vite server on port 3000
- `npm run build` — Build production client bundle into `dist/`
- `npm run lint` — TypeScript check (`tsc --noEmit`)
