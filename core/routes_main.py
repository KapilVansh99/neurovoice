"""
core/routes_main.py
---------------------
Public-facing site routes: landing page, prediction workspace, and the
static informational pages (About, How It Works, Contact, FAQ).
"""

from flask import Blueprint, render_template
from core.predictor import predictor

main_bp = Blueprint("main", __name__)


@main_bp.route("/")
def index():
    return render_template(
        "index.html",
        metrics=predictor.metrics,
        model_name=predictor.best_model_name,
        n_features=len(predictor.features),
    )


@main_bp.route("/predict")
def predict_page():
    return render_template(
        "predict.html",
        features=predictor.features,
        samples=predictor.samples,
        model_name=predictor.best_model_name,
    )


@main_bp.route("/about")
def about():
    return render_template("about.html", metrics=predictor.metrics, model_name=predictor.best_model_name)


@main_bp.route("/how-it-works")
def how_it_works():
    return render_template("how_it_works.html", features=predictor.features)


@main_bp.route("/contact")
def contact():
    return render_template("contact.html")


@main_bp.route("/faq")
def faq():
    return render_template("faq.html")
