const API_URL = "http://localhost:5000/api/admin/products";
const ADMIN_TOKEN = localStorage.getItem("adminToken");

const productForm = document.querySelector("#add-product");
const productList = document.querySelector("#show-products");

async function loadProducts() {
  try {
    const res = await fetch(API_URL, {
      headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
    });
    const data = await res.json();

    productList.innerHTML = "";
    data.products.forEach((prod) => {
      const li = document.createElement("li");
      function renderProd(p) {
        li.innerHTML = "";
        li.innerHTML = `
        <h2>${p.title}</h2> 
        <p>Price: ${p.price} ${p.currency}<p>
        <button id="editPr">Изменить</button>
        <button id="delPr">Удалить</button>`;
      }
      renderProd(prod);
      productList.appendChild(li);
      let editPrBtn = li.querySelector("#editPr");
      let delPrBtn = li.querySelector("#delPr");
      delPrBtn.addEventListener("click", async function () {
        const res = await fetch(`${API_URL}/${prod.id}`, {
          method: "DELETE",
          headers: { Authorization: `Bearer ${ADMIN_TOKEN}` },
        });

        const data = await res.json();
        if (!res.ok) {
          console.error(data);
          return;
        }

        console.log("Removed:", data);
        li.remove();
      });

      editPrBtn.addEventListener("click", async function () {
        li.innerHTML = "";
        li.innerHTML = `
        <form id="edit-product-form">
          <input type="text" name="title" value="${prod.title}">
          <input type="number" name="price" value="${prod.price}">
          <button type="submit">submit</button>
        </form>`;
        let edForm = li.querySelector("#edit-product-form");
        edForm.addEventListener("submit", async function (e) {
          e.preventDefault();
          let form = e.target;

          const resCh = await fetch(`${API_URL}/${prod.id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${ADMIN_TOKEN}`,
            },
            body: JSON.stringify({
              title: form.title.value,
              price: form.price.value,
            }),
          });

          const datach = await resCh.json();

          if (!resCh.ok) {
            console.error(datach);
            return;
          }

          renderProd(datach.product);
        });
      });
    });
  } catch (err) {
    console.error("Не удалось загрузить товары:", err.message);
  }
}

productForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = e.target;

  const product = {
    title: form.nameProduct.value,
    price: parseFloat(form.price.value),
    currency: "USD",
  };

  try {
    await fetch(API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ADMIN_TOKEN}`,
      },
      body: JSON.stringify(product),
    });

    form.reset();
    loadProducts();
  } catch (err) {
    console.error("Ошибка добавления товара:", err.message);
  }
});

loadProducts();
