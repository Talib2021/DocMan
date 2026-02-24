// navigation and app init
function nav(id, el) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  const target = document.getElementById(id);
  if (!target) return;
  target.classList.add("active");

  if (el) {
    document
      .querySelectorAll(".nav-item")
      .forEach((i) => i.classList.remove("active"));
    el.classList.add("active");
  }

  // lazy-load screen-specific content
  if (id === "screen-dashboard") loadDashboard();
  if (id === "screen-upload") renderDocuments();
  if (id === "screen-audit") loadAuditLogs();
}

function nav(screenId, el) {
  document
    .querySelectorAll(".screen")
    .forEach((s) => s.classList.remove("active"));
  document.getElementById(screenId).classList.add("active");

  // Highlight active nav item
  document
    .querySelectorAll(".nav-item")
    .forEach((i) => i.classList.remove("active"));
  if (el) el.classList.add("active");

  // Refresh uploaded files when going to Preprocess screen
  if (screenId === "screen-preprocess") {
    initPreprocessScreen();
  }
}

function initApp() {
  // ensure user (mock)
  ensureLogin();
  showCurrentUser();

  // hook upload zone click
  const zone = document.getElementById("uploadZone");
  zone.addEventListener("click", () => {
    // simple file picker
    const input = document.createElement("input");
    input.type = "file";
    input.onchange = () => {
      if (input.files.length) {
        const f = input.files[0];
        // for mock, use file name only
        API.addDocument(f.name, f.type || "PDF");
        renderDocuments();
        loadDashboard();
        alert("File added (mock): " + f.name);
      }
    };
    input.click();
  });

  // initial load
  loadDashboard();
  renderDocuments();
}
