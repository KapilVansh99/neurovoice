"""
core/predictor.py
------------------
Wraps the trained model + scaler for inference. The underlying ML logic
(feature list, scaling, Random Forest prediction) is IDENTICAL to the
original prototype — this module only adds clean structure around it so
the Flask app stays readable.
"""

import json
import os
import joblib
import pandas as pd

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "models")
DATA_DIR = os.path.join(BASE_DIR, "data")


class Predictor:
    def __init__(self):
        self.model = joblib.load(os.path.join(MODELS_DIR, "best_model.joblib"))
        self.scaler = joblib.load(os.path.join(MODELS_DIR, "scaler.joblib"))

        with open(os.path.join(MODELS_DIR, "feature_list.json")) as f:
            self.features = json.load(f)

        with open(os.path.join(MODELS_DIR, "model_results.json")) as f:
            self.model_info = json.load(f)

        self.best_model_name = self.model_info["best_model"]
        self.metrics = self.model_info["all_results"][self.best_model_name]

        # Feature importance (Random Forest exposes this natively)
        self.feature_importance = {}
        if hasattr(self.model, "feature_importances_"):
            self.feature_importance = dict(
                sorted(
                    zip(self.features, [round(float(v), 4) for v in self.model.feature_importances_]),
                    key=lambda x: x[1],
                    reverse=True,
                )
            )

        # Sample subjects for the "load sample" demo feature
        df = pd.read_csv(os.path.join(DATA_DIR, "parkinsons.csv"))
        self.samples = df.sample(6, random_state=7).to_dict(orient="records")

    def predict(self, feature_values: dict):
        """
        feature_values: dict of {feature_name: value}
        Returns: (prediction:int, probability:float 0-1)
        """
        ordered = [float(feature_values[f]) for f in self.features]
        X = pd.DataFrame([ordered], columns=self.features)
        X_scaled = self.scaler.transform(X)
        probability = float(self.model.predict_proba(X_scaled)[0][1])
        prediction = int(self.model.predict(X_scaled)[0])
        return prediction, probability

    def top_features(self, n=10):
        return dict(list(self.feature_importance.items())[:n])


# Singleton instance used across the app
predictor = Predictor()
