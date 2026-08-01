/* ==========================================================================
   NeuroVoice — main.js
   Shared behaviors across all pages: theme toggle, navbar scroll state,
   scroll-to-top button, count-up stat animation, FAQ accordion, toasts.
   ========================================================================== */

// ---------------- Theme (dark/light) ----------------
(function initTheme() {
  const saved = localStorage.getItem("nv-theme");
  const theme = saved || "dark";
  document.documentElement.setAttribute("data-theme", theme);
})();

document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("themeToggle");
  if (toggle) {
    toggle.addEventListener("click", () => {
      const current = document.documentElement.getAttribute("data-theme");
      const next = current === "dark" ? "light" : "dark";
      document.documentElement.setAttribute("data-theme", next);
      localStorage.setItem("nv-theme", next);
    });
  }

  // ---------------- Navbar scroll state ----------------
  const navbar = document.getElementById("mainNavbar");
  const onScroll = () => {
    if (window.scrollY > 20) navbar?.classList.add("scrolled");
    else navbar?.classList.remove("scrolled");

    const scrollBtn = document.getElementById("scrollTopBtn");
    if (scrollBtn) {
      if (window.scrollY > 400) scrollBtn.classList.add("show");
      else scrollBtn.classList.remove("show");
    }
  };
  window.addEventListener("scroll", onScroll);
  onScroll();

  // ---------------- Scroll to top ----------------
  document.getElementById("scrollTopBtn")?.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // ---------------- Count-up stat animation ----------------
  const counters = document.querySelectorAll("[data-countup]");
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCount(entry.target);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.4 });
  counters.forEach((el) => observer.observe(el));

  function animateCount(el) {
    const target = parseFloat(el.dataset.countup);
    const decimals = el.dataset.decimals ? parseInt(el.dataset.decimals) : 0;
    const suffix = el.dataset.suffix || "";
    const duration = 1200;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
      const value = target * eased;
      el.textContent = value.toFixed(decimals) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = target.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(tick);
  }

  // ---------------- FAQ accordion ----------------
  document.querySelectorAll(".faq-question").forEach((q) => {
    q.addEventListener("click", () => {
      q.closest(".faq-item").classList.toggle("open");
    });
  });
});

// ---------------- Toast helper (used by predict.js) ----------------
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const icon = type === "success" ? "bi-check-circle-fill" : type === "error" ? "bi-x-circle-fill" : "bi-info-circle-fill";
  const color = type === "success" ? "#34C38F" : type === "error" ? "#F0654B" : "#2E8B85";

  const toastEl = document.createElement("div");
  toastEl.className = "toast align-items-center border-0 show mb-2";
  toastEl.style.background = "var(--surface-solid)";
  toastEl.style.border = "1px solid var(--surface-border)";
  toastEl.style.borderRadius = "10px";
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body d-flex align-items-center gap-2" style="color: var(--text-primary);">
        <i class="bi ${icon}" style="color:${color}; font-size:1.1rem;"></i>
        <span style="font-size:.88rem;">${message}</span>
      </div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>`;
  container.appendChild(toastEl);

  if (typeof bootstrap !== "undefined" && bootstrap.Toast) {
    const bsToast = new bootstrap.Toast(toastEl, { delay: 4000 });
    bsToast.show();
    toastEl.addEventListener("hidden.bs.toast", () => toastEl.remove());
  } else {
    // Bootstrap JS not available yet — show plainly and self-remove after a delay
    setTimeout(() => toastEl.remove(), 4000);
  }
}
