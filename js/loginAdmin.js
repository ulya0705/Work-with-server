let ADMIN_TOKEN = {};

let loginAdm = document.querySelector("#login-admin");

loginAdm.addEventListener("submit", async function (e) {
  e.preventDefault();
  let form = e.target;
  const res = await fetch("http://localhost:5000/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: form.email.value,
      password: form.password.value,
    }),
  });
  const data = await res.json();
  if (res.ok) {
    ADMIN_TOKEN = localStorage.setItem("adminToken", data.token);
    setTimeout(() => {
      window.location.replace("adminMain.html");
    }, 1000);
  }
});
