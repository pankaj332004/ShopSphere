import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiCheck, FiShoppingCart } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage, getImageUrl } from "../api/axios";
import { useAuth, useCart, useToast } from "../context/hooks";

export default function ProductDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { showToast } = useToast();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedImage, setSelectedImage] = useState(0);
  const [selectedColor, setSelectedColor] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadProduct() {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/products/${id}`);
        if (!active) return;
        const prod = res.data?.data?.product;
        setProduct(prod);
        setSelectedImage(0);

        const firstInStock =
          prod?.variants?.find((v) => v.stock > 0) || prod?.variants?.[0];
        if (firstInStock) {
          setSelectedColor(firstInStock.color);
          setSelectedSize(firstInStock.size);
        }
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load product"));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadProduct();
    return () => {
      active = false;
    };
  }, [id]);

  const colors = useMemo(() => {
    if (!product?.variants) return [];
    const seen = new Set();
    const list = [];
    for (const v of product.variants) {
      const key = v.color.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(v.color);
      }
    }
    return list;
  }, [product]);

  const sizesForColor = useMemo(() => {
    if (!product?.variants) return [];
    return product.variants.filter(
      (v) => v.color.trim().toLowerCase() === selectedColor.trim().toLowerCase()
    );
  }, [product, selectedColor]);

  const activeVariant = useMemo(() => {
    return sizesForColor.find((v) => v.size === selectedSize) || null;
  }, [sizesForColor, selectedSize]);

  const handleSelectColor = (color) => {
    setSelectedColor(color);
    const matching = (product?.variants || []).filter(
      (v) => v.color.trim().toLowerCase() === color.trim().toLowerCase()
    );
    const keepSize = matching.find((v) => v.size === selectedSize);
    if (!keepSize && matching.length > 0) {
      const firstAvail = matching.find((v) => v.stock > 0) || matching[0];
      setSelectedSize(firstAvail.size);
    }
    setQuantity(1);
  };

  const handleAddToCart = async () => {
    if (!user) {
      showToast("Please login to add items to your cart", "error");
      navigate("/login", { state: { from: `/product/${id}` } });
      return;
    }

    if (!activeVariant || activeVariant.stock < 1) {
      showToast("Please select an in-stock variant", "error");
      return;
    }

    setAdding(true);
    try {
      await addToCart({
        productId: product._id,
        size: activeVariant.size,
        color: activeVariant.color,
        quantity,
      });
      showToast("Added to cart!", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to add to cart"), "error");
    } finally {
      setAdding(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <div className="card"><div className="card-body">Loading product details...</div></div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="container page-section">
        <div className="alert alert-error">{error || "Product not found"}</div>
        <Link to="/products" className="btn btn-outline">
          <FiArrowLeft />
          Back to Catalog
        </Link>
      </div>
    );
  }

  const effectivePrice = product.discountPrice ?? product.price;
  const hasDiscount =
    product.discountPrice !== null &&
    product.discountPrice !== undefined &&
    product.discountPrice < product.price;

  return (
    <div className="container page-section">
      <div style={{ marginBottom: "20px" }}>
        <Link to="/products" className="btn btn-outline btn-sm">
          <FiArrowLeft />
          Back to Shop
        </Link>
      </div>

      <div className="product-detail-layout">
        <div>
          <div className="gallery-main">
            {product.images?.[selectedImage] ? (
              <img src={getImageUrl(product.images[selectedImage])} alt={product.name} />
            ) : (
              <div style={{ display: "grid", placeItems: "center", height: "100%", color: "var(--text-muted)" }}>
                No image available
              </div>
            )}
          </div>

          {product.images?.length > 1 && (
            <div className="gallery-thumbs">
              {product.images.map((img, idx) => (
                <button
                  key={img}
                  type="button"
                  className={`gallery-thumb-btn ${idx === selectedImage ? "active" : ""}`}
                  onClick={() => setSelectedImage(idx)}
                >
                  <img src={getImageUrl(img)} alt={`${product.name} view ${idx + 1}`} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-body">
            <span className="product-category-label">
              {product.category?.name || "Collection"}
            </span>
            <h1 style={{ margin: "6px 0 8px", fontSize: "1.9rem", lineHeight: 1.2 }}>
              {product.name}
            </h1>
            {product.seller?.username && (
              <p style={{ margin: "0 0 14px", fontSize: "0.88rem", color: "var(--text-muted)" }}>
                Sold by <strong>{product.seller.username}</strong>
              </p>
            )}

            <div className="price-row" style={{ marginBottom: "18px", paddingTop: 0 }}>
              <span className="price-current" style={{ fontSize: "1.6rem" }}>
                {formatCurrency(effectivePrice)}
              </span>
              {hasDiscount && (
                <span className="price-original" style={{ fontSize: "1.05rem" }}>
                  {formatCurrency(product.price)}
                </span>
              )}
            </div>

            <p style={{ margin: "0 0 22px", color: "var(--text-muted)", whiteSpace: "pre-line" }}>
              {product.description}
            </p>

            <div className="form-group">
              <span className="form-label">Color: {selectedColor}</span>
              <div className="chip-group">
                {colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`chip-btn ${
                      color.trim().toLowerCase() === selectedColor.trim().toLowerCase()
                        ? "active"
                        : ""
                    }`}
                    onClick={() => handleSelectColor(color)}
                  >
                    {color}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <span className="form-label">Size</span>
              <div className="chip-group">
                {sizesForColor.map((variant) => (
                  <button
                    key={variant._id || variant.size}
                    type="button"
                    disabled={variant.stock <= 0}
                    className={`chip-btn ${selectedSize === variant.size ? "active" : ""}`}
                    onClick={() => {
                      setSelectedSize(variant.size);
                      setQuantity(1);
                    }}
                  >
                    {variant.size}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginBottom: "18px", fontSize: "0.9rem" }}>
              {activeVariant ? (
                activeVariant.stock > 0 ? (
                  <span style={{ color: "var(--success)", fontWeight: 600 }}>
                    <FiCheck style={{ verticalAlign: "-2px", marginRight: "4px" }} />
                    {activeVariant.stock} units available
                    {activeVariant.sku ? ` · SKU: ${activeVariant.sku}` : ""}
                  </span>
                ) : (
                  <span style={{ color: "var(--danger)", fontWeight: 600 }}>
                    Out of stock for this variant
                  </span>
                )
              ) : (
                <span style={{ color: "var(--text-muted)" }}>Select a size and color</span>
              )}
            </div>

            <div style={{ display: "flex", gap: "12px", alignItems: "center", flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: "transparent" }}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                >
                  -
                </button>
                <span style={{ padding: "0 12px", fontWeight: 600 }}>{quantity}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: "transparent" }}
                  onClick={() =>
                    setQuantity((q) =>
                      Math.min(activeVariant?.stock || 1, q + 1)
                    )
                  }
                  disabled={!activeVariant || quantity >= activeVariant.stock}
                >
                  +
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1, minWidth: "200px" }}
                onClick={handleAddToCart}
                disabled={adding || !activeVariant || activeVariant.stock < 1}
              >
                <FiShoppingCart />
                {adding ? "Adding..." : "Add to Cart"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
