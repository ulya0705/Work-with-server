const API_URL = "http://localhost:5000/api/admin";
const ADMIN_TOKEN = localStorage.getItem("adminToken");

const usersList = document.getElementById("usersList");

async function loadUsers() {
  try {
    const res = await fetch(`${API_URL}/users`, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    const data = await res.json();

    usersList.innerHTML = "";
    data.users.forEach((user) => {
      const li = document.createElement("li");
      li.setAttribute("data-id", user.id);

      li.innerHTML = `
        <div class="user-info">
          <strong>${user.fullName}</strong> (@${user.username})<br>
          Email: ${user.email} | Age: ${user.age} | City: ${user.city}
        </div>
        <button class="delete">Delete</button>
      `;

      let delBtn = li.querySelector(".delete");

      delBtn.addEventListener("click", function() {
        deleteUser(user.id, li)
      });

      usersList.appendChild(li);
    });
  } catch (err) {
    console.error("Error loading users:", err.message);
  }
}

async function deleteUser(userId, liElem) {
  try {
    const res = await fetch(`${API_URL}/users/${userId}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });

    if (!res.ok) {
      console.error(data);
      return;
    }
    liElem.remove();
    console.log(`User ${userId} deleted`);
  } catch (err) {
    console.error("Error deleting user:", err.message);
  }
}

loadUsers();
