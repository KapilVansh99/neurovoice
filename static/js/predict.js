/* ==========================================================================
   NeuroVoice — predict.js
   Renders the grouped voice-feature form, handles sample loading, runs
   client-side validation, calls /api/predict, and renders the full result
   panel (risk pill, confidence gauge, recommendation cards, PDF download).
   ========================================================================== */

const FEATURE_META = {
  "MDVP:Fo(Hz)":       { group: "Fundamental Frequency", label: "Fo — Average Pitch",  tip: "Average vocal fundamental frequency across the recording." },
  "MDVP:Fhi(Hz)":      { group: "Fundamental Frequency", label: "Fhi — Max Pitch",      tip: "Maximum vocal fundamental frequency." },
  "MDVP:Flo(Hz)":      { group: "Fundamental Frequency", label: "Flo — Min Pitch",      tip: "Minimum vocal fundamental frequency." },
  "MDVP:Jitter(%)":    { group: "Jitter (Pitch Stability)", label: "Jitter %",          tip: "Percent cycle-to-cycle variation in fundamental frequency." },
  "MDVP:Jitter(Abs)":  { group: "Jitter (Pitch Stability)", label: "Jitter (Abs)",      tip: "Absolute cycle-to-cycle variation in fundamental frequency, in seconds." },
  "MDVP:RAP":          { group: "Jitter (Pitch Stability)", label: "RAP",               tip: "Relative Average Perturbation — short-term pitch variation." },
  "MDVP:PPQ":          { group: "Jitter (Pitch Stability)", label: "PPQ",               tip: "Five-point Period Perturbation Quotient." },
  "Jitter:DDP":        { group: "Jitter (Pitch Stability)", label: "DDP",               tip: "Average absolute difference of differences between consecutive periods." },
  "MDVP:Shimmer":      { group: "Shimmer (Amplitude Stability)", label: "Shimmer",       tip: "Cycle-to-cycle variation in amplitude." },
  "MDVP:Shimmer(dB)":  { group: "Shimmer (Amplitude Stability)", label: "Shimmer (dB)",  tip: "Amplitude variation expressed in decibels." },
  "Shimmer:APQ3":      { group: "Shimmer (Amplitude Stability)", label: "APQ3",          tip: "Three-point Amplitude Perturbation Quotient." },
  "Shimmer:APQ5":      { group: "Shimmer (Amplitude Stability)", label: "APQ5",          tip: "Five-point Amplitude Perturbation Quotient." },
  "MDVP:APQ":          { group: "Shimmer (Amplitude Stability)", label: "APQ",           tip: "11-point Amplitude Perturbation Quotient." },
  "Shimmer:DDA":       { group: "Shimmer (Amplitude Stability)", label: "DDA",           tip: "Average absolute difference between consecutive amplitude differences." },
  "NHR":               { group: "Noise Ratios", label: "NHR",  tip: "Noise-to-Harmonics Ratio — breathiness indicator." },
  "HNR":               { group: "Noise Ratios", label: "HNR",  tip: "Harmonics-to-Noise Ratio — voice clarity indicator." },
  "RPDE":              { group: "Nonlinear Dynamics", label: "RPDE",     tip: "Recurrence Period Density Entropy — measures voice signal complexity." },
  "DFA":                { group: "Nonlinear Dynamics", label: "DFA",     tip: "Detrended Fluctuation Analysis — fractal scaling of the voice signal." },
  "spread1":            { group: "Nonlinear Dynamics", label: "Spread1", tip: "Nonlinear measure of fundamental frequency variation." },
  "spread2":            { group: "Nonlinear Dynamics", label: "Spread2", tip: "Second nonlinear measure of fundamental frequency variation." },
  "D2":                 { group: "Nonlinear Dynamics", label: "D2",      tip: "Correlation dimension — nonlinear dynamical complexity." },
  "PPE":                { group: "Nonlinear Dynamics", label: "PPE",     tip: "Pitch Period Entropy — impaired control of stable pitch." },
};

const GROUP_ORDER = ["Fundamental Frequency", "Jitter (Pitch Stability)", "Shimmer (Amplitude Stability)", "Noise Ratios", "Nonlinear Dynamics"];
const GROUP_ICONS = {
  "Fundamental Frequency": "bi-music-note-beamed",
  "Jitter (Pitch Stability)": "bi-activity",
  "Shimmer (Amplitude Stability)": "bi-soundwave",
  "Noise Ratios": "bi-broadcast",
  "Nonlinear Dynamics": "bi-graph-up",
};

