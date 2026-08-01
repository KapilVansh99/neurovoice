# NeuroVoice — AI-Based Parkinson's Disease Prediction & Recommendation System

A production-styled healthcare AI web application that screens for Parkinson's
Disease risk from voice biomarkers and delivers risk-tiered lifestyle, diet,
exercise, medication, and medical-guidance recommendations.

Built with **Flask + Scikit-learn** on the backend and a **Bootstrap 5**
glassmorphism/dark-mode frontend, with **Chart.js** visualizations and
**ReportLab** PDF report generation.

---

## ✨ Features

- **Landing page** — animated hero, count-up stat cards, feature grid
- **Voice screening workspace** — split-screen layout: grouped, tooltip-annotated
  input form on the left; live results panel on the right
- **Sample-subject loader** — instantly demo the app with real test-set data,
  no manual data entry required
- **Real-time prediction** — Random Forest model (89.7% accuracy, 93.3% F1)
  served via a JSON API, rendered without a page reload
- **Confidence gauge + feature-importance chart** — Chart.js visualizations,
  no static images
- **Six-category recommendation engine** — Doctor, Diet, Exercise, Medication,
  Mental Wellness, and Lifestyle guidance, tiered by Low/Moderate/High risk
- **Downloadable PDF report** — professionally formatted, one click, via
  ReportLab (no external service required)
- **Admin dashboard** — prediction history, aggregate stats, CSV export
- **Dark/light mode toggle** — persisted via localStorage
- **Fully responsive** — mobile-first Bootstrap 5 layout
- **About / How It Works / FAQ / Contact** informational pages

---

## 🏗️ Architecture

The project follows an MVC-style structure: routes (controllers) are
separated by concern into Flask blueprints, ML/business logic lives in
`core/`, and templates use Jinja inheritance from a single `base.html`.

```
neurovoice/
├── app.py                     # Application factory, blueprint registration
├── config.py                  # Environment-driven config (debug, secret key)
├── requirements.txt
├── Procfile                   # Render/Heroku start command (gunicorn)
├── render.yaml                # Render Blueprint (one-click deploy config)
├── runtime.txt                # Python version pin
├── .env.example
│
├── core/                      # Business logic layer
│   ├── predictor.py           # Model/scaler loading + inference
│   ├── recommendation_engine.py  # Rule-based risk-tier recommendations
│   ├── history.py             # SQLite prediction history (admin dashboard)
│   ├── report_generator.py    # PDF report generation (ReportLab)
│   ├── routes_main.py         # Blueprint: public pages
│   ├── routes_api.py          # Blueprint: /api/* JSON endpoints
│   └── routes_admin.py        # Blueprint: /admin dashboard
│
├── data/
│   └── parkinsons.csv         # Voice-measurement dataset (22 features + status)
├── models/                    # Trained model artifacts
│   ├── best_model.joblib
│   ├── scaler.joblib
│   ├── feature_list.json
│   └── model_results.json
├── generate_dataset.py        # Rebuild the dataset (unchanged ML logic)
├── train_model.py             # Retrain models (unchanged ML logic)
│
├── templates/                 # Jinja templates (all extend base.html)
│   ├── base.html
│   ├── index.html
│   ├── predict.html
│   ├── about.html
│   ├── how_it_works.html
│   ├── contact.html
│   ├── faq.html
│   ├── admin.html
│   └── 404.html
│
├── static/
│   ├── css/style.css          # Design system (theme vars, glassmorphism, animations)
│   └── js/
│       ├── main.js            # Theme toggle, navbar scroll, count-up, FAQ, toasts
│       └── predict.js         # Form rendering, prediction, charts, PDF download
│
└── instance/                  # SQLite DB lives here at runtime (gitignored)
```

### Request flow

```
Browser (predict.html)
   │  fetch POST /api/predict  (22 feature values as JSON)
   ▼
routes_api.py → core/predictor.py → scaler.transform() → model.predict_proba()
   │
   ▼
core/recommendation_engine.py  (probability → risk tier → 6 category tips)
   │
   ▼
core/history.py (log to SQLite)  →  JSON response  →  rendered in predict.js
```

