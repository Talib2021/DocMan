// auth helpers that use the mock API
// function ensureLogin() {
//   const user = API.currentUser();
//   if (!user) {
//     window.location.href = "login.html";
//     return false;
//   }
//   return true;
// }

// function showCurrentUser() {
//   const user = API.currentUser();
//   if (user) {
//     document.getElementById("userName").innerText = user.name || user.email;
//     const initial =
//       (user.name && user.name[0]) || (user.email && user.email[0]) || "A";
//     document.getElementById("avatar").innerText = initial.toUpperCase();
//   }
// }

// function logout() {
//   API.logoutMock();
//   window.location.href = "login.html";
// }

async function loginUser(email, password) {
  const res = await fetch("http://localhost:8000/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    alert("Invalid credentials");
    return;
  }

  const data = await res.json();

  // 🔑 THIS IS THE MISSING LINE
  localStorage.setItem("token", data.token);

  alert("Login successful");
  nav("screen-dashboard");
}
