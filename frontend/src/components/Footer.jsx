import { Link } from "react-router-dom";

export default function Footer() {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div>
          <strong style={{ color: "var(--text)" }}>ShopSphere</strong> — Curated apparel & multi-seller marketplace.
        </div>
        <div style={{ display: "flex", gap: "18px" }}>
          <Link to="/">Home</Link>
          <Link to="/products">Catalog</Link>
          <Link to="/cart">Cart</Link>
          <Link to="/orders">Orders</Link>
        </div>
      </div>
    </footer>
  );
}
