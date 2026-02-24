const fileInput = document.getElementById("fileInput");

// const API_BASE_URL = "https://ai.samodrei.com/docman";

const API_BASE_URL = "http://127.0.0.1:8000";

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
let selectedExtractDocuments = [];



// global async function to load all the files 

async function refreshAll() {
  console.log("🔄 Refreshing entire UI state");

  await loadDashboardStats();
  await loadFiles();
  await renderExtractDocumentChips();
  await renderQueryDocumentChips();
}


// toast is starts from here

function showToast(message, type = "info", duration = 5000) {
  const container = document.getElementById("toast-container");

  const toast = document.createElement("div");
  toast.classList.add("toast", type);
  toast.innerText = message;

  container.appendChild(toast);

  // Auto remove
  setTimeout(() => {
    toast.style.animation = "fadeOut 0.4s ease forwards";
    setTimeout(() => toast.remove(), 400);
  }, duration);
}

// delete fucntion starts from here

function deleteFile(fileId, fileName) {
  pendingDelete = { fileId, fileName };

  document.getElementById(
    "confirmMessage"
  ).textContent = `Are you sure you want to delete "${fileName}"?`;

  document.getElementById("confirmOverlay").classList.remove("hidden");
}

document.getElementById("confirmCancel").onclick = () => {
  pendingDelete = null;
  document.getElementById("confirmOverlay").classList.add("hidden");
};

document.getElementById("confirmOk").onclick = async () => {
  if (!pendingDelete) return;

  const { fileId, fileName } = pendingDelete;

  try {
    const res = await fetch(`${API_BASE_URL}/delete/${fileId}`, {
      method: "DELETE",
    });

    const response = await res.json();

    if (response.success) {
      showToast(`"${fileName}" deleted successfully`, "success", 2500);

      // ⏳ wait before refreshing UI
     setTimeout(async () => {
  await refreshAll();
}, 500);
    } else {
      showToast(`Failed to delete "${fileName}"`, "error");
    }
  } catch (err) {
    console.error(err);
    showToast("Error deleting file", "error");
  }

  pendingDelete = null;
  document.getElementById("confirmOverlay").classList.add("hidden");
};

function showSpinner() {
  document.getElementById("uploadSpinner").classList.remove("hidden");
}

function hideSpinner() {
  document.getElementById("uploadSpinner").classList.add("hidden");
}

function calculateStats(statsData) {
  const docs = statsData.data?.[0]?.documents || [];

  return {
    total: statsData.data?.[0]?.total || 0,
    preprocessed: docs.filter((d) => d.doc_status === "preprocessed").length,
    extracted: docs.filter((d) => d.doc_status === "extracted").length,
    queries: docs.filter(
      (d) => d.doc_status === "preprocessed" || d.doc_status === "extracted"
    ).length,
  };
}

// load dashboard
async function loadDashboardStats() {
  try {
    const response = await fetch(`${API_BASE_URL}/documents`);
    const statsData = await response.json();

    const stats = calculateStats(statsData);

    // console.log("total preprocessed", stats.preprocessed);
    // console.log("total extracted", stats.extracted);
    // console.log("total queries", stats.queries);

    // console.log("calling loaddashbaord stats", stats);

    document.getElementById("stat-documents").innerText = stats.total;
    document.getElementById("stat-processed").innerText = stats.preprocessed;
    document.getElementById("stat-records").innerText = stats.extracted;
    document.getElementById("stat-queries").innerText = stats.queries;
  } catch (error) {
    console.error("Failed to load stats", error);
  }
}

async function loadDashboard() {
  try {
    loadDashboardStats();
    const token = localStorage.getItem("token");

    const statsRes = await fetch(
      `${API_BASE_URL}/documents`, // fine
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );

    //   const activityRes = await fetch(
    //     `${API_BASE_URL}/get_recent_activity`, // fine
    //     {
    //       headers: { Authorization: `Bearer ${token}` },
    //     }
    //   );

    //   const activities = await activityRes.json();
    //   const container = document.getElementById("recentActivity");
    //   container.innerHTML = "";

    //   // If response is NOT an array
    //   if (!Array.isArray(activities)) {
    //     container.innerHTML = `
    //   <p style="padding:15px;color:#28a745">
    //     ${activities.name || "No recent activity"}
    //   </p>
    // `;
    //     return;
    //   }

    // If array exists but empty
    //   if (activities.length === 0) {
    //     container.innerHTML = `
    //   <p style="padding:15px;color:#888">No recent activity</p>
    // `;
    //     return;
    //   }

    //   // Normal rendering (when backend sends list)
    //   activities.forEach((a) => {
    //     container.innerHTML += `
    //   <div style="padding:15px;border-bottom:1px solid #eee">
    //     <strong>${a.activityType}</strong>
    //     <div style="font-size:12px;color:#666">
    //       ${new Date(a.createdAt).toLocaleString()}
    //     </div>
    //   </div>
    // `;
    //   });
  } catch (err) {
    console.error("Dashboard load failed", err);
  }
}

