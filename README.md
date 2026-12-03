# EDUPILOT AI — Your Personal AI Learning Companion

**Adaptive AI learning companion, smart dependency roadmaps, semantic document search, coding lab, and academic analytics built specifically for college students.**

---

## 1. Overview & Architecture

EDUPILOT AI replaces static one-size-fits-all dashboards with a real-time, personalized learning loop powered by **Google Gemini (`@google/genai`)** on a secure Node.js/Express backend and **Firebase Authentication + Cloud Firestore** for persistent multi-device sync.

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4 (dual Dark & Light themes), Lucide Icons
- **Backend**: Express (`server.ts`), Zod request validation, Multer in-memory file uploads, `express-rate-limit`, Firebase ID Token RS256 verification (`server/firebaseAuth.ts`)
- **Database & Auth**: Firebase Authentication (Google Sign-In) + Cloud Firestore (`firestore.rules` with strict schema validation & RBAC)
- **AI Engine**: Server-side `@google/genai` SDK (`GEMINI_API_KEY` never shipped to client bundles)

```
├── server.ts                          # Express + Vite full-stack server (port 3000)
├── server/
│   ├── config.ts                      # Environment variable loading
│   ├── firebaseAuth.ts                # RS256 Firebase ID token verification
│   ├── services/edupilotGemini.ts     # 6 AI engines, Search grounding & Gemini embeddings
│   └── routes/edupilotRoutes.ts       # Protected /api/edupilot/* + Judge0 sandbox proxy
├── src/
│   ├── firebase.ts                    # Firebase App, Auth, named Firestore client & ErrorInfo handler
│   ├── services/firestoreService.ts   # Strictly rule-compliant CRUD, XP, streaks, badges, adaptive calibration
│   ├── data/curriculumSeed.ts         # College dependency roadmaps, coding problems & curated starter catalog
│   └── components/                    # LandingPage, AuthGate, OnboardingWizard, DashboardView, AILearningHub,
│                                      # LearningPathView, ResourcesView, CodeLabView, LibraryView,
│                                      # AnalyticsGamificationView, AdminDashboard
├── firestore.rules                    # Hardened security rules (verified with @firebase/eslint-plugin-security-rules)
├── firebase-blueprint.json            # Intermediate Firestore schema blueprint
├── Dockerfile & docker-compose.yml    # Containerized deployment configuration
└── render.yaml                        # One-click Render blueprint
```

---

## 2. Core Features

1. **Personalized Onboarding & Continuous Calibration**: Captures college, branch, semester, subjects, academic goals, learning style, and daily availability; Gemini generates an initial academic strategy with transparent model confidence that evolves after every quiz attempt (with manual student override).
2. **6 Gemini AI Learning Engines**:
   - **Personal AI Tutor**: Simple Intuition, Technical Rigor, Step-by-Step, Hint-Before-Answer, and Practice Drill modes.
   - **Knowledge Gap Detector**: Analyzes real quiz accuracy, weak concept tags, and topic progress.
   - **AI Study Plan Generator**: Builds daily/weekly exam schedules with interactive task checkboxes and regeneration.
   - **Notes & Flashcards Generator**: Converts pasted text or uploaded PDF/TXT/MD into structured notes, key definitions, formulas, and interactive flip flashcards.
   - **Adaptive Quiz Generator**: Targets past weak concepts, grades responses, persists attempts, and recalculates AI complexity.
   - **Doubt Solver**: Accepts text, student attempts, and image/PDF problem uploads for 5-stage conceptual walkthroughs.
3. **Smart Dependency Learning Path**: Module → Chapter → Topic graph with prerequisite locking (`70%+` threshold), progress bars, and AI next-topic recommendations.
4. **Search-Grounded Resource Discovery**: Real external links retrieved via Gemini Google Search grounding alongside admin-curated academic resources.
5. **Interactive Code Lab**: Python, C++, and Java editor with test cases, Gemini debugging/complexity reviews, and optional Judge0 remote execution (`JUDGE0_API_URL`).
6. **Student Library & Semantic Search**: Upload PDFs/TXT/MD files, organize collections, and ask questions grounded in your personal documents via `gemini-embedding-2`.
7. **Analytics, Gamification & Admin Portal**: Real-data charts, XP levels, daily streaks, achievement badges, weekly challenges, and a role-gated Admin Dashboard.

---

## 3. Local Development Setup

1. **Install dependencies**
   ```bash
   npm install
   ```
2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` (and optionally `JUDGE0_API_URL` / `JUDGE0_API_KEY` for remote code execution).
3. **Run development server**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

---

## 4. Docker & Cloud Deployment

### Docker Compose
```bash
GEMINI_API_KEY=your_key_here docker compose up --build
```

### Render / Google Cloud Run / Railway
- Use the included `Dockerfile` or `render.yaml` (`npm install && npm run build` → `npm start`).
- Set `NODE_ENV=production` and `GEMINI_API_KEY` in your cloud service secrets.
- Deploy `firestore.rules` via Firebase CLI (`firebase deploy --only firestore:rules`) when managing your own Firebase project.

---

## 5. Known Limitations & Operational Notes

- Remote code execution in the Code Lab requires configuring `JUDGE0_API_URL`; without it, students can still write code and run Gemini Conceptual Evaluation and Debugging safely without executing untrusted code on the app server.
- Review `firestore.rules` and `ADMIN_BOOTSTRAP_EMAIL` before sharing broadly in production.
