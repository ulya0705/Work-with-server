let logForm = document.querySelector("#login-form");

async function onLogin(inpemail, inppassword) {
  const res = await fetch("http://localhost:5000/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: inpemail,
      password: inppassword,
    }),
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return;
  }
  localStorage.setItem("token", data.token);
  console.log("Logged in:", data);
  setTimeout(() => {
    window.location.replace("index.html");
  }, 2000);
}

logForm.addEventListener("submit", function (e) {
  e.preventDefault();
  let form = e.target;
  onLogin(form.email.value, form.password.value);
});
