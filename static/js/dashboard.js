/* =========================
   PDF.js Worker Setup
========================= */
if (window.pdfjsLib) {
  pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.222/pdf.worker.min.js";
}

/* =========================
   GLOBAL STATE
========================= */
let allDocuments = [];
let selectedDocuments = []; // extract + query
let selectedFiles = []; // preprocess multi-select
let selectedFile = null; // preprocess single preview

/* =========================
   DASHBOARD STATS
========================= */
async function loadDashboard() {
  try {
    const token = localStorage.getItem("token");

    const statsRes = await fetch(
      "http://localhost:8000/api/v1/documents/activity-summary", // fine
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    const statsData = await statsRes.json();

    document.getElementById("stat-documents").innerText = statsData.upload || 0;
    document.getElementById("stat-processed").innerText =
      statsData.preprocessed || 0;
    document.getElementById("stat-records").innerText =
      statsData.extracted || 0;
    document.getElementById("stat-queries").innerText =
      statsData.queryExecuted || 0;

    const activityRes = await fetch(
      "http://localhost:8000/api/v1/documents/recent-activities", // fine
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    const activities = await activityRes.json();
    const container = document.getElementById("recentActivity");
    container.innerHTML = "";

    if (!activities.length) {
      container.innerHTML = `<p style="padding:15px;color:#888">No recent activity</p>`;
      return;
    }

    activities.forEach((a) => {
      container.innerHTML += `
        <div style="padding:15px;border-bottom:1px solid #eee">
          <strong>${a.activityType}</strong>
          <div style="font-size:12px;color:#666">
            ${new Date(a.createdAt).toLocaleString()}
          </div>
        </div>
      `;
    });
  } catch (err) {
    console.error("Dashboard load failed", err);
  }
}

/* =========================
   LOAD ALL DOCUMENTS
========================= */
async function loadFiles() {
  const res = await fetch("http://localhost:8000/api/v1/documents"); // fine
  const files = await res.json();

  allDocuments = files;

  /* ---------- PREPROCESS FILE LIST ---------- */
  const list = document.getElementById("fileList");
  if (list) {
    list.innerHTML = "";

    files.forEach((file) => {
      const div = document.createElement("div");
      div.style.cssText = "border:1px solid #ddd;padding:5px;cursor:pointer";

      const encodedUrl = encodeURI(`http://localhost:8000${file.filePath}`);

      if (file.fileType === "application/pdf") {
        const canvas = document.createElement("canvas");
        div.appendChild(canvas);
        renderPdfThumb(file.filePath, canvas);
      } else {
        div.innerHTML = `<img src="${encodedUrl}" width="120">`;
      }

      div.onclick = () => selectFile(file);
      list.appendChild(div);
    });
  }

  /* ---------- DOCUMENT CHIPS ---------- */
  renderDocumentChips("extractDocumentChips");
  renderDocumentChips("queryDocumentChips");
  renderDocumentChips("documentChips");
}

/* =========================
   DOCUMENT CHIPS (MULTI)
========================= */
function renderDocumentChips(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;

  container.innerHTML = "";

  allDocuments.forEach((doc) => {
    const chip = document.createElement("span");
    const selected = selectedDocuments.some((d) => d._id === doc._id);

    chip.innerText = doc.originalName;
    chip.style.cssText = `
      display:inline-block;
      padding:6px 12px;
      margin:5px;
      border-radius:20px;
      cursor:pointer;
      font-size:13px;
      border:1px solid ${selected ? "#2563eb" : "#ccc"};
      background:${selected ? "#2563eb" : "transparent"};
      color:${selected ? "white" : "black"};
    `;

    chip.onclick = () => toggleDocument(doc, containerId);
    container.appendChild(chip);
  });
}

function toggleDocument(doc, containerId) {
  const exists = selectedDocuments.find((d) => d._id === doc._id);

  if (exists) {
    selectedDocuments = selectedDocuments.filter((d) => d._id !== doc._id);
  } else {
    selectedDocuments.push(doc);
  }

  renderDocumentChips(containerId);
}

/* =========================
   PREPROCESS FILE SELECT
========================= */
function selectFile(file) {
  selectedFile = file;

  const exists = selectedFiles.find((f) => f._id === file._id);
  selectedFiles = exists
    ? selectedFiles.filter((f) => f._id !== file._id)
    : [...selectedFiles, file];

  const original = document.getElementById("originalPreview");
  if (!original) return;

  original.innerHTML = "";
  const encodedUrl = encodeURI(`http://localhost:8000${file.filePath}`);

  if (file.fileType === "application/pdf") {
    const canvas = document.createElement("canvas");
    original.appendChild(canvas);
    renderPdfPreview(file.filePath, canvas);
  } else {
    original.innerHTML = `<img src="${encodedUrl}" style="max-width:100%">`;
  }
}

/* =========================
   PDF HELPERS
========================= */
async function renderPdfThumb(path, canvas) {
  const pdf = await pdfjsLib.getDocument(
    encodeURI(`http://localhost:8000${path}`)
  ).promise;

  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 0.4 });

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: canvas.getContext("2d"),
    viewport,
  }).promise;
}

