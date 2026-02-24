async function loadAuditLogs() {
  const container = document.getElementById("auditTable");
  if (!container) return;

  container.innerHTML = "Loading...";

  try {
    const token = localStorage.getItem("token");

    // 🔹 PRIMARY endpoint (your intended one)
    let res = await fetch("http://localhost:8000/api/v1/documents/audit-logs", {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    // 🔹 FALLBACK if route does not exist
    if (!res.ok) {
      console.warn("Primary audit endpoint failed, trying fallback…");

      res = await fetch("http://localhost:8000/api/v1/audit-logs", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
    }

    if (!res.ok) {
      container.innerHTML = `
        <div style="padding:15px;color:#888">
          Audit API not available
        </div>`;
      return;
    }

    const logs = await res.json();

    if (!Array.isArray(logs) || !logs.length) {
      container.innerHTML = `
        <div style="padding:15px;color:#888">
          No audit logs found
        </div>`;
      return;
    }

    // ✅ Same visual format as Dashboard recent activity
    container.innerHTML = `
      <div style="background:white;border-radius:10px">
        ${logs
          .map(
            (l) => `
          <div style="padding:15px;border-bottom:1px solid #eee">
            <strong>${l.action || l.activityType || "Activity"}</strong>
            <div style="font-size:12px;color:#666">
              ${new Date(l.createdAt).toLocaleString()}
            </div>
            ${l.message ? `<div style="margin-top:5px">${l.message}</div>` : ""}
          </div>
        `
          )
          .join("")}
      </div>
    `;
  } catch (err) {
    console.error("Audit log load failed", err);
    container.innerHTML = "Failed to load audit logs";
  }
}
