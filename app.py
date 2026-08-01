"""
app.py
-------
NeuroVoice — AI-Based Parkinson's Disease Prediction and Recommendation System.

Application entry point. Uses the Flask application-factory pattern and
registers three blueprints:
  - main  (core/routes_main.py)  : public site pages
  - api   (core/routes_api.py)   : JSON endpoints used by the frontend JS
  - admin (core/routes_admin.py) : prediction-history dashboard

Run locally:
    python3 app.py
Run in production (Render):
    gunicorn app:app
"""

import os
from flask import Flask, render_template

from config import Config
from core import history


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    # Ensure the SQLite history table exists on startup
    history.init_db()

    from core.routes_main import main_bp
    from core.routes_api import api_bp
    from core.routes_admin import admin_bp

    app.register_blueprint(main_bp)
    app.register_blueprint(api_bp)
    app.register_blueprint(admin_bp)

    @app.errorhandler(404)
    def not_found(e):
        return render_template("404.html"), 404

    @app.context_processor
    def inject_globals():
        return {"app_name": "NeuroVoice"}

    return app


app = create_app()

if __name__ == "__main__":
    # Local development only. In production, Render runs this via gunicorn
    # (see Procfile), so this block never executes there.
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=app.config["DEBUG"])
