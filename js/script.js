
let TOKEN = localStorage.getItem("token");
let ADMIN_TOKEN = localStorage.getItem("adminToken")


if (!ADMIN_TOKEN) {
  await fetch("http://localhost:5000/api/admin/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "admin@example.com",
      password: "AdminPass123!",
    }),
  });
}

function checkToken() {
  let accCrLogSt = document.querySelector(".create-login-style");
  let accHasSt = document.querySelector(".account-has-style");

  if (!TOKEN) {
    accCrLogSt.style.display = "flex";
    accHasSt.style.display = "none";
  } else {
    accCrLogSt.style.display = "none";
    accHasSt.style.display = "flex";
  }
}

let prodLi = document.querySelector("#product-lists");

async function getProducts() {
  const res = await fetch("http://localhost:5000/api/products");
  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return;
  }

  console.log("Products:", data.products);
  let prodArr = data.products;
  prodArr.forEach((product) => {
    let count = 1
    let listProd = document.createElement("li");
    listProd.innerHTML = `
    <h2>${product.title}</h2>
    <p>Price: <strong>${product.price} ${product.currency}</strong></p>
    <button id="choose-product">Add To Cart</button>`;
    prodLi.appendChild(listProd);
    let adToCartBtn = listProd.querySelector("#choose-product");
    async function addToCart(productId, qty) {
      const res = await fetch("http://localhost:5000/api/cart/add", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${TOKEN}`,
        },
        body: JSON.stringify({ productId, qty }),
      });

      const data = await res.json();
      if (!res.ok) {
        console.error(data);
        return;
      }

      console.log("Added:", data.cart, data.summary);
    }
    adToCartBtn.addEventListener("click", function() {
      addToCart(product.id, count)
    })
  });
}

checkToken();
getProducts();
