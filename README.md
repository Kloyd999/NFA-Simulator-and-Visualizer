# NFA Simulator and Visualizer

Web-based educational ε-NFA constructor, transition graph & table visualizer, and step-by-step / batch simulator.

- **Frontend:** React + Vite + Tailwind CSS + React Flow (`@xyflow/react`)
- **Backend:** Django + Django REST Framework + pure-Python `nfa_engine`
- **Database:** MySQL (`utf8mb4`)

## Repository Structure

```text
backend/
  config/          Django settings, URLs, uniform JSON error handler
  nfa_engine/      Pure-Python ε-NFA engine (no Django imports) + pytest tests
  projects/        Django ORM models, DRF views, serializers, transactional services
frontend/
  src/
    api/           REST API client
    components/    Graph editor, Build panel, Transition table, Step/Batch simulators, Projects
    hooks/         useNfa, useSimulation
    utils/         nfaToFlow
```

## Setup & Running Locally

### 1. MySQL Database

Create a `utf8mb4` database in MySQL:

```sql
CREATE DATABASE nfa_simulator CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

Copy `backend/.env.example` to `backend/.env` and set your MySQL credentials (`DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT`).

### 2. Backend (Django)

```powershell
cd backend
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

### 3. Frontend (React + Vite)

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`.

## Running Tests

- **Pure-Python Engine (`nfa_engine` without Django):**
  ```powershell
  $env:PYTHONPATH="backend"
  backend\.venv\Scripts\pytest.exe backend\nfa_engine\tests -v
  ```
- **Django API & Persistence Tests:**
  ```powershell
  # Against configured MySQL (or set $env:USE_SQLITE="1" for offline SQLite test DB)
  backend\.venv\Scripts\python.exe backend\manage.py test projects -v 2
  ```
- **Frontend Tests & Build:**
  ```powershell
  npm --prefix frontend run test
  npm --prefix frontend run build
  ```
