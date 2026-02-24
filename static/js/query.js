// run a mock query and show answer screen
function runQuery() {
  const q = document.getElementById("qIn").value;
  if (!q) return alert("Write a question first");

  // collect selected doc ids
  const chips = Array.from(document.querySelectorAll(".doc-chip.selected"));
  const docIds = chips.map((c) => Number(c.getAttribute("data-id")));

  const result = API.runQueryMock(q, docIds);

  // show result on answer screen
  nav("screen-answer");
  document.getElementById("ans-txt").innerText = result.a;
  document.getElementById("ans-reason").innerText =
    "Result (mock) generated from stored documents.";
  document.getElementById(
    "ans-trace"
  ).innerHTML = `<strong>Source Reference:</strong><br>• ${result.sources.join(
    "<br>• "
  )}`;

  // update dashboard & audit
  loadDashboard();
}
