import express from "express";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { v4 as uuid } from "uuid";

// ---------- Настройки ----------
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
const TOKEN_TTL = "7d";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ---------- Пути файлов ----------
const USERS_FILE = path.join(__dirname, "users.json");
const PRODUCTS_FILE = path.join(__dirname, "products.json");
const ADMINS_FILE = path.join(__dirname, "admins.json");

// ---------- Утилиты файлов ----------
function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  const raw = fs.readFileSync(file, "utf8");
  try { return JSON.parse(raw); } catch { return fallback; }
}
function writeJson(file, data) {
  fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
}

// Инициализация каталога по умолчанию (один раз)
if (!fs.existsSync(PRODUCTS_FILE)) {
  writeJson(PRODUCTS_FILE, [
    { id: "p-101", title: "Футболка базовая", price: 19.9, currency: "USD" },
    { id: "p-102", title: "Худи тёплое",     price: 49.0, currency: "USD" },
    { id: "p-103", title: "Кружка",          price:  9.5, currency: "USD" }
  ]);
}

// ---------- Чтение/запись сущностей ----------
function readUsers() { return readJson(USERS_FILE, []); }
function writeUsers(users) { writeJson(USERS_FILE, users); }

function readProducts() { return readJson(PRODUCTS_FILE, []); }
function writeProducts(products) { writeJson(PRODUCTS_FILE, products); }

function readAdmins() { return readJson(ADMINS_FILE, []); }
function writeAdmins(admins) { writeJson(ADMINS_FILE, admins); }

// ---------- Схемы ----------
const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  username: z.string().min(3).max(32).regex(/^[a-zA-Z0-9._-]+$/),
  fullName: z.string().min(2).max(80),
  age: z.number().int().min(13).max(120),
  phone: z.string().min(7).max(24),
  city: z.string().min(1).max(64),
  country: z.string().min(2).max(64),
  occupation: z.string().min(2).max(64),
  bio: z.string().max(280).optional().default("")
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1)
});

const AddToCartSchema = z.object({
  productId: z.string(),
  qty: z.number().int().min(1).max(999)
});

const UpdateCartItemSchema = z.object({
  productId: z.string(),
  qty: z.number().int().min(0).max(999)
});

// Админские
const AdminLoginSchema = LoginSchema;
const ProductCreateSchema = z.object({
  title: z.string().min(1).max(120),
  price: z.number().min(0),
  currency: z.string().min(3).max(8)
});
const ProductPatchSchema = z.object({
  title: z.string().min(1).max(120).optional(),
  price: z.number().min(0).optional(),
  currency: z.string().min(3).max(8).optional()
});

// ---------- Инициализация приложения ----------
const app = express();
app.use(express.json());
app.use(morgan("dev"));

// ---------- Хелперы ----------
function toPublicUser(u) {
  return {
    id: u.id, email: u.email, username: u.username, fullName: u.fullName,
    age: u.age, phone: u.phone, city: u.city, country: u.country,
    occupation: u.occupation, bio: u.bio
  };
}

