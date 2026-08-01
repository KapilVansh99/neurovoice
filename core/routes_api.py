"""
core/routes_api.py
---------------------
JSON/API endpoints consumed by the frontend JavaScript:
  POST /api/predict        -> run the model, log history, return result + recommendations
  POST /api/report          -> generate and stream a PDF report for a given result
  GET  /api/feature-importance -> feature importance values for the chart
"""

import uuid
from flask import Blueprint, request, jsonify, send_file
import io

from core.predictor import predictor
from core.recommendation_engine import generate_recommendation
from core import history
from core.report_generator import build_report_pdf

api_bp = Blueprint("api", __name__, url_prefix="/api")


@api_bp.route("/predict", methods=["POST"])
def predict():
    payload = request.get_json(silent=True) or {}

    missing = [f for f in predictor.features if f not in payload or payload[f] in (None, "")]
    if missing:
        return jsonify({"error": f"Missing values for: {', '.join(missing[:3])}"
                                  f"{' and more' if len(missing) > 3 else ''}"}), 400

    try:
        prediction, probability = predictor.predict(payload)
    except (ValueError, TypeError):
        return jsonify({"error": "One or more feature values are invalid numbers."}), 400

    result = generate_recommendation(probability)
    result["prediction"] = prediction
    result["prediction_label"] = "Parkinson's Indicators Detected" if prediction == 1 else "No Significant Indicators"
    result["model_used"] = predictor.best_model_name
    result["patient_id"] = payload.get("patient_id") or f"NV-{uuid.uuid4().hex[:8].upper()}"

    history.log_prediction(
        patient_id=result["patient_id"],
        prediction=prediction,
        probability=probability,
        risk_tier=result["risk_tier"],
        model_used=predictor.best_model_name,
    )

    return jsonify(result)


@api_bp.route("/report", methods=["POST"])
def report():
    payload = request.get_json(silent=True) or {}
    required = ["risk_tier", "probability_percent", "doctor", "diet", "exercise",
                "medication", "mental_wellness", "lifestyle", "precautions"]
    if not all(k in payload for k in required):
        return jsonify({"error": "Incomplete result payload."}), 400

    patient_id = payload.get("patient_id", "NV-UNKNOWN")
    pdf_bytes = build_report_pdf(patient_id, payload)

    return send_file(
        io.BytesIO(pdf_bytes),
        mimetype="application/pdf",
        as_attachment=True,
        download_name=f"NeuroVoice_Report_{patient_id}.pdf",
    )


@api_bp.route("/feature-importance")
def feature_importance():
    return jsonify(predictor.top_features(10))


@api_bp.route("/sample/<int:index>")
def sample(index):
    if 0 <= index < len(predictor.samples):
        return jsonify(predictor.samples[index])
    return jsonify({"error": "Sample not found"}), 404
