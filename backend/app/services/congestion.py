def compute_congestion_impact(
    violation_density: float,
    peak_hour_factor: float,
    junction_criticality: float,
    repeat_factor: float,
    validation_confidence: float,
) -> dict:
    weights = {
        "violation_density": 0.35,
        "peak_hour_factor": 0.25,
        "junction_criticality": 0.15,
        "repeat_occurrence": 0.15,
        "validation_confidence": 0.10,
    }

    factors = {
        "violation_density": min(100, max(0, violation_density)),
        "peak_hour_factor": min(100, max(0, peak_hour_factor)),
        "junction_criticality": min(100, max(0, junction_criticality)),
        "repeat_occurrence": min(100, max(0, repeat_factor)),
        "validation_confidence": min(100, max(0, validation_confidence)),
    }

    score = sum(factors[k] * weights[k] for k in weights)
    score = float(round(score, 2))

    if score >= 75:
        category = "Critical"
        explanation = "Extremely high violation density during peak traffic hours at a critical junction. Immediate targeted enforcement is recommended."
    elif score >= 55:
        category = "High"
        explanation = "Significant parking violations concentrated in a high-traffic area. Increased patrol presence would reduce congestion risk."
    elif score >= 35:
        category = "Medium"
        explanation = "Moderate parking violation activity with some peak-hour overlap. Scheduled patrols can prevent escalation."
    else:
        category = "Low"
        explanation = "Lower congestion impact relative to citywide patterns. Continue monitoring for trend changes."

    breakdown = [
        {"factor": "Violation Density", "value": float(round(factors["violation_density"], 1)), "weight": float(weights["violation_density"]), "contribution": float(round(factors["violation_density"] * weights["violation_density"], 2))},
        {"factor": "Peak-Hour Factor", "value": float(round(factors["peak_hour_factor"], 1)), "weight": float(weights["peak_hour_factor"]), "contribution": float(round(factors["peak_hour_factor"] * weights["peak_hour_factor"], 2))},
        {"factor": "Junction Criticality", "value": float(round(factors["junction_criticality"], 1)), "weight": float(weights["junction_criticality"]), "contribution": float(round(factors["junction_criticality"] * weights["junction_criticality"], 2))},
        {"factor": "Repeat Occurrence", "value": float(round(factors["repeat_occurrence"], 1)), "weight": float(weights["repeat_occurrence"]), "contribution": float(round(factors["repeat_occurrence"] * weights["repeat_occurrence"], 2))},
        {"factor": "Validation Confidence", "value": float(round(factors["validation_confidence"], 1)), "weight": float(weights["validation_confidence"]), "contribution": float(round(factors["validation_confidence"] * weights["validation_confidence"], 2))},
    ]

    return {"score": score, "category": category, "explanation": explanation, "breakdown": breakdown}
