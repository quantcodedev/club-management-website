# L33TL3G10N — Engineering Standards & Architecture Guide

## Overview
L33TL3G10N is a centralized university technology club management platform covering public club discovery, role-based student & administrator portals, an academic resource repository, an official notice board, technical events with transactional capacity enforcement, a privacy-aware student network directory, and a project showcase with team recruitment.

## Core Engineering Principles
- **Separation of Concerns**:
  - `server/src/config/`: Database initialization, schema bootstrapping, and seed helpers.
  - `server/src/middleware/`: Authentication, RBAC (`STUDENT`, `ADMIN`), rate limiting, and error handling.
  - `server/src/services/`: Business logic, transactional operations (event registration, project recruitment acceptance), privacy projection, and audit logging.
  - `server/src/routes/`: REST endpoints with strict input validation and parameterized SQL queries.
  - `src/`: Modular React + TypeScript frontend separated into `types/`, `services/api.ts`, `components/`, and domain views.
- **Security by Design**:
  - Passwords hashed with `bcryptjs` (cost factor 10+).
  - HTTP-only, `SameSite=Lax` signed/token session cookies stored server-side in `sessions` table with expiration.
  - Strict server-side authorization and ownership checks on every protected route; never trust client-submitted IDs or roles.
  - Privacy enforcement happens inside server queries & response mappers (private emails and disabled social links are never serialized to unauthorized callers).
  - File uploads validated by MIME type, extension allowlist, size limit (10 MB), and safe randomized storage filenames (`uploads/`).
- **Visual Design System**:
  - Warm archival editorial aesthetic: Ivory `#F6F3EC`, Parchment `#E9E3D8`, Paper `#FAF8F4`, Charcoal `#171916`, Vermilion `#D94E28`, Muted Olive `#5D6939`.
  - Zero blue or navy brand colors.
  - Zero pill-badge clutter on static metadata; tabular numerals for dates, capacities, and metrics.
- **Verification Discipline**:
  - Never fabricate test results. Verify builds (`npm run build`), type checking (`npm run lint`), and end-to-end API/UI workflows directly.
