let TOKEN = localStorage.getItem("token");

let shBasLi = document.querySelector("#show-basket-lists");
let totPrice = document.querySelector("#total-price");

async function getCart() {
  const res = await fetch("http://localhost:5000/api/cart", {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });

  const data = await res.json();
  if (!res.ok) {
    console.error(data);
    return;
  }

  async function setQty(productId, qty) {
    const res = await fetch("http://localhost:5000/api/cart/item", {
      method: "PATCH",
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

    console.log("Qty updated:", data.cart, data.summary);
    totPrice.textContent = `${data.summary.total} ${data.summary.currency}`;
  }

  async function removeItem(productId) {
    const res = await fetch(
      `http://localhost:5000/api/cart/item/${productId}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${TOKEN}` },
      }
    );

    const data = await res.json();
    if (!res.ok) {
      console.error(data);
      return;
    }

    console.log("Removed:", data.cart, data.summary);
    totPrice.textContent = `${data.summary.total} ${data.summary.currency}`;
  }

  function shProd(prod) {
    let listsBas = document.createElement("li");
    listsBas.innerHTML = `
    <h2>${prod.product.title}</h2>
    <h3>Price for 1 product: ${prod.product.price} ${prod.product.currency}</h3>
    <p>Count:</p>
    <input id="count-product" type="number" value="${prod.qty}">
    <button id="delete-product">Delete Product</button>`;
    shBasLi.appendChild(listsBas);
    let qtyProdForm = listsBas.querySelector("#count-product");
    let delBtn = listsBas.querySelector("#delete-product");

    qtyProdForm.addEventListener("input", function (e) {
      let inputNum = e.target.value;
      setQty(prod.product.id, inputNum);
      if (inputNum == 0) {
        listsBas.remove();
      }
    });
    delBtn.addEventListener("click", function () {
      removeItem(prod.product.id);
      listsBas.remove();
    });
  }
  let prodDat = data.summary.items;

  prodDat.forEach((summary) => {
    console.log(summary);
    shProd(summary);
  });
  let clearBtn = document.querySelector("#clear-basket");

  async function clearCart() {
    const res = await fetch("http://localhost:5000/api/cart/clear", {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}` },
    });

    const data = await res.json();
    if (!res.ok) {
      console.error(data);
      return;
    }

    console.log("Cleared:", data.cart, data.summary);
    totPrice.textContent = `${data.summary.total} ${data.summary.currency}`;
  }

  clearBtn.addEventListener("click", function () {
    clearCart();
    shBasLi.remove();
  });
  totPrice.textContent = `${data.summary.total} ${data.summary.currency}`;
  console.log("Cart rows:", data.cart); // [{ productId, qty }]
  console.log("Summary:", data.summary); // items[], total, currency
}

getCart();