function getFileExtension(filename) {
  return filename.split(".").pop().toLowerCase();
}

function isPdfFile(filename) {
  return getFileExtension(filename) === "pdf";
}

async function renderPdfThumb(url, canvas) {
  const pdf = await pdfjsLib.getDocument(url).promise;
  const page = await pdf.getPage(1);

  const viewport = page.getViewport({ scale: 0.6 });
  const context = canvas.getContext("2d");

  canvas.width = viewport.width;
  canvas.height = viewport.height;

  await page.render({
    canvasContext: context,
    viewport: viewport,
  }).promise;
}

// load files

async function loadFiles() {
  try {
    const res = await fetch(`${API_BASE_URL}/retrieve/list/all`);
    const response = await res.json();

    console.log("load files api ", response);

    if (!response.success) {
      console.error("Failed to fetch documents");
      return;
    }

    const documents = response.data; // <-- assuming array
    allDocuments = documents;

    renderFilesAsCards(documents);
    renderFilesAsTable(documents);
  } catch (err) {
    console.error("Error fetching documents:", err);
  }
}

/* ---------- CARD VIEW ---------- */

function renderFilesAsCards(documents) {
  const list = document.getElementById("fileList");
  if (!list) return;
  list.innerHTML = "";

  documents.forEach((file) => {
    const card = document.createElement("div");
    card.style.cssText = `
        width:160px;
        border:1px solid #ddd;
        border-radius:6px;
        padding:8px;
        text-align:center;
        font-family:Arial;
        background:#fafafa;
        margin-bottom:10px;
        display:inline-block;
        margin-right:10px;
        cursor:pointer;
      `;

    const viewUrl = `${API_BASE_URL}/retrieve/${file.id}`;
    const isPdf = isPdfFile(file.doc_name);

    if (isPdf) {
      const canvas = document.createElement("canvas");
      canvas.width = 140;
      canvas.height = 180;
      card.appendChild(canvas);

      renderPdfThumb(viewUrl, canvas);
    } else {
      const img = document.createElement("img");
      img.src = viewUrl;
      img.style.width = "140px";
      img.style.height = "180px";
      img.style.objectFit = "cover";
      card.appendChild(img);
    }

    const name = document.createElement("div");
    name.textContent = file.usrdoc_name;
    name.style.fontSize = "12px";
    name.style.marginTop = "6px";

    const status = document.createElement("div");
    status.textContent = file.doc_status;
    status.style.fontSize = "11px";
    status.style.color = "#666";

    card.appendChild(name);
    card.appendChild(status);

    card.onclick = () => selectFileForEnhancement(file);

    list.appendChild(card);
  });
}

function renderFilesAsTable(documents) {
  const tableBody = document.getElementById("documentsTable");
  if (!tableBody) return;
  tableBody.innerHTML = "";

  documents.forEach((file) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = file.usrdoc_name;
    tr.appendChild(tdName);

    const tdType = document.createElement("td");
    tdType.textContent = getFileExtension(file.doc_name).toUpperCase();
    tr.appendChild(tdType);

    const tdPages = document.createElement("td");
    tdPages.textContent = isPdfFile(file.doc_name) ? "PDF" : "-";
    tr.appendChild(tdPages);

    const tdStatus = document.createElement("td");
    tdStatus.textContent = file.doc_status;
    tr.appendChild(tdStatus);

    const tdActions = document.createElement("td");

    const viewLink = document.createElement("a");
    const fileUrl = file.file_path
      ? `/${file.file_path}`
      : `/image_for_enhancement/${file.doc_name}`;

    viewLink.href = fileUrl;

    viewLink.target = "_blank";
    viewLink.rel = "noopener noreferrer";
    viewLink.style.marginRight = "8px";
    viewLink.onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      window.open(fileUrl, "_blank");
    };

    const eyeIcon = document.createElementNS(
      "http://www.w3.org/2000/svg",
      "svg"
    );
    eyeIcon.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    eyeIcon.setAttribute("width", "16");
    eyeIcon.setAttribute("height", "16");
    eyeIcon.setAttribute("fill", "currentColor");
    eyeIcon.setAttribute("viewBox", "0 0 16 16");
    eyeIcon.innerHTML = `
    <path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8z"/>
    <path d="M8 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>
  `;

    viewLink.appendChild(eyeIcon);
    viewLink.appendChild(document.createTextNode(""));

    const downloadLink = document.createElement("a");
    downloadLink.href = `${API_BASE_URL}/retrieve/${file.id}/file`;
    downloadLink.innerHTML = "⬇️";
    downloadLink.title = "Download";
    downloadLink.style.marginRight = "6px";
    downloadLink.onclick = (e) => e.stopPropagation();

    const deleteBtn = document.createElement("button");
    deleteBtn.innerHTML = "🗑️";
    deleteBtn.title = "Delete";
    deleteBtn.style.cursor = "pointer";
    deleteBtn.onclick = (e) => {
      e.stopPropagation();
      deleteFile(file.id, file.usrdoc_name);
    };

    tdActions.appendChild(viewLink);
    tdActions.appendChild(downloadLink);
    tdActions.appendChild(deleteBtn);
    tr.appendChild(tdActions);

    tr.onclick = () => selectFileForEnhancement(file);

    tableBody.appendChild(tr);
  });
}



