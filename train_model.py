"""
train_model.py
---------------
Loads the voice-measurement dataset, trains multiple ML models
(Random Forest, SVM, Logistic Regression), evaluates them, and saves the
best-performing model + scaler to disk for use by the prediction app.
"""

import pandas as pd
import numpy as np
import joblib
import json
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import seaborn as sns

from sklearn.model_selection import train_test_split, cross_val_score
from sklearn.preprocessing import StandardScaler
from sklearn.ensemble import RandomForestClassifier
from sklearn.svm import SVC
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score, precision_score, recall_score, f1_score,
    confusion_matrix, classification_report, roc_auc_score, roc_curve
)

RANDOM_STATE = 42

# ---------------------------------------------------------------
# 1. Load data
# ---------------------------------------------------------------
df = pd.read_csv("data/parkinsons.csv")
FEATURES = [c for c in df.columns if c not in ("name", "status")]
X = df[FEATURES]
y = df["status"]

X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=RANDOM_STATE, stratify=y
)

scaler = StandardScaler()
X_train_s = scaler.fit_transform(X_train)
X_test_s = scaler.transform(X_test)

# ---------------------------------------------------------------
# 2. Train candidate models
# ---------------------------------------------------------------
models = {
    "RandomForest": RandomForestClassifier(n_estimators=300, max_depth=8, random_state=RANDOM_STATE),
    "SVM": SVC(kernel="rbf", C=2.0, probability=True, random_state=RANDOM_STATE),
    "LogisticRegression": LogisticRegression(max_iter=2000, random_state=RANDOM_STATE),
}

results = {}
fitted = {}

for name, model in models.items():
    model.fit(X_train_s, y_train)
    preds = model.predict(X_test_s)
    proba = model.predict_proba(X_test_s)[:, 1]

    acc = accuracy_score(y_test, preds)
    prec = precision_score(y_test, preds)
    rec = recall_score(y_test, preds)
    f1 = f1_score(y_test, preds)
    auc = roc_auc_score(y_test, proba)
    cv_scores = cross_val_score(model, scaler.transform(X), y, cv=5)

    results[name] = {
        "accuracy": round(acc, 4),
        "precision": round(prec, 4),
        "recall": round(rec, 4),
        "f1_score": round(f1, 4),
        "roc_auc": round(auc, 4),
        "cv_mean_accuracy": round(cv_scores.mean(), 4),
        "cv_std": round(cv_scores.std(), 4),
    }
    fitted[name] = model
    print(f"\n{name}")
    print(json.dumps(results[name], indent=2))
    print(classification_report(y_test, preds, target_names=["Healthy", "Parkinson's"]))

# ---------------------------------------------------------------
# 3. Pick best model (by F1 score, good for imbalanced classes)
# ---------------------------------------------------------------
best_name = max(results, key=lambda n: results[n]["f1_score"])
best_model = fitted[best_name]
print(f"\n>>> Best model: {best_name}  (F1={results[best_name]['f1_score']})")

# ---------------------------------------------------------------
# 4. Save artifacts
# ---------------------------------------------------------------
joblib.dump(best_model, "models/best_model.joblib")
joblib.dump(scaler, "models/scaler.joblib")
with open("models/feature_list.json", "w") as f:
    json.dump(FEATURES, f, indent=2)
with open("models/model_results.json", "w") as f:
    json.dump({"best_model": best_name, "all_results": results}, f, indent=2)

# ---------------------------------------------------------------
# 5. Visualizations (saved for report / presentation)
# ---------------------------------------------------------------
# Confusion matrix
preds = best_model.predict(X_test_s)
cm = confusion_matrix(y_test, preds)
plt.figure(figsize=(5, 4))
sns.heatmap(cm, annot=True, fmt="d", cmap="Blues",
            xticklabels=["Healthy", "Parkinson's"], yticklabels=["Healthy", "Parkinson's"])
plt.title(f"Confusion Matrix - {best_name}")
plt.ylabel("Actual")
plt.xlabel("Predicted")
plt.tight_layout()
plt.savefig("outputs/confusion_matrix.png", dpi=150)
plt.close()

# ROC curve
plt.figure(figsize=(5, 4))
for name, model in fitted.items():
    proba = model.predict_proba(X_test_s)[:, 1]
    fpr, tpr, _ = roc_curve(y_test, proba)
    plt.plot(fpr, tpr, label=f"{name} (AUC={results[name]['roc_auc']})")
plt.plot([0, 1], [0, 1], "k--", alpha=0.4)
plt.xlabel("False Positive Rate")
plt.ylabel("True Positive Rate")
plt.title("ROC Curve Comparison")
plt.legend()
plt.tight_layout()
plt.savefig("outputs/roc_curve.png", dpi=150)
plt.close()

# Model comparison bar chart
plt.figure(figsize=(6, 4))
names = list(results.keys())
accs = [results[n]["accuracy"] for n in names]
f1s = [results[n]["f1_score"] for n in names]
x_pos = np.arange(len(names))
plt.bar(x_pos - 0.2, accs, width=0.4, label="Accuracy")
plt.bar(x_pos + 0.2, f1s, width=0.4, label="F1 Score")
plt.xticks(x_pos, names)
plt.ylim(0, 1.05)
plt.title("Model Comparison")
plt.legend()
plt.tight_layout()
plt.savefig("outputs/model_comparison.png", dpi=150)
plt.close()

# Feature importance (if RandomForest is best, or fallback to RF anyway for insight)
rf_for_importance = fitted.get("RandomForest", RandomForestClassifier(n_estimators=300, random_state=RANDOM_STATE).fit(X_train_s, y_train))
importances = pd.Series(rf_for_importance.feature_importances_, index=FEATURES).sort_values(ascending=True)
plt.figure(figsize=(7, 8))
importances.plot(kind="barh", color="teal")
plt.title("Feature Importance (Random Forest)")
plt.tight_layout()
plt.savefig("outputs/feature_importance.png", dpi=150)
plt.close()

print("\nAll artifacts saved to models/ and outputs/")
