# CockyMock

A full-stack mock trial management platform designed for the University of South Carolina Mock Trial program.

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [User Roles and Permissions](#user-roles-and-permissions)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Development Roadmap](#development-roadmap)
- [Development Status](#development-status)

## Overview

CockyMock is a full-stack web application designed to centralize team management, case preparation, and competitive development for the University of South Carolina Mock Trial program.

Built around the structure of American Mock Trial Association (AMTA) competitions, CockyMock provides captains and team members with a shared workspace to collaborate on case strategy, prepare examinations, manage assignments, and practice courtroom skills throughout the competitive season.

The application aims to improve team organization, accountability, communication, and preparation from the initial case release through the National Championship Tournament.

## Features

### Team Management

- Captain and team member accounts with role-based permissions
- Team roster and membership management
- Side-specific attorney, witness, and timekeeper assignments
- Cross-examination writing assignments and coverage tracking
- Individual member profiles and responsibilities

### Case Preparation

- Civil and criminal case configuration
- Centralized case packet and exhibit management
- Claim and charge prong tracking
- Team theories and themes for both sides
- Witness preparation and supporting evidence references
- Case material revision management

### Attorney Workspace

- Pretrial preparation
- Opening statements and closing arguments
- Direct and cross examinations
- Collaborative document editing with assignment-based permissions
- Captain feedback, comments, and revision history
- Cross-examination assignment matrix
- Packet citations and evidence references

### Practice and Training

- Case law application exercises
- Midlands Rules of Evidence and objection practice
- Captain-created quizzes and assessments
- Individual performance tracking and feedback
- Structured practice agendas and timed rehearsals
- Witness examination preparation

### Assignment Management

- Individual and team-wide assignments
- Custom deadlines and submission tracking
- Assignment review and completion management
- Overdue assignment tracking
- Integration with case documents, exercises, and team events

### Scheduling and Competition

- Centralized team calendar
- Practice, scrimmage, and tournament scheduling
- Building, room, and location information
- Tournament round preparation and lineup management
- Captains' meeting preparation
- Witness selections and call orders
- Post-round feedback and performance review

## User Roles and Permissions

The table covers team permissions for a single semester. Executives have
organization-wide visibility and annual appointments. The permanent system
administrator handles technical recovery. See [ADR-001](docs/decisions/ADR-001-technology-stack.md)
for role combinations, executive permissions and historical access.

Account permissions are separate from competitive trial roles,
allowing captains to simultaneously serve as attorneys, witnesses,
or timekeepers.

| Functionality | Captain | Team Member |
|---|:---:|:---:|
| View team roster | ✅ | ✅ |
| Add and remove members | ✅ | ❌ |
| Assign trial roles | ✅ | ❌ |
| Configure case type | ✅ | ❌ |
| Upload case materials | ✅ | ❌ |
| View case materials | ✅ | ✅ |
| Edit case prongs | ✅ | ❌ |
| Edit theories and themes | ✅ | ❌ |
| View theories and themes | ✅ | ✅ |
| View team documents | ✅ | ✅ |
| Edit assigned documents | ✅ | ✅ |
| Edit all team documents | ✅ | ❌ |
| Comment on shared documents | ✅ | ✅ |
| Create and assign quizzes | ✅ | ❌ |
| Complete assigned quizzes | ✅ | ✅ |
| Review team practice results | ✅ | ❌ |
| Create and manage assignments | ✅ | ❌ |
| Complete assigned work | ✅ | ✅ |
| Manage team schedule | ✅ | ❌ |
| View team schedule | ✅ | ✅ |
| Manage tournament lineups | ✅ | ❌ |

## Technology Stack

### Frontend

| Technology | Purpose |
|---|---|
| React | User interface and component development |
| TypeScript | Static typing and application logic |
| Vite | Development server and production builds |
| Tailwind CSS | Utility-based styling |
| CSS | Custom styling and responsive layouts |
| Lucide React | Icons and visual interface elements |
| pnpm | Package and dependency management |

### Backend

The following choices are approved for implementation. The current frontend still uses
browser storage and demonstration accounts.

| Area | Selected technologies |
|---|---|
| Core API | Java, Spring Boot, Maven Wrapper, feature packages |
| API contracts | REST, JSON, Jakarta Bean Validation, OpenAPI and Swagger UI |
| Authentication | Spring Security, email magic links and server-side sessions |
| Data | PostgreSQL, Spring Data JPA, Hibernate, Flyway |
| Collaborative editing | Tiptap, Yjs, Node.js, TypeScript, Hocuspocus and WebSockets |
| Hosting | Render, Docker and Neon for shared development PostgreSQL |
| Files and email | Cloudflare R2 and Resend |
| Backend tests | JUnit Jupiter, Mockito, Spring Boot Test, MockMvc and Testcontainers |
| Frontend tests | Vitest, React Testing Library and Playwright |

[ADR-001](docs/decisions/ADR-001-technology-stack.md) records the tradeoffs, access rules and release plan.

### Development Tools

| Tool | Purpose |
|---|---|
| Git | Version control |
| GitHub | Source code hosting and collaboration |
| GitHub Projects | Sprint planning and task management |
| GitHub Actions | Automated checks and builds, with manual Render releases initially |
| Ubuntu | Primary development environment |
| IntelliJ IDEA and Visual Studio Code | Java and frontend development |
| DBeaver Community | PostgreSQL management |
| Figma | Interface design and prototyping |

## Project Structure

CockyMock follows a monorepo architecture, organizing the frontend,
backend, and project documentation within a single repository.

    CockyMock/
    │
    ├── frontend/
    │   ├── .figma/
    │   │   └── make/
    │   │       └── site.json
    │   ├── public/
    │   │   ├── assets/
    │   │   │   ├── cockymock-block-c.png
    │   │   │   └── cockymock-team.jpg
    │   │   └── favicon.png
    │   ├── src/
    │   │   ├── App.tsx
    │   │   ├── main.tsx
    │   │   ├── index.css
    │   │   └── vite-env.d.ts
    │   ├── index.html
    │   ├── package.json
    │   ├── pnpm-lock.yaml
    │   ├── tsconfig.json
    │   └── vite.config.ts
    │
    ├── backend/
    │   ├── pom.xml
    │   ├── compose.yaml
    │   └── src/
    │
    ├── docs/
    │   ├── BACKEND-HANDOFF.md
    │   └── decisions/
    │       └── ADR-001-technology-stack.md
    │
    ├── .gitignore
    └── README.md

### Frontend

Contains the React application, user interface components, styling,
static assets, and client-side application logic.

### Backend

Spring Boot provides health checks and demo membership queries backed by PostgreSQL.
Authentication, scoped permissions and persistent roster changes are still in progress.

### Documentation

Contains project requirements, architectural decisions, database
designs, development plans, and implementation documentation.

## Getting Started

### Prerequisites

- Git
- Node.js 22.12 or a compatible newer version
- pnpm
- Visual Studio Code or another preferred code editor

### Clone the Repository

    git clone https://github.com/ryannewhouse11/CockyMock.git
    cd CockyMock

### Frontend Installation

Navigate to the frontend directory.

    cd frontend

Install project dependencies.

    pnpm install --frozen-lockfile

Start the development server.

    pnpm dev

Open the local URL provided by Vite in your browser.

### Production Build

Generate an optimized production build.

    pnpm build

Preview the production build locally.

    pnpm preview

### Backend Installation

Follow the [backend setup guide](backend/README.md) for Java 21, Docker Compose, Maven and the demo profile.

## Development Roadmap

Development is organized into seven planned two-week sprints.

| Sprint | Focus | Status |
|:---:|---|---|
| 1 | Backend foundations, authentication and case analysis | In Progress |
| 2 | Schedule and assignment management | Planned |
| 3 | Case management and strategy | Planned |
| 4 | Attorney and witness preparation | Planned |
| 5 | Practice exercises and quizzes | Planned |
| 6 | Tournament and competition management | Planned |
| 7 | Testing, optimization, and deployment | Planned |

### Sprint 1 — Backend Foundations

- [x] Initialize GitHub repository
- [x] Establish project directory structure
- [ ] Configure development environment
- [ ] Configure GitHub Projects and milestones
- [x] Select backend technology stack
- [ ] Design relational database schema
- [x] Establish database connection
- [ ] Walk through the case analysis workflow with Ryan before implementation
- [ ] Implement and verify the agreed case analysis workflow in Sprint 1
- [ ] Implement user authentication
- [ ] Implement role-based authorization
- [ ] Implement team membership management
- [ ] Connect frontend to backend
- [ ] Test authentication and permissions

## Development Status

**Current Phase:** Sprint 1 — Backend Foundations

The React demo uses browser storage. The Java API runs separately. Sprint 1 now includes case analysis. The broader case management and strategy work remains in Sprint 3.

The features and permissions described in this README represent
the intended scope of the application and are at various stages
of implementation.

## Author

**Ryan Newhouse**

University of South Carolina

GitHub: [@ryannewhouse11](https://github.com/ryannewhouse11)