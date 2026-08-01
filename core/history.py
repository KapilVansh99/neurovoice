"""
core/history.py
-----------------
Lightweight SQLite-backed storage for prediction history, used by the
admin dashboard (recent predictions table, CSV export, aggregate stats).
Uses only the Python standard library's sqlite3 — no extra dependency,
and works out of the box on Render's ephemeral filesystem.

Note: On Render's free tier the filesystem is ephemeral (resets on
redeploy). For a persistent history across deploys, swap DB_PATH for a
mounted disk or an external database — the rest of the app is unaffected.
"""

import sqlite3
import os
import csv
import io
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(BASE_DIR, "instance", "history.db")


def _connect():
    os.makedirs(os.path.dirname(DB_PATH), exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = _connect()
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS predictions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            patient_id TEXT NOT NULL,
            timestamp TEXT NOT NULL,
            prediction INTEGER NOT NULL,
            probability REAL NOT NULL,
            risk_tier TEXT NOT NULL,
            model_used TEXT NOT NULL
        )
        """
    )
    conn.commit()
    conn.close()


def log_prediction(patient_id, prediction, probability, risk_tier, model_used):
    conn = _connect()
    conn.execute(
        "INSERT INTO predictions (patient_id, timestamp, prediction, probability, risk_tier, model_used) "
        "VALUES (?, ?, ?, ?, ?, ?)",
        (patient_id, datetime.utcnow().isoformat(timespec="seconds"), prediction, probability, risk_tier, model_used),
    )
    conn.commit()
    conn.close()


def get_recent(limit=50):
    conn = _connect()
    rows = conn.execute(
        "SELECT * FROM predictions ORDER BY id DESC LIMIT ?", (limit,)
    ).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_stats():
    conn = _connect()
    total = conn.execute("SELECT COUNT(*) AS c FROM predictions").fetchone()["c"]
    pd_count = conn.execute("SELECT COUNT(*) AS c FROM predictions WHERE prediction = 1").fetchone()["c"]
    avg_conf = conn.execute("SELECT AVG(probability) AS a FROM predictions").fetchone()["a"] or 0
    high_risk = conn.execute("SELECT COUNT(*) AS c FROM predictions WHERE risk_tier = 'High'").fetchone()["c"]
    moderate_risk = conn.execute("SELECT COUNT(*) AS c FROM predictions WHERE risk_tier = 'Moderate'").fetchone()["c"]
    low_risk = conn.execute("SELECT COUNT(*) AS c FROM predictions WHERE risk_tier = 'Low'").fetchone()["c"]
    conn.close()
    return {
        "total_predictions": total,
        "pd_flagged": pd_count,
        "healthy_flagged": total - pd_count,
        "avg_confidence": round(avg_conf * 100, 1),
        "high_risk_count": high_risk,
        "moderate_risk_count": moderate_risk,
        "low_risk_count": low_risk,
    }


def export_csv():
    """Returns a CSV string of all prediction history."""
    conn = _connect()
    rows = conn.execute("SELECT * FROM predictions ORDER BY id DESC").fetchall()
    conn.close()

    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["ID", "Patient ID", "Timestamp (UTC)", "Prediction", "Probability", "Risk Tier", "Model Used"])
    for r in rows:
        writer.writerow([
            r["id"], r["patient_id"], r["timestamp"],
            "Parkinson's Indicators" if r["prediction"] == 1 else "Healthy",
            f"{r['probability']*100:.2f}%", r["risk_tier"], r["model_used"],
        ])
    return buf.getvalue()
