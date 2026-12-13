import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowRight, FiShoppingBag } from "react-icons/fi";
import api, { getErrorMessage, getImageUrl } from "../api/axios";
import ProductCard from "../components/ProductCard";

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadStorefront() {
      try {
        const [catRes, prodRes] = await Promise.all([
          api.get("/categories"),
          api.get("/products"),
        ]);

        if (!active) return;
        setCategories(catRes.data?.data || []);
        setProducts(prodRes.data?.data?.products || []);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load storefront data"));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadStorefront();
    return () => {
      active = false;
    };
  }, []);

  const featuredProducts = products.slice(0, 8);

  return (
    <div className="container">
      <section className="hero-banner">
        <div>
          <span className="hero-eyebrow">New Season Collection</span>
          <h1 className="hero-title">Everyday essentials crafted by independent sellers.</h1>
          <p className="hero-subtitle">
            Explore curated apparel with transparent variant stock, multi-seller cart checkout, and real-time order tracking.
          </p>
          <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
            <Link to="/products" className="btn btn-accent">
              <FiShoppingBag />
              Shop All Products
            </Link>
            <Link to="/register" className="btn btn-outline" style={{ background: "rgba(255,255,255,0.08)", color: "#fff", borderColor: "rgba(255,255,255,0.28)" }}>
              Become a Seller
              <FiArrowRight />
            </Link>
          </div>
        </div>

        <div className="hero-stats">
          <div className="hero-stat-card">
            <strong>{products.length}</strong>
            <span>Active Products</span>
          </div>
          <div className="hero-stat-card">
            <strong>{categories.length}</strong>
            <span>Curated Categories</span>
          </div>
          <div className="hero-stat-card">
            <strong>COD & Online</strong>
            <span>Flexible Checkout</span>
          </div>
          <div className="hero-stat-card">
            <strong>Live Stock</strong>
            <span>Size & Color Variants</span>
          </div>
        </div>
      </section>

      <section className="page-section" style={{ paddingBottom: "18px" }}>
        <div className="section-header">
          <div>
            <h2 className="section-title">Shop by Category</h2>
            <p className="section-subtitle">Browse collections organized by style and purpose</p>
          </div>
          <Link to="/products" className="btn btn-outline btn-sm">
            View Full Catalog
          </Link>
        </div>

        {loading ? (
          <div className="card"><div className="card-body">Loading categories...</div></div>
        ) : categories.length === 0 ? (
          <div className="empty-state">No categories available yet.</div>
        ) : (
          <div className="category-grid">
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={`/products?category=${cat._id}`}
                className="category-card"
              >
                <div className="category-thumb">
                  {cat.image ? (
                    <img src={getImageUrl(cat.image)} alt={cat.name} />
                  ) : (
                    <span style={{ color: "var(--text-muted)", fontWeight: 600 }}>
                      {cat.name}
                    </span>
                  )}
                </div>
                <div className="category-info">
                  <h3>{cat.name}</h3>
                  {cat.description && (
                    <p style={{ margin: "4px 0 0", fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      {cat.description}
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="page-section">
        <div className="section-header">
          <div>
            <h2 className="section-title">Latest Arrivals</h2>
            <p className="section-subtitle">Freshly added pieces from verified sellers</p>
          </div>
          <Link to="/products" className="btn btn-outline btn-sm">
            Explore All
            <FiArrowRight />
          </Link>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {loading ? (
          <div className="card"><div className="card-body">Loading products...</div></div>
        ) : featuredProducts.length === 0 ? (
          <div className="empty-state">
            <p style={{ marginBottom: "14px", color: "var(--text-muted)" }}>
              No products have been published yet.
            </p>
            <Link to="/products" className="btn btn-primary btn-sm">
              Refresh Catalog
            </Link>
          </div>
        ) : (
          <div className="product-grid">
            {featuredProducts.map((product) => (
              <ProductCard key={product._id} product={product} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