// Upload files API invocation and save to database
fileInput.addEventListener("change", async (event) => {
  const files = event.target.files;
  if (!files.length) return;

  for (const file of files) {
    const formData = new FormData();
    formData.append("file", file); // must match backend param name

    try {
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: "POST",
        body: formData, // DO NOT set Content-Type manually
      });

      const response = await res.json();

      if (response.success) {
        showToast(`File "${file.name}" uploaded successfully!`, "success");
        await refreshAll(); // refresh cards and table
      } else {
        showToast(
          `Upload failed for "${file.name}": ${response.message}`,
          "error"
        );
      }
    } catch (err) {
      console.error("Error uploading file:", err);
      showToast(
        `An error occurred while uploading "${file.name}"`,
        "error"
      );
    }
  }

  // Reset input so user can upload same file again
  fileInput.value = "";
});




// Enhancement section starts from here

function selectFileForEnhancement(file) {
  selectedFile = file;

  console.log("selected file", file);

  const originalPreview = document.getElementById("originalPreview");
  const enhancedPreview = document.getElementById("enhancedPreview");

  enhancedPreview.innerHTML = "Enhanced";

  // ✅ Use doc_name instead of file_path
  const fileUrl = `${API_BASE_URL}/uploads/${file.doc_name}`;

  // Clear previous preview
  originalPreview.innerHTML = "";

  if (file.doc_name.toLowerCase().endsWith(".pdf")) {
    const canvas = document.createElement("canvas");
    canvas.width = 300;
    canvas.height = 400;
    originalPreview.appendChild(canvas);
    renderPdfThumb(fileUrl, canvas);
  } else {
    originalPreview.innerHTML = `
      <img src="${fileUrl}" style="max-width:100%; max-height:400px">
    `;
  }
}

function showEnhancedImage(path) {
  const enhancedPreview = document.getElementById("enhancedPreview");
  const imageUrl = `${API_BASE_URL}/${path.replace(/\\/g, "/")}`;

  enhancedPreview.innerHTML = `
    <img src="${imageUrl}" style="max-width:100%; max-height:400px">
  `;
}

async function getProcessedImagePath(docId) {
  try {
    const res = await fetch(`${API_BASE_URL}/retrieve/${docId}/path`);
    if (!res.ok) return null;

    const data = await res.json();

    console.log("processed image path ", data);

    if (data.success && data.data?.length && data.data[0].output_path) {
      return data.data[0].output_path;
    }
    return null;
  } catch (err) {
    console.error("Retrieve failed:", err);
    return null;
  }
}

async function runEnhancement() {
  if (!selectedFile) {
    showToast("Please select  one document");
    return;
  }

  const docId = selectedFile.id;
  const status = selectedFile.doc_status;

  // 1️⃣ If already preprocessed → just load image
  if (status === "preprocessed") {
    console.log("Image already preprocessed");

    const processedPath = await getProcessedImagePath(docId);

    if (processedPath) {
      showEnhancedImage(processedPath);
    } else {
      showToast("Processed image path not found");
    }
    return;
  }

  // 2️⃣ If not preprocessed → call preprocess API
  try {
    console.log("Calling preprocess API...");

    const res = await fetch(`${API_BASE_URL}/preprocess/${docId}`, {
      method: "POST",
    });

    const data = await res.json();

    if (!data.success) {
      showToast(`Preprocess failed: ${data.error?.code || "Unknown error"}`);
      return;
    }

    // 3️⃣ Load newly processed image
    const processedPath =
      data.data?.[0]?.processed_path || (await getProcessedImagePath(docId));

    if (processedPath) {
      showEnhancedImage(processedPath);

      // Optional: update local status
      selectedFile.doc_status = "preprocessed";
    } else {
      showToast("Processing completed but image not found");
    }
  } catch (err) {
    console.error("Enhancement error:", err);
    showToast("Enhancement failed");
  }
}