const REC_META = {
  doctor:          { title: "Doctor / Medical Guidance", icon: "bi-hospital", color: "#2E8B85" },
  diet:            { title: "Diet & Nutrition",          icon: "bi-apple",    color: "#E8A33D" },
  exercise:        { title: "Exercise & Physiotherapy",  icon: "bi-heart-pulse", color: "#34C38F" },
  medication:      { title: "Medication Reminders",      icon: "bi-capsule",  color: "#6C7FE8" },
  mental_wellness: { title: "Mental Wellness",            icon: "bi-emoji-smile", color: "#E86C9E" },
  lifestyle:       { title: "General Lifestyle Tips",     icon: "bi-sun",      color: "#6FC2BA" },
};

let importanceChartInstance = null;
let lastResult = null; // stored for PDF download

document.addEventListener("DOMContentLoaded", () => {
  renderFieldGroups();
  renderSampleChips();
  loadFeatureImportance();

  document.getElementById("predictForm").addEventListener("submit", handleSubmit);
  document.getElementById("clearBtn").addEventListener("click", clearForm);

  // Enable Bootstrap tooltips (guarded — see initTooltips())
  initTooltips();
});

function renderFieldGroups() {
  const container = document.getElementById("fieldGroups");
  const byGroup = {};
  window.NV_FEATURES.forEach((f) => {
    const meta = FEATURE_META[f] || { group: "Other Measurements", label: f, tip: f };
    if (!byGroup[meta.group]) byGroup[meta.group] = [];
    byGroup[meta.group].push({ name: f, ...meta });
  });

  const groups = GROUP_ORDER.filter((g) => byGroup[g]).concat(Object.keys(byGroup).filter((g) => !GROUP_ORDER.includes(g)));

  container.innerHTML = groups.map((groupName) => {
    const fields = byGroup[groupName];
    const icon = GROUP_ICONS[groupName] || "bi-sliders";
    return `
      <div class="glass-card field-card">
        <h6><i class="bi ${icon} me-1"></i>${groupName}</h6>
        <div class="row g-3">
          ${fields.map((f) => `
            <div class="col-md-6 col-lg-4">
              <label class="form-label-nv">
                ${f.label}
                <i class="bi bi-info-circle tip-icon" data-bs-toggle="tooltip" data-bs-placement="top" title="${f.tip}"></i>
              </label>
              <input type="number" step="any" class="form-control form-control-nv" name="${f.name}" placeholder="e.g. 0.00" required>
              <div class="invalid-feedback" style="font-size:.72rem;">Required numeric value</div>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");

  // Re-init tooltips after render (guarded: Bootstrap JS may still be loading)
  initTooltips(container);
}

function initTooltips(scope = document) {
  if (typeof bootstrap === "undefined" || !bootstrap.Tooltip) return;
  scope.querySelectorAll('[data-bs-toggle="tooltip"]').forEach((el) => {
    if (!bootstrap.Tooltip.getInstance(el)) new bootstrap.Tooltip(el);
  });
}

function renderSampleChips() {
  const container = document.getElementById("sampleChips");
  container.innerHTML = window.NV_SAMPLES.map((s, i) => `
    <button type="button" class="sample-chip" data-index="${i}">
      <i class="bi bi-play-fill me-1"></i>${s.name} (${s.status === 1 ? "PD-labeled" : "Healthy-labeled"})
    </button>
  `).join("");

  container.querySelectorAll(".sample-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sample = window.NV_SAMPLES[parseInt(btn.dataset.index)];
      window.NV_FEATURES.forEach((f) => {
        const input = document.querySelector(`input[name="${CSS.escape(f)}"]`);
        if (input) input.value = sample[f];
      });
      document.getElementById("patientId").value = sample.name;
      showToast(`Loaded ${sample.name}'s voice measurements`, "info");
    });
  });
}

function clearForm() {
  document.getElementById("predictForm").reset();
  document.getElementById("patientId").value = "";
  document.querySelectorAll(".form-control-nv").forEach((el) => el.classList.remove("is-invalid"));
  showToast("Form cleared", "info");
}

