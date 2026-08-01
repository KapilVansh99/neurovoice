"""
core/routes_admin.py
----------------------
Simple admin dashboard: recent prediction history, aggregate stats,
model performance summary, and CSV export. No auth is implemented here
by default (add Flask-Login / basic auth before exposing publicly on
a real deployment — see README "Securing the Admin Page").
"""

from flask import Blueprint, render_template, Response
from core import history
from core.predictor import predictor

admin_bp = Blueprint("admin", __name__, url_prefix="/admin")


@admin_bp.route("/")
def dashboard():
    return render_template(
        "admin.html",
        stats=history.get_stats(),
        records=history.get_recent(50),
        metrics=predictor.metrics,
        model_name=predictor.best_model_name,
    )


@admin_bp.route("/export.csv")
def export_csv():
    csv_data = history.export_csv()
    return Response(
        csv_data,
        mimetype="text/csv",
        headers={"Content-Disposition": "attachment; filename=neurovoice_prediction_history.csv"},
    )
