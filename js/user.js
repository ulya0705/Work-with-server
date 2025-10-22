let mainUser = document.querySelector("main");

let TOKEN = localStorage.getItem("token");

async function getMe() {
  const res = await fetch("http://localhost:5000/api/me", {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return;
  }

  console.log("My profile:", data.user);
  mainUser.innerHTML = `
    <h2>${data.user.fullName}</h2>
    <h3>@${data.user.username}</h3>
    <p>Mail: ${data.user.email}</p>
    <p>Phone: ${data.user.phone}</p>
    <p>Age: ${data.user.age}</p>
    <p>City: ${data.user.city}</p>
    <p>Country: ${data.user.country}</p>
    <p>Occupation: ${data.user.occupation}</p>
    <p>About Me: ${data.user.bio}</p>
    <button id="edProf">Edit Profile</button>`;
  let edProfBtn = mainUser.querySelector("#edProf");
  edProfBtn.addEventListener("click", function (e) {
    mainUser.innerHTML = "";
    mainUser.innerHTML = `
      <form id="edProfForm">
            <input type="text" name="fullName" placeholder="Полное имя" value="${data.user.fullName}" required />
            <input type="text" name="username" placeholder="Username" value="${data.user.username}" required />
            <input type="text" name="phone" placeholder="Телефон" value="${data.user.phone}" required />
            <input type="number" name="age" placeholder="Возраст" value="${data.user.age}" required />
            <input type="text" name="city" placeholder="Город" value="${data.user.city}" required />
            <input type="text" name="country" placeholder="Страна" value="${data.user.country}" required />
            <input type="text" name="occupation" placeholder="Род занятий" value="${data.user.occupation}" required />
            <textarea name="bio" placeholder="О себе">${data.user.bio}</textarea>
            <button type="submit">Agreed</button>
      </form>`;
    let edAcForm = mainUser.querySelector("#edProfForm");
    edAcForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const formAcc = e.target;
      async function updateProfile() {
        let objAcc = Object.fromEntries([...new FormData(formAcc)])
        const userEd = await fetch("http://localhost:5000/api/me", {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${TOKEN}`,
          },
          body: JSON.stringify(objAcc),
        });
        const data = await userEd.json();
        console.log("Updated:", data.user);
        mainUser.innerHTML = "";
        mainUser.innerHTML = `  
          <h2>${data.user.username}</h2>
          <h3>@${data.user.fullName}</h3>
          <p>Phone: ${data.user.phone}</p>
          <p>Age: ${data.user.age}</p>
          <p>City: ${data.user.city}</p>
          <p>Country: ${data.user.country}</p>
          <p>Occupation: ${data.user.occupation}</p>
          <p>About Me: ${data.user.bio}</p>
          <button id="edProf">Edit Profile</button>`;
      }
      updateProfile();
    });
  });
}

getMe();