The PDF report (`POST /api/report`) re-uses the exact same result JSON the
browser already has — no re-computation, no duplicated logic.

---

## 🚀 Local Setup

```bash
# 1. Clone / unzip the project, then:
cd neurovoice
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. (Optional) Rebuild the dataset & retrain models — pretrained artifacts
#    are already included under models/, so this step is optional.
python3 generate_dataset.py
python3 train_model.py

# 4. Run the app
python3 app.py
# → open http://localhost:5000
```

The Flask dev server runs with debug **off** by default (see `config.py`).
To enable debug locally: `export FLASK_DEBUG=true` (macOS/Linux) or
`set FLASK_DEBUG=true` (Windows) before running `python3 app.py`.

---

## ☁️ Deploying to Render

### Option A — One-click Blueprint (recommended)

1. Push this project to a GitHub repository.
2. In the Render dashboard: **New → Blueprint**, connect the repo.
3. Render reads `render.yaml` automatically and provisions the web service —
   no manual configuration needed. Click **Apply**.
4. Wait for the build to finish; your app will be live at
   `https://<your-service-name>.onrender.com`.

### Option B — Manual Web Service

1. Render dashboard → **New → Web Service** → connect your repo.
2. Settings:
   - **Environment:** Python 3
   - **Build Command:** `pip install -r requirements.txt`
   - **Start Command:** `gunicorn app:app --bind 0.0.0.0:$PORT`
3. Add an environment variable `SECRET_KEY` with any random string
   (Render can auto-generate one).
4. Deploy.

### Notes on Render's filesystem

Render's free-tier filesystem is **ephemeral** — it resets on every deploy
and after periods of inactivity. This means:
- The SQLite prediction history (`instance/history.db`) will reset on
  redeploy. For persistent history across deploys, attach a
  [Render Disk](https://render.com/docs/disks) and point `DB_PATH` in
  `core/history.py` at the mounted path, or swap SQLite for a managed
  Postgres instance (Render offers this natively).
- The trained model files under `models/` are committed to the repo, so
  they're always present — no retraining needed on deploy.

---

## 🔒 Securing the Admin Page

The `/admin` dashboard has **no authentication** in the default setup — it's
meant for local demonstration. Before exposing it on a public deployment,
add one of:
- Flask-Login with a single hardcoded admin account
- HTTP Basic Auth via a small `before_request` check in `routes_admin.py`
- A reverse-proxy-level password (e.g., Render's paid-tier IP allowlisting)

---

## 🧠 About the Model

Three classifiers were trained and compared during development — Random
Forest, SVM (RBF kernel), and Logistic Regression — on 22 acoustic voice
biomarkers (jitter, shimmer, HNR, RPDE, DFA, spread1/2, D2, PPE, etc.),
modeled on the structure of the well-known UCI Parkinson's voice dataset
(Little et al., 2007). Random Forest was selected for its top F1-score and
cross-validation stability:

| Metric | Score |
|---|---|
| Accuracy | 89.7% |
| Precision | 87.5% |
| Recall | 100% |
| F1-Score | 93.3% |
| ROC-AUC | 0.886 |

**To use the real UCI dataset** instead of the included representative
sample, download it from
[archive.ics.uci.edu/dataset/174/parkinsons](https://archive.ics.uci.edu/dataset/174/parkinsons),
save it as `data/parkinsons.csv` with the same column names, and re-run
`python3 train_model.py` — no other code changes are required.

---

## 🩺 Disclaimer

NeuroVoice is an **academic prototype** for demonstration purposes. It is
**not** a certified medical device and must not be used for real clinical
diagnosis. Always consult a qualified neurologist for an actual diagnosis.

---

## 🗺️ Future Improvements

- Direct audio feature extraction (Praat/Parselmouth) from raw recordings,
  instead of pre-computed measurements
- Deep learning on raw spectrograms (CNN/LSTM)
- SHAP-based per-prediction explainability
- Multi-modal fusion with gait/tremor sensor data
- Authenticated multi-user accounts with longitudinal symptom tracking
- Postgres-backed history for persistence across Render redeploys
