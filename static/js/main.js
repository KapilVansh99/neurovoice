/* ==========================================================================
   NeuroVoice — main.js (neon/Tailwind rebuild)
   Shared behaviors: mobile menu toggle, scroll-to-top, count-up animation,
   FAQ accordion, toast notifications. Zero Bootstrap dependency.
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
  // ---------------- Mobile menu toggle ----------------
  const menuBtn = document.getElementById("mobileMenuBtn");
  const menu = document.getElementById("mobileMenu");
  if (menuBtn && menu) {
    menuBtn.addEventListener("click", () => {
      menu.classList.toggle("hidden");
    });
    menu.querySelectorAll("a").forEach((a) => a.addEventListener("click", () => menu.classList.add("hidden")));
  }

  // ---------------- Scroll to top ----------------
  const scrollBtn = document.getElementById("scrollTopBtn");
  const onScroll = () => {
    if (!scrollBtn) return;
    if (window.scrollY > 400) {
      scrollBtn.classList.remove("hidden");
      scrollBtn.classList.add("flex");
    } else {
      scrollBtn.classList.add("hidden");
      scrollBtn.classList.remove("flex");
    }
  };
  window.addEventListener("scroll", onScroll);
  onScroll();
  scrollBtn?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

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
    const duration = 1100;
    const start = performance.now();

    function tick(now) {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = (target * eased).toFixed(decimals) + suffix;
      if (progress < 1) requestAnimationFrame(tick);
      else el.textContent = target.toFixed(decimals) + suffix;
    }
    requestAnimationFrame(tick);
  }

  // ---------------- FAQ accordion ----------------
  document.querySelectorAll(".faq-question").forEach((q) => {
    q.addEventListener("click", () => {
      const item = q.closest(".faq-item");
      const answer = item.querySelector(".faq-answer");
      const chevron = item.querySelector(".faq-chevron");
      const isOpen = item.dataset.open === "true";
      item.dataset.open = isOpen ? "false" : "true";
      answer.style.maxHeight = isOpen ? "0px" : answer.scrollHeight + "px";
      chevron.style.transform = isOpen ? "rotate(0deg)" : "rotate(180deg)";
    });
  });
});

// ---------------- Toast helper ----------------
function showToast(message, type = "success") {
  const container = document.getElementById("toastContainer");
  if (!container) return;

  const config = {
    success: { icon: "check_circle", color: "#2CFFB0", border: "border-risk-low/30" },
    error: { icon: "error", color: "#FF3B5C", border: "border-risk-high/30" },
    info: { icon: "info", color: "#00F2FF", border: "border-secondary/30" },
  }[type] || { icon: "info", color: "#00F2FF", border: "border-secondary/30" };

  const toast = document.createElement("div");
  toast.className = `glass ${config.border} rounded-lg px-4 py-3 flex items-center gap-3 shadow-lg min-w-[260px] max-w-xs translate-x-[120%] opacity-0 transition-all duration-300`;
  toast.innerHTML = `
    <span class="material-symbols-outlined text-[20px]" style="color:${config.color}">${config.icon}</span>
    <span class="text-sm text-txt flex-1">${message}</span>
  `;
  container.appendChild(toast);

  requestAnimationFrame(() => {
    toast.classList.remove("translate-x-[120%]", "opacity-0");
  });

  setTimeout(() => {
    toast.classList.add("translate-x-[120%]", "opacity-0");
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}
