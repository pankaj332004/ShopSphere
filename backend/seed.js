// seed.js — Seeds categories & products from DummyJSON, FakeStoreAPI, ReactBD, and Kolzsticks
require("dotenv").config();

const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const connectDB = require("./config/db");
const User = require("./models/models.user");
const Category = require("./models/models.category");
const Product = require("./models/models.product");

const DUMMYJSON_URL = "https://dummyjson.com/products?limit=0";
const FAKESTORE_URL = "https://fakestoreapi.com/products";
const REACTBD_PRODUCTS_URL = "https://fakestoreapiserver.reactbd.com/products";
const REACTBD_WALMART_URL = "https://fakestoreapiserver.reactbd.com/walmart";
const KOLZSTICKS_URL =
  "https://kolzsticks.github.io/Free-Ecommerce-Products-Api/main/products.json";
const PLATZI_URL = "https://api.escuelajs.co/api/v1/products?offset=0&limit=50";

const USD_TO_INR = 85;
const DEFAULT_SIZES = ["S", "M", "L", "XL"];
const DEFAULT_COLORS = ["Black", "Navy", "Stone", "Olive"];

function toSlug(str) {
  return String(str || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

function toTitleCase(slugOrName) {
  return String(slugOrName || "")
    .replace(/[-_]+/g, " ")
    .replace(/(^|\s)\S/g, (c) => c.toUpperCase())
    .trim()
    .slice(0, 50);
}

function mapReactBdCategory(rawCategory) {
  const key = String(rawCategory || "").trim().toLowerCase();
  if (key === "men") return "Men's Apparel";
  if (key === "women") return "Women's Apparel";
  if (key === "kids") return "Kids' Apparel";
  return toTitleCase(rawCategory);
}

function buildVariants(baseStock = 15, skuPrefix = "PRD") {
  const safeStock = Math.max(1, Number.parseInt(baseStock, 10) || 12);
  const variants = [];

  for (let i = 0; i < 2; i += 1) {
    const color = DEFAULT_COLORS[i];
    for (const size of DEFAULT_SIZES) {
      variants.push({
        size,
        color,
        stock: safeStock,
        sku: `${skuPrefix}-${color.slice(0, 3).toUpperCase()}-${size}`.slice(0, 24),
      });
    }
  }

  return variants;
}

function cleanImageUrls(rawImages) {
  if (!Array.isArray(rawImages)) return [];
  const urls = [];
  for (const entry of rawImages) {
    if (typeof entry !== "string") continue;
    const cleaned = entry.replace(/^[\["']+|[\]"']+$/g, "").trim();
    if (cleaned.startsWith("http://") || cleaned.startsWith("https://")) {
      urls.push(cleaned);
    }
  }
  return [...new Set(urls)].slice(0, 5);
}

function normalizePriceAndDiscount(rawPrice, rawOldPrice, discountPercentage) {
  const numericPrice = Number(rawPrice) || 10;
  const numericOld = Number(rawOldPrice);

  if (Number.isFinite(numericOld) && numericOld > numericPrice) {
    const regularInr = Math.max(99, Math.round(numericOld * USD_TO_INR));
    const discountInr = Math.max(49, Math.round(numericPrice * USD_TO_INR));
    return {
      price: regularInr,
      discountPrice: discountInr < regularInr ? discountInr : null,
    };
  }

  const priceInr = Math.max(99, Math.round(numericPrice * USD_TO_INR));
  const discountPct = Number(discountPercentage) || 0;
  let discountPrice =
    discountPct >= 5
      ? Math.round(priceInr * (1 - Math.min(discountPct, 60) / 100))
      : null;

  if (discountPrice !== null && (discountPrice <= 0 || discountPrice >= priceInr)) {
    discountPrice = null;
  }

  return { price: priceInr, discountPrice };
}

async function fetchJsonWithTimeout(url, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} from ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function safeFetchList(label, url, extractor) {
  try {
    const payload = await fetchJsonWithTimeout(url, 12000);
    const items = extractor(payload);
    console.log(`${label}: fetched ${items.length} raw items`);
    return items;
  } catch (err) {
    console.warn(`Skipping ${label} (${err.cause?.code || err.message})`);
    return [];
  }
}

async function fetchExternalCatalog() {
  const normalizedProducts = [];

  const [djItems, fsItems, rbdApparelItems, rbdWalmartItems, kolzItems, plItems] =
    await Promise.all([
      safeFetchList("DummyJSON", DUMMYJSON_URL, (d) =>
        Array.isArray(d?.products) ? d.products : []
      ),
      safeFetchList("FakeStoreAPI", FAKESTORE_URL, (d) =>
        Array.isArray(d) ? d : []
      ),
      safeFetchList("ReactBD Apparel", REACTBD_PRODUCTS_URL, (d) =>
        Array.isArray(d) ? d : []
      ),
      safeFetchList("ReactBD Walmart", REACTBD_WALMART_URL, (d) =>
        Array.isArray(d) ? d : []
      ),
      safeFetchList("Kolzsticks", KOLZSTICKS_URL, (d) =>
        Array.isArray(d) ? d : []
      ),
      safeFetchList("Platzi", PLATZI_URL, (d) =>
        Array.isArray(d) ? d : []
      ),
    ]);

  // 1. DummyJSON Products
  for (const item of djItems) {
    const images = cleanImageUrls(item.images);
    if (images.length === 0) continue;

    const categorySlug = toSlug(item.category);
    const categoryName = toTitleCase(item.category);
    if (!categorySlug || categoryName.length < 2) continue;

    const { price, discountPrice } = normalizePriceAndDiscount(
      item.price,
      null,
      item.discountPercentage
    );

    normalizedProducts.push({
      name: String(item.title || "").trim().slice(0, 150),
      description: String(item.description || item.title || "Quality product")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(item.stock, `DJ${item.id}`),
    });
  }

  // 2. FakeStoreAPI Products
  for (const item of fsItems) {
    const images = cleanImageUrls([item.image]);
    if (images.length === 0) continue;

    const categorySlug = toSlug(item.category);
    const categoryName = toTitleCase(item.category);
    if (!categorySlug || categoryName.length < 2) continue;

    const { price, discountPrice } = normalizePriceAndDiscount(
      item.price,
      null,
      15
    );

    normalizedProducts.push({
      name: String(item.title || "").trim().slice(0, 150),
      description: String(item.description || item.title || "Quality product")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(20, `FS${item.id}`),
    });
  }

  // 3. ReactBD Apparel (men, women, kids)
  for (const item of rbdApparelItems) {
    const images = cleanImageUrls([item.image]);
    if (images.length === 0) continue;

    const categoryName = mapReactBdCategory(item.category);
    const categorySlug = toSlug(categoryName);
    if (!categorySlug || categoryName.length < 2) continue;

    const { price, discountPrice } = normalizePriceAndDiscount(
      item.price,
      item.oldPrice,
      0
    );

    normalizedProducts.push({
      name: String(item.title || "").trim().slice(0, 150),
      description: String(item.description || item.title || "Apparel item")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(18, `RBD${item._id}`),
    });
  }

  // 4. ReactBD Walmart
  for (const item of rbdWalmartItems) {
    const images = cleanImageUrls([item.image]);
    if (images.length === 0) continue;

    const categoryName = toTitleCase(item.category);
    const categorySlug = toSlug(categoryName);
    if (!categorySlug || categoryName.length < 2) continue;

    const { price, discountPrice } = normalizePriceAndDiscount(
      item.price,
      item.oldPrice,
      0
    );

    normalizedProducts.push({
      name: String(item.title || "").trim().slice(0, 150),
      description: String(item.des || item.description || item.title || "Quality item")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(16, `WMT${item._id}`),
    });
  }

  // 5. Kolzsticks Products
  for (const item of kolzItems) {
    const images = cleanImageUrls([item.image]);
    if (images.length === 0) continue;

    const categoryName = toTitleCase(item.category);
    const categorySlug = toSlug(categoryName);
    if (!categorySlug || categoryName.length < 2) continue;

    const usdPrice = (Number(item.priceCents) || 1000) / 100;
    const { price, discountPrice } = normalizePriceAndDiscount(usdPrice, null, 10);

    normalizedProducts.push({
      name: String(item.name || "").trim().slice(0, 150),
      description: String(item.description || item.name || "Quality item")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(22, `KLZ${item.id}`),
    });
  }

  // 6. Optional Platzi Products
  for (const item of plItems) {
    const images = cleanImageUrls(item.images);
    if (images.length === 0) continue;

    const categoryName = toTitleCase(item.category?.name || "General");
    const categorySlug = toSlug(categoryName);
    if (!categorySlug || categoryName.length < 2) continue;

    const { price, discountPrice } = normalizePriceAndDiscount(
      item.price,
      null,
      0
    );

    normalizedProducts.push({
      name: String(item.title || "").trim().slice(0, 150),
      description: String(item.description || item.title || "Quality item")
        .trim()
        .slice(0, 2000),
      price,
      discountPrice,
      categoryName,
      categorySlug,
      images,
      variants: buildVariants(15, `PLZ${item.id}`),
    });
  }

  return normalizedProducts;
}

async function upsertUser({ username, email, password, role }) {
  let user = await User.findOne({ $or: [{ email }, { username }] });
  if (!user) {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);
    user = await User.create({
      username,
      email,
      password: hashedPassword,
      role,
    });
  }
  return user;
}

async function seed() {
  const shouldReset = process.argv.includes("--reset");
  await connectDB();

  try {
    const seller = await upsertUser({
      username: "urbanloom",
      email: "seller@shopsphere.local",
      password: "Seller@123",
      role: "seller",
    });

    await upsertUser({
      username: "admin",
      email: "admin@shopsphere.local",
      password: "Admin@123",
      role: "admin",
    });

    if (shouldReset) {
      await Product.deleteMany({});
      await Category.deleteMany({});
      console.log("Cleared existing categories and products (--reset).");
    }

    const catalog = await fetchExternalCatalog();
    if (catalog.length === 0) {
      throw new Error("No products fetched from external APIs.");
    }

    const categoryInfoMap = new Map();
    for (const prod of catalog) {
      if (!categoryInfoMap.has(prod.categorySlug)) {
        categoryInfoMap.set(prod.categorySlug, {
          name: prod.categoryName,
          slug: prod.categorySlug,
          description: `Curated ${prod.categoryName} collection`,
          image: prod.images[0] || "",
        });
      }
    }

    const categoryDocMap = new Map();
    for (const [slug, catData] of categoryInfoMap.entries()) {
      const category = await Category.findOneAndUpdate(
        { $or: [{ slug }, { name: catData.name }] },
        {
          $set: {
            name: catData.name,
            slug: catData.slug,
            description: catData.description,
            image: catData.image,
            isActive: true,
          },
        },
        { upsert: true, returnDocument: "after", runValidators: true }
      );
      categoryDocMap.set(slug, category);
    }

    let createdCount = 0;
    let updatedCount = 0;

    for (const prodData of catalog) {
      const category = categoryDocMap.get(prodData.categorySlug);
      if (!category || !prodData.name) continue;

      const existing = await Product.findOne({
        name: prodData.name,
        seller: seller._id,
      });

      if (existing) {
        existing.description = prodData.description;
        existing.price = prodData.price;
        existing.discountPrice = prodData.discountPrice;
        existing.category = category._id;
        // Preserve multi-image galleries over single-image duplicates
        if (prodData.images.length >= existing.images.length) {
          existing.images = prodData.images;
        }
        existing.variants = prodData.variants;
        existing.isActive = true;
        await existing.save();
        updatedCount += 1;
      } else {
        await Product.create({
          seller: seller._id,
          name: prodData.name,
          description: prodData.description,
          price: prodData.price,
          discountPrice: prodData.discountPrice,
          category: category._id,
          images: prodData.images,
          variants: prodData.variants,
          isActive: true,
        });
        createdCount += 1;
      }
    }

    console.log(
      `Seed completed: ${categoryDocMap.size} categories, ${createdCount} products created, ${updatedCount} products updated.`
    );
  } finally {
    await mongoose.disconnect();
  }
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
