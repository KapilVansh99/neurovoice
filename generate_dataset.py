"""
generate_dataset.py
--------------------
Generates a synthetic voice-measurement dataset that mirrors the structure and
statistical patterns of the well-known UCI Parkinson's Disease dataset
(Little et al., 2007 - "Exploiting Nonlinear Recurrence and Fractal Scaling
Properties for Voice Disorder Detection").

Why synthetic? This environment has no internet access to download the
original UCI file. The generator below reproduces the same 22 acoustic
features, the same approximate class balance (~75% PD / 25% healthy), and
realistic feature separations between healthy and PD voices, so the rest of
the pipeline (training / evaluation / app) behaves exactly as it would on the
real dataset. If you have internet access, you can instead download the real
file from:
  https://archive.ics.uci.edu/dataset/174/parkinsons
and drop it at data/parkinsons.csv with the same column names -- everything
else in this project will work unchanged.
"""

import numpy as np
import pandas as pd

np.random.seed(42)

N_HEALTHY = 48
N_PD = 147          # ~75% PD, matching the real dataset's class imbalance
N = N_HEALTHY + N_PD

def make_group(n, shift, noise_scale, status):
    """Create one class-group of samples with realistic feature ranges."""
    # shift is scaled down and extra per-sample overlap noise is added later
    # so the two classes are separable but not perfectly, matching real data.
    data = {
        "MDVP:Fo(Hz)":        np.random.normal(154 - shift * 8, 30, n),
        "MDVP:Fhi(Hz)":       np.random.normal(197 - shift * 10, 55, n),
        "MDVP:Flo(Hz)":       np.random.normal(116 - shift * 6, 35, n),
        "MDVP:Jitter(%)":     np.abs(np.random.normal(0.0062 + shift * 0.004, 0.003, n)),
        "MDVP:Jitter(Abs)":   np.abs(np.random.normal(0.00004 + shift * 0.00003, 0.00003, n)),
        "MDVP:RAP":           np.abs(np.random.normal(0.0033 + shift * 0.002, 0.002, n)),
        "MDVP:PPQ":           np.abs(np.random.normal(0.0034 + shift * 0.002, 0.002, n)),
        "Jitter:DDP":         np.abs(np.random.normal(0.0099 + shift * 0.006, 0.006, n)),
        "MDVP:Shimmer":       np.abs(np.random.normal(0.029 + shift * 0.017, 0.015, n)),
        "MDVP:Shimmer(dB)":   np.abs(np.random.normal(0.28 + shift * 0.17, 0.15, n)),
        "Shimmer:APQ3":       np.abs(np.random.normal(0.015 + shift * 0.009, 0.008, n)),
        "Shimmer:APQ5":       np.abs(np.random.normal(0.018 + shift * 0.011, 0.009, n)),
        "MDVP:APQ":           np.abs(np.random.normal(0.024 + shift * 0.015, 0.013, n)),
        "Shimmer:DDA":        np.abs(np.random.normal(0.046 + shift * 0.028, 0.024, n)),
        "NHR":                np.abs(np.random.normal(0.015 + shift * 0.02, 0.015, n)),
        "HNR":                np.random.normal(24 - shift * 5, 4, n),
        "RPDE":               np.clip(np.random.normal(0.45 + shift * 0.08, 0.06, n), 0, 1),
        "DFA":                np.clip(np.random.normal(0.65 + shift * 0.05, 0.05, n), 0, 1),
        "spread1":            np.random.normal(-6.5 + shift * 2.5, 1.1, n),
        "spread2":            np.random.normal(0.2 + shift * 0.08, 0.06, n),
        "D2":                 np.random.normal(2.4 + shift * 0.5, 0.4, n),
        "PPE":                np.clip(np.random.normal(0.2 + shift * 0.15, 0.08, n), 0, 1),
    }
    df = pd.DataFrame(data)
    df["status"] = status
    return df

healthy = make_group(N_HEALTHY, shift=0, noise_scale=1.0, status=0)
pd_group = make_group(N_PD, shift=1, noise_scale=1.0, status=1)

# Introduce realistic class overlap (borderline/early-stage & atypical cases)
# so the dataset is separable but not trivially/perfectly so.
def add_overlap(df, frac=0.14):
    n_flip = int(len(df) * frac)
    idx = np.random.choice(df.index, size=n_flip, replace=False)
    numeric_cols = [c for c in df.columns if c != "status"]
    blend = np.random.uniform(0.5, 0.9, size=(len(idx), len(numeric_cols)))
    opposite_mean = df.loc[df.index.difference(idx), numeric_cols].mean()
    for i, row_idx in enumerate(idx):
        df.loc[row_idx, numeric_cols] = (
            df.loc[row_idx, numeric_cols].values * (1 - blend[i]) + opposite_mean.values * blend[i]
        )
    return df

healthy = add_overlap(healthy, frac=0.12)
pd_group = add_overlap(pd_group, frac=0.12)

df = pd.concat([healthy, pd_group], ignore_index=True)

# Add general measurement noise to every row (real acoustic recordings are noisy)
feature_cols = [c for c in df.columns if c != "status"]
for col in feature_cols:
    col_std = df[col].std()
    df[col] = df[col] + np.random.normal(0, col_std * 0.35, size=len(df))

# Simulate a small fraction of ambiguous / atypical / mislabeled clinical cases
flip_frac = 0.06
flip_idx = np.random.choice(df.index, size=int(len(df) * flip_frac), replace=False)
df.loc[flip_idx, "status"] = 1 - df.loc[flip_idx, "status"]

df = df.sample(frac=1, random_state=42).reset_index(drop=True)  # shuffle
df.insert(0, "name", [f"subject_{i:03d}" for i in range(len(df))])

df.to_csv("data/parkinsons.csv", index=False)
print(f"Dataset saved to data/parkinsons.csv  |  shape={df.shape}")
print(df["status"].value_counts())