// extracts logic starts from here

async function renderExtractDocumentChips() {
  const container = document.getElementById("extractDocumentChips");
  container.innerHTML = "";

  try {
    const response = await fetch(`${API_BASE_URL}/documents`);
    if (!response.ok) throw new Error("Failed to fetch documents");

    const data = await response.json();
    const documents = data.data[0]?.documents || [];

    documents.forEach((doc) => {
      const chip = document.createElement("button");
      chip.innerText = doc.usrdoc_name;
      chip.className = "doc-chip";

      chip.onclick = () => toggleExtractDocument(doc, chip);

      container.appendChild(chip);
    });
  } catch (err) {
    console.error("Extract docs error:", err);
    container.innerHTML = "<p style='color:red'>Failed to load documents</p>";
  }
}

function toggleExtractDocument(doc, chip) {
  const index = selectedExtractDocuments.findIndex((d) => d.id === doc.id);

  if (index > -1) {
    selectedExtractDocuments.splice(index, 1);
    chip.classList.remove("active");
  } else {
    selectedExtractDocuments.push(doc);
    chip.classList.add("active");
  }

  console.log("Selected extract documents:", selectedExtractDocuments);
}

async function runExtract() {
  console.log("runExtract clicked");

  if (selectedExtractDocuments.length === 0) {
    showToast("Please select at least one document");
    return;
  }

  const finalResults = [];
  const output = document.getElementById("extractResult");

  output.innerHTML = "<p>Extracting text...</p>";

  try {
    for (const doc of selectedExtractDocuments) {
      // 🔹 ALWAYS call /ocr
      const response = await fetch(`${API_BASE_URL}/ocr/${doc.id}`, {
        method: "POST",
      });

      if (!response.ok) {
        console.error("OCR failed for doc:", doc.id);
        continue;
      }

      const result = await response.json();

      const record = result?.data?.[0];
      if (!record) continue;

      const extractedText = record.extracted_text;
      const status = record.status; // vectorized / processed / etc

      if (!extractedText) {
        console.warn("No extracted text for doc:", doc.id);
        continue;
      }

      finalResults.push({
        doc_name: doc.usrdoc_name,
        source: status === "vectorized" ? "cached" : "ocr",
        text: extractedText,
      });

      // update local doc status
      doc.doc_status = "extracted";
    }

    renderExtractResult(finalResults);
  } catch (error) {
    console.error("Extract error:", error);
    showToast("Extraction failed");
  }

  await refreshAll();

}

function renderExtractResult(results) {
  const container = document.getElementById("extractResult");
  container.innerHTML = "<h4>Extraction Output</h4>";

  if (results.length === 0) {
    container.innerHTML += "<p>No text extracted.</p>";
    return;
  }

  results.forEach((res) => {
    container.innerHTML += `
      <div style="margin-bottom:16px;">
        <strong>${res.doc_name}</strong>
        <pre style="white-space:pre-wrap; background:#f4f4f4; padding:10px;">
${res.text}
        </pre>
      </div>
    `;
  });
}

async function renderQueryDocumentChips() {
  const container = document.getElementById("queryDocumentChips");
  container.innerHTML = "";

  try {
    const response = await fetch(`${API_BASE_URL}/documents`);
    if (!response.ok) throw new Error("Failed to fetch documents");

    const data = await response.json();
    const documents = data.data[0]?.documents || [];

    // ✅ filter only extracted documents
    const extractedDocs = documents.filter(
      (doc) => doc.doc_status === "vectorized"
    );

    extractedDocs.forEach((doc) => {
      const chip = document.createElement("button");
      chip.innerText = doc.usrdoc_name || "Unnamed Document";
      chip.className = "doc-chip";
      chip.onclick = () => toggleDocument(doc, chip);

      container.appendChild(chip);
    });

    console.log("Extracted documents rendered:", extractedDocs);
  } catch (error) {
    console.error("Error fetching documents:", error);
    container.innerHTML = "<p style='color:red;'>Failed to load documents.</p>";
  }
}