function userAuth(req, res, next) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing Bearer token" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role && payload.role !== "user") {
      // допустим, токен админа тоже можно как пользователя? пусть можно
    }
    req.userId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function adminAuth(req, res, next) {
  const hdr = req.headers.authorization || "";
  const token = hdr.startsWith("Bearer ") ? hdr.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing Bearer token" });
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    if (payload.role !== "admin") {
      return res.status(403).json({ error: "Admin only" });
    }
    req.adminId = payload.sub;
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

function calcCart(cart) {
  const products = readProducts();
  const items = (cart || []).map(row => {
    const p = products.find(x => x.id === row.productId);
    if (!p) return null;
    const lineTotal = +(p.price * row.qty).toFixed(2);
    return { product: p, qty: row.qty, lineTotal };
  }).filter(Boolean);
  const total = +items.reduce((s, i) => s + i.lineTotal, 0).toFixed(2);
  const currency = items[0]?.product.currency || "USD";
  return { items, total, currency };
}

// ---------- Сервисные ----------
app.get("/health", (_, res) => res.json({ ok: true }));

// ---------- Каталог (публично) ----------
app.get("/api/products", (_, res) => {
  res.json({ products: readProducts() });
});

// ---------- Пользователи: регистрация/логин/профиль ----------
app.post("/api/auth/register", async (req, res) => {
  try {
    const parsed = RegisterSchema.parse({
      ...req.body,
      age: typeof req.body.age === "string" ? Number(req.body.age) : req.body.age
    });

    const users = readUsers();
    const emailTaken = users.some(u => u.email.toLowerCase() === parsed.email.toLowerCase());
    const usernameTaken = users.some(u => u.username.toLowerCase() === parsed.username.toLowerCase());
    if (emailTaken) return res.status(409).json({ error: "Email is already registered" });
    if (usernameTaken) return res.status(409).json({ error: "Username is taken" });

    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const user = {
      id: uuid(),
      email: parsed.email,
      username: parsed.username,
      fullName: parsed.fullName,
      age: parsed.age,
      phone: parsed.phone,
      city: parsed.city,
      country: parsed.country,
      occupation: parsed.occupation,
      bio: parsed.bio ?? "",
      passwordHash,
      cart: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    users.push(user); writeUsers(users);

    const token = jwt.sign({ sub: user.id, role: "user" }, JWT_SECRET, { expiresIn: TOKEN_TTL });
    res.status(201).json({ token, user: toPublicUser(user) });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Validation error", details: err.flatten() });
    res.status(500).json({ error: "Server error" });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const parsed = LoginSchema.parse(req.body);
    const users = readUsers();
    const user = users.find(u => u.email.toLowerCase() === parsed.email.toLowerCase());
    if (!user) return res.status(401).json({ error: "Invalid credentials" });
    const ok = await bcrypt.compare(parsed.password, user.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign({ sub: user.id, role: "user" }, JWT_SECRET, { expiresIn: TOKEN_TTL });
    res.json({ token, user: toPublicUser(user) });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Validation error", details: err.flatten() });
    res.status(500).json({ error: "Server error" });
  }
});

app.get("/api/me", userAuth, (req, res) => {
  const users = readUsers();
  const u = users.find(x => x.id === req.userId);
  if (!u) return res.status(404).json({ error: "User not found" });
  res.json({ user: toPublicUser(u) });
});

app.patch("/api/me", userAuth, (req, res) => {
  const allowed = ["username", "fullName", "age", "phone", "city", "country", "occupation", "bio"];
  const users = readUsers();
  const idx = users.findIndex(x => x.id === req.userId);
  if (idx === -1) return res.status(404).json({ error: "User not found" });
  const partialSchema = RegisterSchema.partial().omit({ email: true, password: true });
  const maybe = partialSchema.safeParse({
    ...req.body,
    age: typeof req.body.age === "string" ? Number(req.body.age) : req.body.age
  });
  if (!maybe.success) return res.status(400).json({ error: "Validation error", details: maybe.error.flatten() });
  const data = maybe.data;
  const current = users[idx];
  for (const k of allowed) if (data[k] !== undefined) current[k] = data[k];
  current.updatedAt = new Date().toISOString();
  users[idx] = current; writeUsers(users);
  res.json({ user: toPublicUser(current) });
});

// ---------- Корзина ----------
app.get("/api/cart", userAuth, (req, res) => {
  const users = readUsers();
  const u = users.find(x => x.id === req.userId);
  if (!u) return res.status(404).json({ error: "User not found" });
  res.json({ cart: u.cart, summary: calcCart(u.cart) });
});

app.post("/api/cart/add", userAuth, (req, res) => {
  const parse = AddToCartSchema.safeParse({
    ...req.body, qty: typeof req.body.qty === "string" ? Number(req.body.qty) : req.body.qty
  });
  if (!parse.success) return res.status(400).json({ error: "Validation error", details: parse.error.flatten() });

  const { productId, qty } = parse.data;
  const products = readProducts();
  if (!products.find(p => p.id === productId)) return res.status(404).json({ error: "Product not found" });

  const users = readUsers();
  const idx = users.findIndex(x => x.id === req.userId);
  if (idx === -1) return res.status(404).json({ error: "User not found" });

  const cart = users[idx].cart || [];
  const ex = cart.find(i => i.productId === productId);
  if (ex) ex.qty = Math.min(ex.qty + qty, 999); else cart.push({ productId, qty });
  users[idx].cart = cart; writeUsers(users);

  res.status(201).json({ cart, summary: calcCart(cart) });
});

app.patch("/api/cart/item", userAuth, (req, res) => {
  const parse = UpdateCartItemSchema.safeParse({
    ...req.body, qty: typeof req.body.qty === "string" ? Number(req.body.qty) : req.body.qty
  });
  if (!parse.success) return res.status(400).json({ error: "Validation error", details: parse.error.flatten() });

  const users = readUsers();
  const idx = users.findIndex(x => x.id === req.userId);
  if (idx === -1) return res.status(404).json({ error: "User not found" });

  const cart = users[idx].cart || [];
  const pos = cart.findIndex(i => i.productId === req.body.productId);
  if (pos === -1) return res.status(404).json({ error: "Cart item not found" });

  if (parse.data.qty === 0) cart.splice(pos, 1); else cart[pos].qty = parse.data.qty;
  users[idx].cart = cart; writeUsers(users);
  res.json({ cart, summary: calcCart(cart) });
});

app.delete("/api/cart/item/:productId", userAuth, (req, res) => {
  const users = readUsers();
  const idx = users.findIndex(x => x.id === req.userId);
  if (idx === -1) return res.status(404).json({ error: "User not found" });
  const cart = users[idx].cart || [];
  users[idx].cart = cart.filter(i => i.productId !== req.params.productId);
  writeUsers(users);
  res.json({ cart: users[idx].cart, summary: calcCart(users[idx].cart) });
});

app.post("/api/cart/clear", userAuth, (req, res) => {
  const users = readUsers();
  const idx = users.findIndex(x => x.id === req.userId);
  if (idx === -1) return res.status(404).json({ error: "User not found" });
  users[idx].cart = []; writeUsers(users);
  res.json({ cart: [], summary: { items: [], total: 0, currency: "USD" } });
});

// ---------- АДМИНКА ----------

// 0) Регистрация первого админа (доступно только если админов ещё нет)
app.post("/api/admin/register", async (req, res) => {
  const admins = readAdmins();
  if (admins.length > 0) return res.status(403).json({ error: "Admin already initialized" });

  try {
    const parsed = AdminLoginSchema.parse(req.body); // email + password
    const passwordHash = await bcrypt.hash(parsed.password, 12);
    const admin = { id: uuid(), email: parsed.email, passwordHash, createdAt: new Date().toISOString() };
    admins.push(admin); writeAdmins(admins);
    res.status(201).json({ ok: true });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Validation error", details: err.flatten() });
    res.status(500).json({ error: "Server error" });
  }
});

// 1) Вход админа
app.post("/api/admin/login", async (req, res) => {
  try {
    const parsed = AdminLoginSchema.parse(req.body);
    const admins = readAdmins();
    const a = admins.find(x => x.email.toLowerCase() === parsed.email.toLowerCase());
    if (!a) return res.status(401).json({ error: "Invalid credentials" });
    const ok = await bcrypt.compare(parsed.password, a.passwordHash);
    if (!ok) return res.status(401).json({ error: "Invalid credentials" });
    const token = jwt.sign({ sub: a.id, role: "admin" }, JWT_SECRET, { expiresIn: TOKEN_TTL });
    res.json({ token });
  } catch (err) {
    if (err instanceof z.ZodError) return res.status(400).json({ error: "Validation error", details: err.flatten() });
    res.status(500).json({ error: "Server error" });
  }
});

// 2) Управление товарами (CRUD)
app.get("/api/admin/products", adminAuth, (req, res) => {
  res.json({ products: readProducts() });
});

app.post("/api/admin/products", adminAuth, (req, res) => {
  const p = ProductCreateSchema.safeParse({
    ...req.body,
    price: typeof req.body.price === "string" ? Number(req.body.price) : req.body.price
  });
  if (!p.success) return res.status(400).json({ error: "Validation error", details: p.error.flatten() });

  const products = readProducts();
  const product = { id: `p-${uuid().slice(0,8)}`, ...p.data };
  products.push(product); writeProducts(products);
  res.status(201).json({ product });
});

app.patch("/api/admin/products/:id", adminAuth, (req, res) => {
  const delta = ProductPatchSchema.safeParse({
    ...req.body,
    price: typeof req.body.price === "string" ? Number(req.body.price) : req.body.price
  });
  if (!delta.success) return res.status(400).json({ error: "Validation error", details: delta.error.flatten() });

  const products = readProducts();
  const idx = products.findIndex(p => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: "Product not found" });

  products[idx] = { ...products[idx], ...delta.data };
  writeProducts(products);
  res.json({ product: products[idx] });
});

app.delete("/api/admin/products/:id", adminAuth, (req, res) => {
  const products = readProducts();
  const next = products.filter(p => p.id !== req.params.id);
  if (next.length === products.length) return res.status(404).json({ error: "Product not found" });
  writeProducts(next);
  res.json({ ok: true });
});

// 3) Пользователи: список и удаление
app.get("/api/admin/users", adminAuth, (req, res) => {
  const users = readUsers().map(toPublicUser);
  res.json({ users });
});

app.delete("/api/admin/users/:id", adminAuth, (req, res) => {
  const users = readUsers();
  const next = users.filter(u => u.id !== req.params.id);
  if (next.length === users.length) return res.status(404).json({ error: "User not found" });
  writeUsers(next);
  res.json({ ok: true });
});

// ---------- Старт ----------
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