async function renderPdfPreview(path, canvas) {
  const pdf = await pdfjsLib.getDocument(
    encodeURI(`http://localhost:8000${path}`)
  ).promise;

  const page = await pdf.getPage(1);
  const viewport = page.getViewport({ scale: 1.2 });

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: canvas.getContext("2d"),
    viewport,
  }).promise;
}

/* =========================
   ENHANCEMENT (UNCHANGED)
========================= */
async function runEnhancement() {
  if (!selectedFile) {
    alert("Select a file first");
    return;
  }

  const res = await fetch("http://localhost:8000/api/v1/documents/enhance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ documentId: selectedFile._id }),
  });

  const data = await res.json();

  document.getElementById("enhancedPreview").innerHTML = `
    <img src="http://localhost:8000${data.enhancedPath}" style="max-width:100%">
  `;
}

/* =========================
   EXTRACTION (MULTI)
========================= */
async function runExtract() {
  const prompt = document.getElementById("extractPrompt").value.trim();

  if (!prompt) {
    alert("Enter extraction prompt");
    return;
  }

  if (!selectedDocuments.length) {
    alert("Select at least one document");
    return;
  }

  const token = localStorage.getItem("token");

  const res = await fetch("http://localhost:8000/api/v1/documents/extract", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      documentIds: selectedDocuments.map((d) => d._id),
      prompt,
    }),
  });

  const data = await res.json();
  document.getElementById("extractResult").innerText =
    data.extractedText || "No data extracted";

  nav("screen-extract-viewer");
}

/* =========================
   QUERY (MULTI)
========================= */
async function runQuery() {
  const query = document.getElementById("qIn").value.trim();

  if (!query) {
    alert("Enter a query");
    return;
  }

  if (!selectedDocuments.length) {
    alert("Select documents first");
    return;
  }

  const token = localStorage.getItem("token");

  const res = await fetch("http://localhost:8000/api/v1/documents/query", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      documentIds: selectedDocuments.map((d) => d._id),
      query,
    }),
  });

  const data = await res.json();

  document.getElementById("ans-txt").innerText = data.answer || "No answer";
  document.getElementById("ans-reason").innerText =
    data.reason || "No reasoning";

  document.getElementById("ans-trace").innerHTML = data.trace
    ? data.trace
        .map(
          (t) =>
            `• ${t.fileName} – ${t.section || "N/A"}, Page ${t.page || "N/A"}`
        )
        .join("<br>")
    : "No references";

  nav("screen-answer");
}

async function loadAuditLogs() {
  try {
    const response = await fetch(
      "http://localhost:8000/api/v1/documents/recent-activities"
    );
    const logs = await response.json();

    const table = document.getElementById("auditTable");
    table.innerHTML = ""; // clear static content

    if (!logs.length) {
      table.innerHTML = "<p>No audit logs available.</p>";
      return;
    }

    logs.forEach((log) => {
      const time = new Date(log.createdAt).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });

      const row = document.createElement("div");
      row.className = "audit-row";
      row.innerHTML = `
        <span class="audit-time">${time}</span>
        <span class="audit-text">${log.activityType}</span>
      `;

      table.appendChild(row);
    });
  } catch (error) {
    console.error("Error loading audit logs:", error);
    document.getElementById("auditTable").innerHTML =
      "<p>Failed to load audit logs.</p>";
  }
}
/* =========================
   INIT
========================= */
document.addEventListener("DOMContentLoaded", () => {
  loadDashboard();
  loadFiles();
  loadAuditLogs();
  setInterval(loadDashboard, 5000);
});
