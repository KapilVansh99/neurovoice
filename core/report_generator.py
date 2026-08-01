"""
core/report_generator.py
--------------------------
Generates a downloadable/printable PDF report for a prediction result,
using reportlab (pure-Python, no system dependencies — installs cleanly
on Render).
"""

import io
from datetime import datetime
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_CENTER

TEAL_DEEP = colors.HexColor("#0F3B39")
TEAL = colors.HexColor("#1B5E5B")
GREY = colors.HexColor("#5B6F6B")
GOOD = colors.HexColor("#2E7D5B")
WARN = colors.HexColor("#C97A2B")
BAD = colors.HexColor("#B4482F")
LIGHT_BG = colors.HexColor("#F1F5F3")

RISK_COLORS = {"Low": GOOD, "Moderate": WARN, "High": BAD}


def build_report_pdf(patient_id: str, result: dict) -> bytes:
    """
    result: dict as returned by recommendation_engine.generate_recommendation(),
            plus 'prediction_label' and 'model_used' keys.
    Returns raw PDF bytes.
    """
    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        topMargin=18 * mm, bottomMargin=18 * mm, leftMargin=18 * mm, rightMargin=18 * mm,
        title=f"NeuroVoice Report - {patient_id}",
    )

    styles = getSampleStyleSheet()
    styles.add(ParagraphStyle(name="H1Teal", fontSize=22, textColor=TEAL_DEEP, fontName="Helvetica-Bold", spaceAfter=4))
    styles.add(ParagraphStyle(name="SubTeal", fontSize=11, textColor=TEAL, fontName="Helvetica", spaceAfter=14))
    styles.add(ParagraphStyle(name="SectionHead", fontSize=13, textColor=TEAL_DEEP, fontName="Helvetica-Bold", spaceBefore=14, spaceAfter=6))
    styles.add(ParagraphStyle(name="Body", fontSize=10, textColor=colors.HexColor("#12262A"), fontName="Helvetica", leading=14))
    styles.add(ParagraphStyle(name="Small", fontSize=8.5, textColor=GREY, fontName="Helvetica", leading=12))
    styles.add(ParagraphStyle(name="Disclaimer", fontSize=8.5, textColor=colors.HexColor("#7A5A20"), fontName="Helvetica-Oblique", leading=12))

    story = []

    story.append(Paragraph("NeuroVoice", styles["H1Teal"]))
    story.append(Paragraph("AI-Based Parkinson's Disease Prediction &amp; Recommendation System — Screening Report", styles["SubTeal"]))
    story.append(HRFlowable(width="100%", thickness=1, color=colors.HexColor("#DCE5E2")))
    story.append(Spacer(1, 10))

    meta_table = Table(
        [
            ["Patient / Subject ID", patient_id],
            ["Report Generated", datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC")],
            ["Model Used", result.get("model_used", "Random Forest")],
        ],
        colWidths=[55 * mm, 110 * mm],
    )
    meta_table.setStyle(TableStyle([
        ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (-1, -1), 9.5),
        ("TEXTCOLOR", (0, 0), (0, -1), TEAL_DEEP),
        ("TEXTCOLOR", (1, 0), (1, -1), colors.HexColor("#12262A")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(meta_table)
    story.append(Spacer(1, 12))

    # Result banner
    risk_tier = result["risk_tier"]
    risk_color = RISK_COLORS.get(risk_tier, GREY)
    banner = Table(
        [[f"{risk_tier.upper()} RISK", result.get("prediction_label", ""), f"{result['probability_percent']}%"]],
        colWidths=[45 * mm, 90 * mm, 30 * mm],
    )
    banner.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), LIGHT_BG),
        ("FONTNAME", (0, 0), (0, 0), "Helvetica-Bold"),
        ("FONTNAME", (2, 0), (2, 0), "Helvetica-Bold"),
        ("FONTSIZE", (0, 0), (0, 0), 11),
        ("FONTSIZE", (1, 0), (1, 0), 10),
        ("FONTSIZE", (2, 0), (2, 0), 14),
        ("TEXTCOLOR", (0, 0), (0, 0), risk_color),
        ("TEXTCOLOR", (1, 0), (1, 0), colors.HexColor("#12262A")),
        ("TEXTCOLOR", (2, 0), (2, 0), TEAL_DEEP),
        ("ALIGN", (2, 0), (2, 0), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#DCE5E2")),
        ("TOPPADDING", (0, 0), (-1, -1), 10),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 10),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ]))
    story.append(banner)

    def add_section(title_text, items):
        story.append(Paragraph(title_text, styles["SectionHead"]))
        for it in items:
            story.append(Paragraph(f"&bull;&nbsp;&nbsp;{it}", styles["Body"]))

    add_section("Doctor / Medical Guidance", result["doctor"])
    add_section("Diet &amp; Nutrition", result["diet"])
    add_section("Exercise &amp; Physiotherapy", result["exercise"])
    add_section("Medication Reminders", result["medication"])
    add_section("Mental Wellness", result["mental_wellness"])
    add_section("General Lifestyle Tips", result["lifestyle"])

    story.append(Spacer(1, 10))
    story.append(HRFlowable(width="100%", thickness=0.75, color=colors.HexColor("#DCE5E2")))
    story.append(Spacer(1, 6))
    story.append(Paragraph("Disclaimer", styles["SectionHead"]))
    for p in result["precautions"]:
        story.append(Paragraph(p, styles["Disclaimer"]))

    story.append(Spacer(1, 14))
    story.append(Paragraph(
        "Generated by NeuroVoice — an academic prototype. Not a certified medical device.",
        styles["Small"],
    ))

    doc.build(story)
    return buf.getvalue()