async function handleSubmit(e) {
  e.preventDefault();
  const form = e.target;
  const inputs = form.querySelectorAll("input[name]");
  let valid = true;
  const payload = {};

  inputs.forEach((input) => {
    const val = input.value.trim();
    if (val === "" || isNaN(parseFloat(val))) {
      input.classList.add("is-invalid");
      valid = false;
    } else {
      input.classList.remove("is-invalid");
      payload[input.name] = parseFloat(val);
    }
  });

  if (!valid) {
    showToast("Please fill in all fields with valid numbers.", "error");
    const firstInvalid = form.querySelector(".is-invalid");
    firstInvalid?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const patientId = document.getElementById("patientId").value.trim();
  if (patientId) payload.patient_id = patientId;

  const btn = document.getElementById("submitBtn");
  const originalHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="nv-loader me-2"></span>Analyzing voice pattern…`;

  try {
    const res = await fetch("/api/predict", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();

    if (!res.ok) {
      showToast(data.error || "Prediction failed. Please check your inputs.", "error");
      return;
    }

    lastResult = data;
    renderResult(data);
    showToast("Screening complete!", "success");
  } catch (err) {
    showToast("Network error — could not reach the prediction server.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = originalHtml;
  }
}

function renderResult(data) {
  document.getElementById("resultEmpty").classList.add("d-none");
  const content = document.getElementById("resultContent");
  content.classList.remove("d-none");

  const riskColor = { Low: "#34C38F", Moderate: "#F1A93B", High: "#F0654B" }[data.risk_tier];

  content.innerHTML = `
    <div class="d-flex justify-content-between align-items-start mb-3">
      <div>
        <span class="risk-pill ${data.risk_tier}"><i class="bi bi-shield-fill-exclamation"></i>${data.risk_tier} Risk</span>
        <h5 class="mt-2 mb-0">${data.prediction_label}</h5>
        <small style="color:var(--text-muted); font-size:.78rem;">Subject: ${data.patient_id} · via ${data.model_used}</small>
      </div>
    </div>

    <div class="text-center my-3">
      <canvas id="gaugeChart" width="220" height="140"></canvas>
      <div style="font-family: var(--font-display); font-size: 1.9rem; font-weight:700; margin-top:-2.6rem; color:${riskColor};">
        ${data.probability_percent}%
      </div>
      <small style="color:var(--text-muted);">Probability of Parkinson's-associated pattern</small>
    </div>

    <div class="d-flex gap-2 mb-4">
      <button class="btn nv-btn-primary flex-fill" id="downloadPdfBtn"><i class="bi bi-file-earmark-pdf me-1"></i>Download PDF Report</button>
      <button class="btn nv-btn-outline" id="printBtn" title="Print"><i class="bi bi-printer"></i></button>
    </div>

    <div id="recCards"></div>

    <div class="mt-3 p-3" style="background: rgba(241,169,59,0.08); border: 1px solid rgba(241,169,59,0.25); border-radius: 12px;">
      <small style="color: var(--text-secondary); font-size: .76rem; line-height:1.5;">
        <i class="bi bi-exclamation-triangle me-1" style="color:#E8A33D;"></i>
        ${data.precautions[0]}
      </small>
    </div>
  `;

  // Recommendation cards
  const recContainer = document.getElementById("recCards");
  recContainer.innerHTML = Object.keys(REC_META).map((key) => {
    const meta = REC_META[key];
    const items = data[key] || [];
    return `
      <div class="glass-card rec-card d-flex gap-3">
        <div class="rec-icon" style="background:${meta.color};"><i class="bi ${meta.icon}"></i></div>
        <div class="flex-fill">
          <h6>${meta.title}</h6>
          <ul>${items.map((it) => `<li>${it}</li>`).join("")}</ul>
        </div>
      </div>
    `;
  }).join("");

  drawGauge(data.probability_percent, riskColor);

  document.getElementById("downloadPdfBtn").addEventListener("click", downloadPdf);
  document.getElementById("printBtn").addEventListener("click", () => window.print());

  document.getElementById("resultCard").scrollIntoView({ behavior: "smooth", block: "start" });
}

function drawGauge(percent, color) {
  const ctx = document.getElementById("gaugeChart");
  if (!ctx) return;
  new Chart(ctx, {
    type: "doughnut",
    data: {
      datasets: [{
        data: [percent, 100 - percent],
        backgroundColor: [color, "rgba(127,127,127,0.15)"],
        borderWidth: 0,
        circumference: 180,
        rotation: 270,
        cutout: "75%",
      }],
    },
    options: {
      responsive: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      animation: { animateRotate: true, duration: 900 },
    },
  });
}

async function downloadPdf() {
  if (!lastResult) return;
  const btn = document.getElementById("downloadPdfBtn");
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="nv-loader me-2"></span>Generating…`;

  try {
    const res = await fetch("/api/report", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lastResult),
    });
    if (!res.ok) throw new Error("Report generation failed");

    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `NeuroVoice_Report_${lastResult.patient_id}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
    showToast("Report downloaded", "success");
  } catch (err) {
    showToast("Could not generate the PDF report.", "error");
  } finally {
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

async function loadFeatureImportance() {
  try {
    const res = await fetch("/api/feature-importance");
    const data = await res.json();
    const labels = Object.keys(data);
    const values = Object.values(data);

    const ctx = document.getElementById("importanceChart");
    importanceChartInstance = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: "#2E8B85",
          borderRadius: 4,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: "rgba(127,127,127,0.12)" }, ticks: { color: "#9FC2BD", font: { size: 10 } } },
          y: { grid: { display: false }, ticks: { color: "#9FC2BD", font: { size: 10 } } },
        },
      },
    });
  } catch (err) {
    console.warn("Could not load feature importance", err);
  }
}
