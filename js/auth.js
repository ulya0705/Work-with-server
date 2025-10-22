let regForm = document.querySelector("#register-form");

async function onRegister(e) {
  e.preventDefault();
  const form = e.target;
  const dataObj = Object.fromEntries([...new FormData(form)])
  const res = await fetch("http://localhost:5000/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dataObj),
  });
  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return;
  }
  localStorage.setItem("token", data.token);
  console.log("Registered:", data);

  setTimeout(() => {
    window.location.replace("index.html");
  }, 2000);
}

regForm.addEventListener("submit", onRegister);
