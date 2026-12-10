// ==========================================================
// FitTrack - Client JavaScript Interactions
// ==========================================================

document.addEventListener("DOMContentLoaded", function () {
  // Auto-dismiss alert banners after 5 seconds
  const alerts = document.querySelectorAll(".alert");
  alerts.forEach(function (alert) {
    setTimeout(function () {
      alert.style.opacity = "0";
      alert.style.transition = "opacity 0.4s ease";
      setTimeout(function () {
        alert.remove();
      }, 400);
    }, 5000);
  });

  // Scroll chat messages to bottom
  const chatMessages = document.querySelector(".chat-messages");
  if (chatMessages) {
    chatMessages.scrollTop = chatMessages.scrollHeight;
  }
});

// Confirmation helper for destructive actions (e.g. deletion, rejection)
function confirmAction(message) {
  return confirm(message || "Are you sure you want to proceed?");
}

// Quick fill helper for presentation/evaluation demo on login page
function fillCredentials(email, password) {
  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  if (emailInput && passwordInput) {
    emailInput.value = email;
    passwordInput.value = password;
  }
}

// ==========================================================
// Interactive Weight & BMI Progress Chart (Chart.js + SVG Fallback)
// ==========================================================
function initProgressChart(canvasId, containerId, chartData, filterButtonsSelector) {
  const container = document.getElementById(containerId);
  const canvas = document.getElementById(canvasId);
  if (!container || !chartData || !Array.isArray(chartData.labels) || chartData.labels.length === 0) {
    return;
  }

  let activeMode = "both";
  let chartInstance = null;

  function renderWithChartJs(mode) {
    const ctx = canvas.getContext("2d");
    const weightGrad = ctx.createLinearGradient(0, 0, 0, 280);
    weightGrad.addColorStop(0, "rgba(16, 185, 129, 0.35)");
    weightGrad.addColorStop(1, "rgba(16, 185, 129, 0.0)");

    const bmiGrad = ctx.createLinearGradient(0, 0, 0, 280);
    bmiGrad.addColorStop(0, "rgba(59, 130, 246, 0.28)");
    bmiGrad.addColorStop(1, "rgba(59, 130, 246, 0.0)");

    const datasets = [];
    if (mode === "both" || mode === "weight") {
      datasets.push({
        label: "Weight (kg)",
        data: chartData.weights,
        borderColor: "#10b981",
        backgroundColor: weightGrad,
        borderWidth: 2.5,
        pointBackgroundColor: "#34d399",
        pointBorderColor: "#0b1120",
        pointBorderWidth: 2,
        pointRadius: 4.5,
        pointHoverRadius: 6.5,
        tension: 0.32,
        fill: true,
        yAxisID: "yWeight"
      });
    }
    if (mode === "both" || mode === "bmi") {
      datasets.push({
        label: "BMI",
        data: chartData.bmis,
        borderColor: "#3b82f6",
        backgroundColor: bmiGrad,
        borderWidth: 2.5,
        borderDash: mode === "both" ? [5, 4] : [],
        pointBackgroundColor: "#60a5fa",
        pointBorderColor: "#0b1120",
        pointBorderWidth: 2,
        pointRadius: 4.5,
        pointHoverRadius: 6.5,
        tension: 0.32,
        fill: mode === "bmi",
        yAxisID: "yBmi"
      });
    }

    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: "line",
      data: {
        labels: chartData.labels,
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            labels: {
              color: "#cbd5e1",
              usePointStyle: true,
              boxWidth: 8,
              font: { size: 12, weight: "600" }
            }
          },
          tooltip: {
            backgroundColor: "rgba(15, 23, 42, 0.96)",
            titleColor: "#f8fafc",
            bodyColor: "#cbd5e1",
            borderColor: "rgba(255, 255, 255, 0.12)",
            borderWidth: 1,
            padding: 10,
            callbacks: {
              afterBody: function (items) {
                if (!items || !items.length || !chartData.goals) return "";
                const goal = chartData.goals[items[0].dataIndex];
                return goal ? "Goal: " + goal : "";
              }
            }
          }
        },
        scales: {
          x: {
            grid: { color: "rgba(255, 255, 255, 0.05)" },
            ticks: { color: "#94a3b8", font: { size: 11 } }
          },
          yWeight: {
            type: "linear",
            display: mode === "both" || mode === "weight",
            position: "left",
            grid: { color: "rgba(255, 255, 255, 0.06)" },
            ticks: {
              color: "#34d399",
              font: { size: 11 },
              callback: function (v) { return v + " kg"; }
            }
          },
          yBmi: {
            type: "linear",
            display: mode === "both" || mode === "bmi",
            position: mode === "bmi" ? "left" : "right",
            grid: { drawOnChartArea: mode === "bmi", color: "rgba(255, 255, 255, 0.06)" },
            ticks: { color: "#60a5fa", font: { size: 11 } }
          }
        }
      }
    });
  }

  function renderOfflineSvgFallback(mode) {
    const values = mode === "bmi" ? chartData.bmis : chartData.weights;
    const unit = mode === "bmi" ? "BMI" : "kg";
    const stroke = mode === "bmi" ? "#3b82f6" : "#10b981";
    const w = 720;
    const h = 240;
    const padX = 48;
    const padY = 28;
    const minVal = Math.min(...values);
    const maxVal = Math.max(...values);
    const span = maxVal - minVal || 1;

    const points = values.map(function (val, idx) {
      const x = values.length === 1
        ? w / 2
        : padX + (idx * (w - padX * 2)) / (values.length - 1);
      const y = h - padY - ((val - minVal) / span) * (h - padY * 2);
      return { x: x.toFixed(1), y: y.toFixed(1), val: val, label: chartData.labels[idx] };
    });

    const polyline = points.map(function (p) { return p.x + "," + p.y; }).join(" ");
    const circles = points.map(function (p) {
      return '<circle cx="' + p.x + '" cy="' + p.y + '" r="4.5" fill="' + stroke + '" stroke="#0b1120" stroke-width="2">'
        + '<title>' + p.label + ': ' + p.val + ' ' + unit + '</title></circle>';
    }).join("");

    container.innerHTML =
      '<div style="font-size:0.75rem;color:#94a3b8;margin-bottom:0.35rem;">Offline SVG Trend (' + unit + ')</div>' +
      '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:265px;display:block;">' +
      '<polyline fill="none" stroke="' + stroke + '" stroke-width="2.5" points="' + polyline + '"/>' +
      circles +
      '</svg>';
  }

  function render(mode) {
    activeMode = mode;
    if (typeof Chart !== "undefined" && canvas) {
      renderWithChartJs(mode);
    } else {
      renderOfflineSvgFallback(mode);
    }
  }

  if (filterButtonsSelector) {
    const buttons = document.querySelectorAll(filterButtonsSelector);
    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        buttons.forEach(function (b) { b.classList.remove("active"); });
        btn.classList.add("active");
        render(btn.getAttribute("data-metric") || "both");
      });
    });
  }

  render(activeMode);
}