function toggleDocument(doc, chip) {
  const index = selectedDocuments.findIndex((d) => d.id === doc.id);

  if (index === -1) {
    // select
    selectedDocuments.push(doc);
    chip.classList.add("selected");

    console.log(`✅ File selected: ID=${doc.id}, Name=${doc.usrdoc_name}`);
  } else {
    // unselect
    selectedDocuments.splice(index, 1);
    chip.classList.remove("selected");

    console.log(`❌ File unselected: ID=${doc.id}, Name=${doc.usrdoc_name}`);
  }

  console.log(
    "Currently selected files:",
    selectedDocuments.map((d) => d.id)
  );
}



// function runQuery() {
//   const queryInput = document.getElementById("qIn");
//   const resultContainer = document.getElementById("queryResult");

//   const question = queryInput.value.trim();

//   if (!question) {
//     showToast("Please enter a query");
//     return;
//   }

//   if (!selectedDocuments || selectedDocuments.length === 0) {
//     showToast("Please select at least one document");
//     return;
//   }

//   // 🔥 EXACT payload backend expects
//   const payload = {
//     doc_ids: selectedDocuments.map((doc) => Number(doc.id)),
//     question: question,
//   };

//   // 🔥 REQUIRED QUERY PARAM (use real logged-in user id here)
//   const userId = 1; // TODO: replace with actual user id

//   console.log(
//     "Sending payload to /chat_multi:",
//     JSON.stringify(payload, null, 2),
//     "user_id:",
//     userId
//   );

//   resultContainer.innerHTML = "<p>Thinking...</p>";

//   fetch(`${API_BASE_URL}/chat_multi?user_id=${userId}`, {
//     method: "POST",
//     headers: {
//       "Content-Type": "application/json",
//     },
//     body: JSON.stringify(payload),
//   })
//     .then(async (res) => {
//       if (!res.ok) {
//         const errorText = await res.text();
//         console.error("Backend error:", errorText);
//         throw new Error("Query failed");
//       }
//       return res.json();
//     })
//     .then((data) => {
//       resultContainer.innerHTML = `
//         <div class="answer-box">
//           <strong>Answer:</strong>
//           <p>${data.answer ?? "No answer returned."}</p>
//         </div>
//       `;
//     })
//     .catch((err) => {
//       console.error("runQuery error:", err);
//       resultContainer.innerHTML =
//         "<p style='color:red;'>Failed to get answer.</p>";
//     });
// }

document.getElementById("chatForm").addEventListener("submit", function (e) {
  e.preventDefault();
  runQuery();
});

function runQuery() {
  const queryInput = document.getElementById("qIn");
  const chatContainer = document.getElementById("chatContainer");

  const question = queryInput.value.trim();

  if (!question) {
    showToast("Please enter a query");
    return;
  }

  if (!selectedDocuments || selectedDocuments.length === 0) {
    showToast("Please select at least one document");
    return;
  }

  const payload = {
    doc_ids: selectedDocuments.map((doc) => Number(doc.id)),
    question: question,
  };

  const userId = 1;

  /* ---------- USER MESSAGE ---------- */
  const userBubble = document.createElement("div");
  userBubble.className = "chat-user";
  userBubble.textContent = question;
  chatContainer.appendChild(userBubble);

  /* ---------- THINKING MESSAGE ---------- */
  const aiBubble = document.createElement("div");
  aiBubble.className = "chat-answer";
  aiBubble.innerHTML = "<strong>Answer:</strong> Thinking...";
  chatContainer.appendChild(aiBubble);

  queryInput.value = "";
  aiBubble.scrollIntoView({ behavior: "smooth" });

fetch(`${API_BASE_URL}/chat_multi?user_id=${userId}`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(payload),
})
  .then(async (res) => {
    if (!res.ok) {
      const err = await res.text();
      throw new Error(err);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder("utf-8");

    aiBubble.innerHTML = "<strong>Answer:</strong><p></p>";
    const answerParagraph = aiBubble.querySelector("p");

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      answerParagraph.textContent += chunk;

      aiBubble.scrollIntoView({ behavior: "smooth" });
    }
  })
  .catch((err) => {
    console.error(err);
    aiBubble.innerHTML =
      "<strong>Answer:</strong><p style='color:red;'>Failed to get answer.</p>";
  });

}


loadDashboard();
loadFiles();
renderQueryDocumentChips();
renderExtractDocumentChips();
loadAuditLogs();

document.addEventListener("submit", (e) => {
  e.preventDefault();
});
