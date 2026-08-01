/* ==========================================================================
   NeuroVoice — predict.js (neon/Tailwind rebuild)
   Same functional pipeline as before: render grouped 22-field form, load
   sample subjects, validate, POST /api/predict, render results + charts,
   POST /api/report for PDF download. All backend endpoints unchanged.
   ========================================================================== */

const FEATURE_META = {
  "MDVP:Fo(Hz)":       { group: "Fundamental Frequency", label: "Fo — Avg Pitch",  tip: "Average vocal fundamental frequency across the recording." },
  "MDVP:Fhi(Hz)":      { group: "Fundamental Frequency", label: "Fhi — Max Pitch", tip: "Maximum vocal fundamental frequency." },
  "MDVP:Flo(Hz)":      { group: "Fundamental Frequency", label: "Flo — Min Pitch", tip: "Minimum vocal fundamental frequency." },
  "MDVP:Jitter(%)":    { group: "Jitter (Pitch Stability)", label: "Jitter %",     tip: "Percent cycle-to-cycle variation in fundamental frequency." },
  "MDVP:Jitter(Abs)":  { group: "Jitter (Pitch Stability)", label: "Jitter (Abs)", tip: "Absolute cycle-to-cycle variation in fundamental frequency, seconds." },
  "MDVP:RAP":          { group: "Jitter (Pitch Stability)", label: "RAP",          tip: "Relative Average Perturbation — short-term pitch variation." },
  "MDVP:PPQ":          { group: "Jitter (Pitch Stability)", label: "PPQ",          tip: "Five-point Period Perturbation Quotient." },
  "Jitter:DDP":        { group: "Jitter (Pitch Stability)", label: "DDP",          tip: "Average absolute difference of differences between consecutive periods." },
  "MDVP:Shimmer":      { group: "Shimmer (Amplitude Stability)", label: "Shimmer",      tip: "Cycle-to-cycle variation in amplitude." },
  "MDVP:Shimmer(dB)":  { group: "Shimmer (Amplitude Stability)", label: "Shimmer (dB)", tip: "Amplitude variation expressed in decibels." },
  "Shimmer:APQ3":      { group: "Shimmer (Amplitude Stability)", label: "APQ3",         tip: "Three-point Amplitude Perturbation Quotient." },
  "Shimmer:APQ5":      { group: "Shimmer (Amplitude Stability)", label: "APQ5",         tip: "Five-point Amplitude Perturbation Quotient." },
  "MDVP:APQ":          { group: "Shimmer (Amplitude Stability)", label: "APQ",          tip: "11-point Amplitude Perturbation Quotient." },
  "Shimmer:DDA":       { group: "Shimmer (Amplitude Stability)", label: "DDA",          tip: "Average absolute difference between consecutive amplitude differences." },
  "NHR":               { group: "Noise Ratios", label: "NHR", tip: "Noise-to-Harmonics Ratio — breathiness indicator." },
  "HNR":               { group: "Noise Ratios", label: "HNR", tip: "Harmonics-to-Noise Ratio — voice clarity indicator." },
  "RPDE":              { group: "Nonlinear Dynamics", label: "RPDE",     tip: "Recurrence Period Density Entropy — voice signal complexity." },
  "DFA":                { group: "Nonlinear Dynamics", label: "DFA",     tip: "Detrended Fluctuation Analysis — fractal scaling of the signal." },
  "spread1":            { group: "Nonlinear Dynamics", label: "Spread1", tip: "Nonlinear measure of fundamental frequency variation." },
  "spread2":            { group: "Nonlinear Dynamics", label: "Spread2", tip: "Second nonlinear measure of fundamental frequency variation." },
  "D2":                 { group: "Nonlinear Dynamics", label: "D2",      tip: "Correlation dimension — nonlinear dynamical complexity." },
  "PPE":                { group: "Nonlinear Dynamics", label: "PPE",     tip: "Pitch Period Entropy — impaired control of stable pitch." },
};

