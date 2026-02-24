// const API_URL = "http://localhost:8000/api/v1/documents";

let selectedDocId = null;

const uploadZone = document.getElementById("uploadZone");
const fileInput = document.getElementById("fileInput");

// click
uploadZone.addEventListener("click", () => fileInput.click());

// drag & drop
uploadZone.addEventListener("dragover", (e) => {
  e.preventDefault();
  uploadZone.classList.add("dragover");
});
uploadZone.addEventListener("dragleave", () =>
  uploadZone.classList.remove("dragover")
);
uploadZone.addEventListener("drop", async (e) => {
  e.preventDefault();
  uploadZone.classList.remove("dragover");
  if (e.dataTransfer.files.length) uploadFile(e.dataTransfer.files[0]);
});

// picker
fileInput.addEventListener("change", (e) => {
  if (e.target.files.length) uploadFile(e.target.files[0]);
});

// =========================
// UPLOAD FILE + SAVE TO DATABASE
// =========================
// async function uploadFile(file) {
//   const fd = new FormData();
//   fd.append("file", file);

//   try {
//     // Upload file (existing logic)
//     const res = await fetch(`${API_URL}/upload`, {
//       method: "POST",
//       body: fd,
//     });

//     console.log(res);

//     if (!res.ok) {
//       alert("Upload failed");
//       return;
//     }

//     const uploadedData = await res.json();
//     console.log("File uploaded:", uploadedData);

//     // NEW: Call API to save file to database
//     await saveFileToDatabase(file);

//     // Refresh document table
//     await renderDocuments();
//   } catch (err) {
//     console.error("Error uploading file:", err);
//     // alert("Upload failed: " + err.message);
//   }
// }

async function uploadFile(file) {
  const fd = new FormData();
  fd.append("file", file);

  try {
    const res = await fetch(API.upload, {
      method: "POST",
      body: fd,
    });

    const json = await res.json();

    if (!json.success) {
      alert("Upload failed");
      return;
    }

    alert("File uploaded successfully");
    renderDocuments();
  } catch (err) {
    console.error(err);
    alert("Upload error");
  }
}

// =========================
// SAVE FILE TO DATABASE
// =========================
async function saveFileToDatabase(file) {
  const fd = new FormData();
  fd.append("file", file);

  const token = localStorage.getItem("token"); // if your API needs auth

  try {
    const res = await fetch(`${API_URL}/save`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`, // optional
      },
      body: fd,
    });

    if (!res.ok) {
      console.error("Failed to save file to database");
      return;
    }

    const data = await res.json();
    console.log("File saved to database:", data);
  } catch (err) {
    console.error("Error saving file to database:", err);
  }
}

// =========================
// TABLE LOGIC (existing)
// =========================
function getActionButton(d) {
  if (d.status === "uploaded") {
    return `
      <a class="btn btn-outline"
         href="http://localhost:8000${d.filePath}"
         target="_blank">View</a>`;
  }

  if (d.status === "preprocessed") {
    return `
      <button class="btn btn-primary"
        onclick="goToProcess('${d._id}')">
        Process
      </button>`;
  }

  return "-";
}

// async function renderDocuments() {
//   const res = await fetch(API_URL);
//   const docs = await res.json();

//   const tbody = document.getElementById("documentsTable");

//   tbody.innerHTML = docs
//     .map(
//       (d) => `
//       <tr>
//         <td>${d.originalName}</td>
//         <td>${d.fileType.includes("pdf") ? "PDF" : "Image"}</td>
//         <td>${d.pages}</td>
//         <td>
//           <span class="status-badge status-${d.status}">
//             ${d.status}
//           </span>
//         </td>
//         <td>${getActionButton(d)}</td>
//       </tr>
//     `
//     )
//     .join("");
// }

async function renderDocuments() {
  const res = await fetch(API.documents);
  const json = await res.json();

  const docs = json.data[0].documents;
  const tbody = document.getElementById("documentsTable");
  tbody.innerHTML = "";

  docs.forEach((d) => {
    tbody.innerHTML += `
      <tr>
        <td>${d.usrdoc_name}</td>
        <td>Image</td>
        <td>-</td>
        <td>
          <span class="status-badge">${d.doc_status}</span>
        </td>
        <td>
          <button class="btn btn-outline" onclick="selectDoc(${d.id})">
            Select
          </button>
        </td>
      </tr>
    `;
  });
}

// run enhancemet

async function runEnhancement() {
  if (!selectedDocId) {
    alert("Select document first");
    return;
  }

  const res = await fetch(API.preprocess(selectedDocId), {
    method: "POST",
  });

  const json = await res.json();

  if (!json.success) {
    alert(json.error.details);
    return;
  }

  alert("Preprocessing done");
}

//  run extract

async function runExtract() {
  if (!selectedDocId) {
    alert("Select document first");
    return;
  }

  const res = await fetch(API.ocr(selectedDocId));
  const json = await res.json();

  document.getElementById("extractResult").innerText =
    json.data[0].text_preview;

  nav("screen-extract-viewer");
}

async function loadDocumentDetails(id) {
  const res = await fetch(API.retrieve(id));
  const json = await res.json();
  console.log(json.data[0]);
}

// optional navigation
function goToProcess(id) {
  nav("screen-preprocess");
}

renderDocuments();

function selectDoc(id) {
  selectedDocId = id;
  nav("screen-preprocess");
}
