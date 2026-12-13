import { Link } from "react-router-dom";
import { formatCurrency, getImageUrl } from "../api/axios";

export default function ProductCard({ product }) {
  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;
  const discountPercent = hasDiscount
    ? Math.round(((product.price - product.discountPrice) / product.price) * 100)
    : 0;

  const totalStock = (product.variants || []).reduce(
    (sum, v) => sum + (v.stock || 0),
    0
  );

  return (
    <Link to={`/product/${product._id}`} className="product-card">
      <div className="product-image-wrap">
        {product.images?.[0] ? (
          <img src={getImageUrl(product.images[0])} alt={product.name} loading="lazy" />
        ) : (
          <div style={{ display: "grid", placeItems: "center", height: "100%", color: "var(--text-muted)" }}>
            No image
          </div>
        )}
        {hasDiscount && (
          <span className="discount-badge">-{discountPercent}%</span>
        )}
      </div>

      <div className="product-card-body">
        <span className="product-category-label">
          {product.category?.name || "Featured"}
        </span>
        <h3 className="product-title">{product.name}</h3>
        <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
          {totalStock > 0 ? `${totalStock} in stock` : "Out of stock"}
          {product.seller?.username ? ` · by ${product.seller.username}` : ""}
        </div>

        <div className="price-row">
          <span className="price-current">{formatCurrency(effectivePrice)}</span>
          {hasDiscount && (
            <span className="price-original">{formatCurrency(product.price)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}