const GROUP_ORDER = ["Fundamental Frequency", "Jitter (Pitch Stability)", "Shimmer (Amplitude Stability)", "Noise Ratios", "Nonlinear Dynamics"];
const GROUP_ICONS = {
  "Fundamental Frequency": "music_note",
  "Jitter (Pitch Stability)": "monitoring",
  "Shimmer (Amplitude Stability)": "graphic_eq",
  "Noise Ratios": "sensors",
  "Nonlinear Dynamics": "scatter_plot",
};

const REC_META = {
  doctor:          { title: "Doctor / Medical Guidance", icon: "stethoscope", color: "#00F2FF" },
  diet:            { title: "Diet & Nutrition",          icon: "nutrition",   color: "#FFC93C" },
  exercise:        { title: "Exercise & Physiotherapy",  icon: "fitness_center", color: "#2CFFB0" },
  medication:      { title: "Medication Reminders",      icon: "medication",  color: "#B18CFF" },
  mental_wellness: { title: "Mental Wellness",            icon: "self_improvement", color: "#FF80C8" },
  lifestyle:       { title: "General Lifestyle Tips",     icon: "wb_sunny",    color: "#00F2FF" },
};

const RISK_COLOR = { Low: "#2CFFB0", Moderate: "#FFC93C", High: "#FF3B5C" };

let lastResult = null;

document.addEventListener("DOMContentLoaded", () => {
  renderFieldGroups();
  renderSampleChips();
  loadFeatureImportance();

  document.getElementById("predictForm").addEventListener("submit", handleSubmit);
  document.getElementById("clearBtn").addEventListener("click", clearForm);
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
    const icon = GROUP_ICONS[groupName] || "tune";
    return `
      <div class="glass rounded-xl p-5">
        <h3 class="font-mono text-[11px] uppercase tracking-widest text-secondary mb-4 flex items-center gap-2">
          <span class="material-symbols-outlined text-[16px]">${icon}</span>${groupName}
        </h3>
        <div class="grid grid-cols-2 md:grid-cols-3 gap-3">
          ${fields.map((f) => `
            <div>
              <label class="font-mono text-[10px] uppercase tracking-wide text-txt-muted mb-1.5 flex items-center gap-1" title="${f.tip}">
                ${f.label}<span class="material-symbols-outlined text-[13px] text-txt-faint cursor-help">info</span>
              </label>
              <input type="number" step="any" name="${f.name}" placeholder="0.00"
                     class="feature-input w-full bg-surface-2 border border-border-soft focus:border-primary rounded-lg px-3 py-2 text-sm font-mono text-txt outline-none transition">
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }).join("");
}

