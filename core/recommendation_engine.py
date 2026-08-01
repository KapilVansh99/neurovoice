"""
core/recommendation_engine.py
------------------------------
Rule-based recommendation module. Given a predicted risk probability for
Parkinson's Disease, this returns a structured set of recommendations
across six categories: Doctor/Medical guidance, Diet, Exercise, Medication
reminders, Mental wellness, and general Lifestyle tips.

This is intentionally rule-based (not a black box) so the logic is fully
explainable in a presentation or viva.
"""


def get_risk_tier(probability: float) -> str:
    if probability < 0.35:
        return "Low"
    elif probability < 0.65:
        return "Moderate"
    else:
        return "High"


DOCTOR_TIPS = {
    "Low": [
        "No immediate specialist referral required based on this screening alone.",
        "Consider an annual general health check-up including neurological screening if risk factors exist (family history, age 60+).",
    ],
    "Moderate": [
        "Consult a general physician for an initial neurological evaluation.",
        "If symptoms like tremor, rigidity, or voice changes appear, request a referral to a neurologist.",
        "Consider a formal UPDRS (Unified Parkinson's Disease Rating Scale) baseline assessment.",
    ],
    "High": [
        "Consult a neurologist — preferably a movement disorder specialist — promptly.",
        "Clinical evaluation may include DaTscan or MRI to support diagnosis.",
        "Early diagnosis enables early management, which significantly improves quality of life.",
    ],
}

DIET_TIPS = {
    "Low": [
        "Follow a balanced Mediterranean-style diet rich in fruits, vegetables, and omega-3 fatty acids.",
        "Ensure adequate hydration and fiber intake.",
        "Include antioxidant-rich foods (berries, leafy greens) to support neuronal health.",
    ],
    "Moderate": [
        "Increase antioxidant intake (berries, walnuts, green tea) which may support neuroprotection.",
        "Ensure adequate Vitamin D and B12 — deficiencies are common and worsen fatigue/mood.",
        "Moderate protein intake and consider timing it away from medication once prescribed.",
    ],
    "High": [
        "Consult a clinical dietitian for a personalized neuro-supportive meal plan.",
        "Focus on high-fiber foods and fluids to manage constipation, a common PD-related symptom.",
        "Monitor swallowing difficulty (dysphagia); softer food textures may be advised in later stages.",
    ],
}

EXERCISE_TIPS = {
    "Low": [
        "Maintain regular physical activity (30 min/day) — walking, swimming, or cycling.",
        "Do periodic balance and coordination exercises (yoga, tai chi) as a preventive habit.",
    ],
    "Moderate": [
        "Structured aerobic exercise (brisk walking, stationary cycling) 4-5 times/week.",
        "Add balance training and stretching (yoga, tai chi) to reduce fall risk.",
        "Track tremor, stiffness, or slowness of movement in a symptom diary.",
    ],
    "High": [
        "Engage in physiotherapist-guided exercise focused on gait, balance, and flexibility.",
        "Consider structured programs like LSVT BIG (movement-focused) under professional supervision.",
        "Schedule a fall-risk home assessment (remove loose rugs, add handrails).",
    ],
}

MEDICATION_TIPS = {
    "Low": [
        "No medication indicated at this stage — this is a screening tool, not a prescription source.",
        "If any medication is already prescribed for another condition, keep taking it as directed.",
    ],
    "Moderate": [
        "If a physician prescribes medication, maintain a consistent daily schedule and use reminders.",
        "Discuss any new tremor or stiffness with your doctor before starting or changing medication.",
    ],
    "High": [
        "If Levodopa or similar medication is prescribed, take it at consistent times relative to meals as advised.",
        "Set up a daily medication reminder system (app, alarm, or pillbox) — timing consistency matters for PD medication.",
        "Never adjust dosage without consulting your neurologist.",
    ],
}

MENTAL_WELLNESS_TIPS = {
    "Low": [
        "Practice regular stress-management habits (meditation, journaling, hobbies).",
        "Stay socially engaged — social connection is protective for long-term brain health.",
    ],
    "Moderate": [
        "Mood changes (anxiety, mild depression) can accompany early PD — don't hesitate to talk to someone.",
        "Mindfulness or breathing exercises can help manage stress-related tremor triggers.",
    ],
    "High": [
        "Depression and anxiety are common and treatable in PD — consider a mental health professional as part of the care team.",
        "Join a PD support group; peer connection meaningfully improves coping and quality of life.",
        "Caregiver support matters too — encourage family involvement in emotional care.",
    ],
}

LIFESTYLE_TIPS = {
    "Low": [
        "Keep a consistent sleep schedule (7-8 hours) to support neurological health.",
        "Avoid smoking and limit alcohol intake.",
    ],
    "Moderate": [
        "Practice voice and speech exercises (loud reading) to track vocal changes over time.",
        "Prioritize consistent sleep — poor sleep can worsen tremor and fatigue.",
    ],
    "High": [
        "Use adaptive strategies for daily tasks if fine motor tremor interferes (larger grips, adaptive utensils).",
        "Involve family or caregivers in monitoring symptom progression.",
        "Consider LSVT LOUD-style voice therapy under professional supervision.",
    ],
}

PRECAUTIONS = [
    "This system is an AI-based screening & awareness tool built on acoustic voice features. It does NOT provide a medical diagnosis.",
    "Parkinson's Disease diagnosis requires clinical examination by a qualified neurologist, often combined with imaging and history.",
    "False positives/negatives are possible; use this output as a prompt for professional consultation, not as a final verdict.",
]


def generate_recommendation(probability: float) -> dict:
    """
    probability: model's predicted probability (0-1) of Parkinson's Disease.
    Returns a dictionary with risk tier and categorized recommendations.
    """
    tier = get_risk_tier(probability)
    return {
        "probability_percent": round(probability * 100, 2),
        "risk_tier": tier,
        "doctor": DOCTOR_TIPS[tier],
        "diet": DIET_TIPS[tier],
        "exercise": EXERCISE_TIPS[tier],
        "medication": MEDICATION_TIPS[tier],
        "mental_wellness": MENTAL_WELLNESS_TIPS[tier],
        "lifestyle": LIFESTYLE_TIPS[tier],
        "precautions": PRECAUTIONS,
    }
