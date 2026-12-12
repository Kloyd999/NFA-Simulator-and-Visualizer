# NFA Simulator and Visualizer

Web-based educational ε-NFA constructor, transition graph & table visualizer, and step-by-step / batch simulator.

- **Frontend:** React + Vite + Tailwind CSS + React Flow (`@xyflow/react`)
- **Backend:** Django + Django REST Framework + pure-Python `nfa_engine`
- **Database:** SQLite by default (zero setup required; MySQL is also supported)

## Prerequisites

Make sure these are installed on your computer:

- **Python** 3.11+ (check with `python --version`)
- **Node.js** 18+ and npm (check with `node --version` and `npm --version`)

## Running Locally (First-Time Setup)

You will need **two terminal windows** running at the same time: one for the backend and one for the frontend.

### 1. Start the Backend (Django)

Open a terminal in the project root folder and run:

**Windows (PowerShell):**
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

**macOS / Linux:**
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver
```

Leave this terminal running. The API will listen on `http://127.0.0.1:8000`.

> **Database note:** No database setup is required. SQLite is used by default and `backend/db.sqlite3` is created automatically by `migrate`.

### 2. Start the Frontend (React + Vite)

Open a **second** terminal in the project root folder and run:

```powershell
cd frontend
npm install
npm run dev
```

Leave this terminal running, then open **`http://localhost:5173`** in your browser. Vite automatically proxies `/api/*` requests to the Django backend at `http://127.0.0.1:8000`.

## Running Again Later

After the first-time setup, you only need to start the two servers:

- **Terminal 1 (Backend):**
  ```powershell
  cd backend
  .\.venv\Scripts\python.exe manage.py runserver
  ```
  *(On macOS/Linux: `cd backend && source .venv/bin/activate && python manage.py runserver`)*

- **Terminal 2 (Frontend):**
  ```powershell
  cd frontend
  npm run dev
  ```

## Troubleshooting

- **`http proxy error: /api/... ECONNREFUSED 127.0.0.1:8000`:** The Django backend isn't running. Make sure Terminal 1 is running `manage.py runserver` on port `8000`.
- **Port already in use:** Stop the other process using port `8000` or `5173`, then restart the server.

## Optional: Using MySQL Instead of SQLite

If you prefer to use MySQL:

1. Create a `utf8mb4` database:
   ```sql
   CREATE DATABASE nfa_simulator CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
2. Copy `backend/.env.example` to `backend/.env`, set `USE_SQLITE=0`, and fill in your `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, and `DB_PORT`.
3. Run `manage.py migrate` and `manage.py runserver` as shown above.

## Running Tests

- **Pure-Python Engine (`nfa_engine` without Django):**
  ```powershell
  $env:PYTHONPATH="backend"
  backend\.venv\Scripts\pytest.exe backend\nfa_engine\tests -v
  ```
- **Django API & Persistence Tests:**
  ```powershell
  backend\.venv\Scripts\python.exe backend\manage.py test projects -v 2
  ```
- **Frontend Tests & Build:**
  ```powershell
  npm --prefix frontend run test
  npm --prefix frontend run build
  ```

## Repository Structure

```text
backend/
  config/          Django settings, URLs, uniform JSON error handler
  nfa_engine/      Pure-Python ε-NFA engine (no Django imports) + pytest tests
  projects/        Django ORM models, DRF views, serializers, transactional services
frontend/
  src/
    api/           REST API client
    components/    Graph editor, Build panel, Transition table, Step/Batch simulators, Saved languages
    hooks/         useNfa, useSimulation
    utils/         nfaToFlow, edgeRouting
```