function renderSampleChips() {
  const container = document.getElementById("sampleChips");
  container.innerHTML = window.NV_SAMPLES.map((s, i) => `
    <button type="button" data-index="${i}"
      class="sample-chip px-3.5 py-1.5 rounded-full glass-soft text-txt-muted font-mono text-[11px] uppercase tracking-wide hover:text-primary hover:border-primary/40 transition flex items-center gap-1">
      <span class="material-symbols-outlined text-[13px]">play_arrow</span>${s.name} (${s.status === 1 ? "PD" : "Healthy"})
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
  document.querySelectorAll(".feature-input").forEach((el) => el.classList.remove("border-risk-high"));
  showToast("Form cleared", "info");
}

async function handleSubmit(e) {
  e.preventDefault();
  const inputs = document.querySelectorAll(".feature-input");
  let valid = true;
  const payload = {};

  inputs.forEach((input) => {
    const val = input.value.trim();
    if (val === "" || isNaN(parseFloat(val))) {
      input.classList.add("border-risk-high");
      valid = false;
    } else {
      input.classList.remove("border-risk-high");
      payload[input.name] = parseFloat(val);
    }
  });

  if (!valid) {
    showToast("Please fill in all fields with valid numbers.", "error");
    document.querySelector(".border-risk-high")?.scrollIntoView({ behavior: "smooth", block: "center" });
    return;
  }

  const patientId = document.getElementById("patientId").value.trim();
  if (patientId) payload.patient_id = patientId;

  const btn = document.getElementById("submitBtn");
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = `<span class="material-symbols-outlined text-[18px] animate-spin">progress_activity</span>Analyzing…`;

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
    btn.innerHTML = original;
  }
}

function renderResult(data) {
  document.getElementById("resultEmpty").classList.add("hidden");
  const content = document.getElementById("resultContent");
  content.classList.remove("hidden");
  const riskColor = RISK_COLOR[data.risk_tier];

  content.innerHTML = `
    <div class="flex items-center gap-2 mb-1">
      <span class="w-2 h-2 rounded-full" style="background:${riskColor}; box-shadow:0 0 8px ${riskColor}"></span>
      <span class="font-mono text-[11px] uppercase tracking-widest" style="color:${riskColor}">${data.risk_tier} Risk</span>
    </div>
    <h4 class="font-display font-semibold text-white text-lg mb-1">${data.prediction_label}</h4>
    <p class="text-txt-faint text-[11px] font-mono mb-4">SUBJECT: ${data.patient_id} · MODEL: ${data.model_used}</p>

    <div class="flex flex-col items-center py-2">
      <canvas id="gaugeChart" width="220" height="130"></canvas>
      <div class="font-display font-bold text-3xl -mt-8" style="color:${riskColor}">${data.probability_percent}%</div>
      <p class="text-txt-faint text-[10px] font-mono uppercase mt-1">Probability of PD-Associated Pattern</p>
    </div>

    <div class="flex gap-2 my-5">
      <button id="downloadPdfBtn" class="flex-1 px-4 py-3 bg-primary text-white font-mono text-xs uppercase tracking-widest rounded-lg shadow-neon-primary hover:brightness-110 active:scale-95 transition flex items-center justify-center gap-2">
        <span class="material-symbols-outlined text-[17px]">description</span>Download PDF
      </button>
      <button id="printBtn" class="px-4 py-3 glass-soft rounded-lg text-txt-muted hover:text-txt transition">
        <span class="material-symbols-outlined text-[17px]">print</span>
      </button>
    </div>

    <div id="recCards" class="space-y-3"></div>

    <div class="mt-4 p-4 rounded-lg bg-risk-mod/10 border border-risk-mod/25">
      <p class="text-[11px] text-txt-muted leading-relaxed flex gap-2">
        <span class="material-symbols-outlined text-[16px] text-risk-mod shrink-0">warning</span>${data.precautions[0]}
      </p>
    </div>
  `;

  document.getElementById("recCards").innerHTML = Object.keys(REC_META).map((key) => {
    const meta = REC_META[key];
    const items = data[key] || [];
    return `
      <div class="glass-soft rounded-lg p-4 flex gap-3">
        <div class="w-9 h-9 rounded-lg flex items-center justify-center shrink-0" style="background:${meta.color}22; color:${meta.color};">
          <span class="material-symbols-outlined text-[18px]">${meta.icon}</span>
        </div>
        <div class="flex-1 min-w-0">
          <h5 class="font-display text-sm font-semibold text-white mb-1.5">${meta.title}</h5>
          <ul class="space-y-1">${items.map((it) => `<li class="text-xs text-txt-muted leading-relaxed">• ${it}</li>`).join("")}</ul>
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
        backgroundColor: [color, "rgba(255,255,255,0.06)"],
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
  btn.innerHTML = `<span class="material-symbols-outlined text-[17px] animate-spin">progress_activity</span>Generating…`;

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

    new Chart(document.getElementById("importanceChart"), {
      type: "bar",
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: "#00F2FF",
          borderRadius: 3,
        }],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        plugins: { legend: { display: false } },
        scales: {
          x: { grid: { color: "rgba(255,255,255,0.06)" }, ticks: { color: "#635F73", font: { size: 10 } } },
          y: { grid: { display: false }, ticks: { color: "#9C99AE", font: { size: 10, family: "JetBrains Mono" } } },
        },
      },
    });
  } catch (err) {
    console.warn("Could not load feature importance", err);
  }
}
