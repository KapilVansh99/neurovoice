"""
config.py
----------
Environment-driven configuration. Debug mode and secret key are controlled
via environment variables so the app is production-safe by default on
Render (FLASK_DEBUG unset => debug off).
"""

import os


class Config:
    SECRET_KEY = os.environ.get("SECRET_KEY", "dev-secret-key-change-in-production")
    DEBUG = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    JSON_SORT_KEYS = False
