import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiArrowRight, FiShoppingBag, FiTrash2 } from "react-icons/fi";
import { formatCurrency, getErrorMessage, getImageUrl } from "../api/axios";
import { useAuth, useCart, useToast } from "../context/hooks";

export default function Cart() {
  const { user } = useAuth();
  const {
    cartItems,
    cartCount,
    cartSubtotal,
    cartLoading,
    updateQuantity,
    removeItem,
    clearCart,
  } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [busyItemId, setBusyItemId] = useState(null);
  const [clearing, setClearing] = useState(false);

  if (!user) {
    return (
      <div className="container page-section">
        <div className="empty-state">
          <h2 style={{ marginTop: 0 }}>Sign in to view your cart</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
            Your cart is saved to your account across sessions.
          </p>
          <Link to="/login" state={{ from: "/cart" }} className="btn btn-primary">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const handleQtyChange = async (itemId, nextQty) => {
    setBusyItemId(itemId);
    try {
      await updateQuantity(itemId, nextQty);
      if (nextQty === 0) {
        showToast("Item removed from cart", "success");
      }
    } catch (err) {
      showToast(getErrorMessage(err, "Could not update quantity"), "error");
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemove = async (itemId) => {
    setBusyItemId(itemId);
    try {
      await removeItem(itemId);
      showToast("Item removed", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to remove item"), "error");
    } finally {
      setBusyItemId(null);
    }
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      await clearCart();
      showToast("Cart cleared", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to clear cart"), "error");
    } finally {
      setClearing(false);
    }
  };

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Shopping Cart</h1>
          <p className="section-subtitle">
            {cartCount} {cartCount === 1 ? "item" : "items"} in your bag
          </p>
        </div>

        {cartItems.length > 0 && (
          <button
            type="button"
            className="btn btn-outline btn-sm"
            onClick={handleClear}
            disabled={clearing}
          >
            <FiTrash2 />
            {clearing ? "Clearing..." : "Clear Cart"}
          </button>
        )}
      </div>

      {cartLoading ? (
        <div className="card"><div className="card-body">Loading cart...</div></div>
      ) : cartItems.length === 0 ? (
        <div className="empty-state">
          <FiShoppingBag size={36} style={{ color: "var(--text-muted)", marginBottom: "10px" }} />
          <h2 style={{ marginTop: 0 }}>Your cart is empty</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
            Browse the catalog to find your next favorite pieces.
          </p>
          <Link to="/products" className="btn btn-primary">
            Explore Products
          </Link>
        </div>
      ) : (
        <div className="two-col-layout">
          <div className="card">
            <div className="card-body" style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              {cartItems.map((item) => {
                const product = item.product || {};
                const unitPrice = product.discountPrice ?? product.price ?? item.price ?? 0;
                const variant = (product.variants || []).find(
                  (v) =>
                    v.size === item.size &&
                    v.color?.trim().toLowerCase() === item.color?.trim().toLowerCase()
                );
                const maxStock = variant?.stock ?? item.quantity;
                const isBusy = busyItemId === item._id;

                return (
                  <div
                    key={item._id}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "88px 1fr auto",
                      gap: "16px",
                      alignItems: "center",
                      paddingBottom: "18px",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <Link
                      to={`/product/${product._id}`}
                      style={{
                        width: "88px",
                        height: "88px",
                        borderRadius: "var(--radius-sm)",
                        overflow: "hidden",
                        background: "var(--surface-muted)",
                      }}
                    >
                      {product.images?.[0] ? (
                        <img
                          src={getImageUrl(product.images[0])}
                          alt={product.name}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : null}
                    </Link>

                    <div>
                      <Link
                        to={`/product/${product._id}`}
                        style={{ fontWeight: 700, fontSize: "1.02rem" }}
                      >
                        {product.name || "Product"}
                      </Link>
                      <div style={{ fontSize: "0.86rem", color: "var(--text-muted)", margin: "4px 0" }}>
                        Size: <strong>{item.size}</strong> · Color: <strong>{item.color}</strong>
                      </div>
                      <div style={{ fontWeight: 600 }}>{formatCurrency(unitPrice)} each</div>
                    </div>

                    <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "10px" }}>
                      <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>
                        {formatCurrency(unitPrice * item.quantity)}
                      </div>

                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <div style={{ display: "flex", alignItems: "center", border: "1px solid var(--border)", borderRadius: "var(--radius-sm)" }}>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: "transparent" }}
                            disabled={isBusy}
                            onClick={() => handleQtyChange(item._id, item.quantity - 1)}
                          >
                            -
                          </button>
                          <span style={{ padding: "0 10px", fontWeight: 600 }}>{item.quantity}</span>
                          <button
                            type="button"
                            className="btn btn-sm"
                            style={{ background: "transparent" }}
                            disabled={isBusy || item.quantity >= maxStock}
                            onClick={() => handleQtyChange(item._id, item.quantity + 1)}
                          >
                            +
                          </button>
                        </div>

                        <button
                          type="button"
                          className="btn btn-outline btn-sm"
                          style={{ color: "var(--danger)" }}
                          disabled={isBusy}
                          onClick={() => handleRemove(item._id)}
                          aria-label="Remove item"
                        >
                          <FiTrash2 />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <aside className="card">
            <div className="card-body">
              <h2 style={{ margin: "0 0 16px", fontSize: "1.2rem" }}>Order Summary</h2>

              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "10px", color: "var(--text-muted)" }}>
                <span>Items ({cartCount})</span>
                <span>{formatCurrency(cartSubtotal)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "16px", color: "var(--text-muted)" }}>
                <span>Shipping</span>
                <span>Free</span>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  paddingTop: "14px",
                  borderTop: "1px solid var(--border)",
                  fontSize: "1.15rem",
                  fontWeight: 700,
                  marginBottom: "20px",
                }}
              >
                <span>Subtotal</span>
                <span>{formatCurrency(cartSubtotal)}</span>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                style={{ width: "100%" }}
                onClick={() => navigate("/checkout")}
              >
                Proceed to Checkout
                <FiArrowRight />
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
