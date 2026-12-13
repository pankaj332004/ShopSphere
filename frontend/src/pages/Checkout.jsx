import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { FiCheckCircle } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage } from "../api/axios";
import { useCart, useToast } from "../context/hooks";

export default function Checkout() {
  const { cartItems, cartCount, cartSubtotal, refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [shippingAddress, setShippingAddress] = useState({
    fullName: "",
    phone: "",
    address: "",
    city: "",
    state: "",
    country: "India",
    postalCode: "",
  });
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [error, setError] = useState("");
  const [placing, setPlacing] = useState(false);

  const handleField = (field) => (e) => {
    setShippingAddress((prev) => ({ ...prev, [field]: e.target.value }));
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    setError("");
    setPlacing(true);

    try {
      const res = await api.post("/orders", {
        shippingAddress,
        paymentMethod,
      });
      await refreshCart();
      const createdOrders = res.data?.data?.orders || [];
      showToast(
        createdOrders.length > 1
          ? `Placed ${createdOrders.length} seller orders successfully!`
          : "Order placed successfully!",
        "success"
      );
      navigate("/orders");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to place order"));
    } finally {
      setPlacing(false);
    }
  };

  if (cartItems.length === 0) {
    return (
      <div className="container page-section">
        <div className="empty-state">
          <h2 style={{ marginTop: 0 }}>Your cart is empty</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
            Add products to your cart before checking out.
          </p>
          <Link to="/products" className="btn btn-primary">
            Browse Products
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Checkout</h1>
          <p className="section-subtitle">
            Items from multiple sellers are automatically split into trackable seller orders.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="two-col-layout">
        <form className="card" onSubmit={handlePlaceOrder}>
          <div className="card-body">
            <h2 style={{ margin: "0 0 18px", fontSize: "1.2rem" }}>Shipping Address</h2>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="ship-name">Full Name</label>
                <input
                  id="ship-name"
                  type="text"
                  className="form-control"
                  value={shippingAddress.fullName}
                  onChange={handleField("fullName")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ship-phone">Phone Number</label>
                <input
                  id="ship-phone"
                  type="tel"
                  className="form-control"
                  value={shippingAddress.phone}
                  onChange={handleField("phone")}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="ship-address">Street Address</label>
              <input
                id="ship-address"
                type="text"
                className="form-control"
                value={shippingAddress.address}
                onChange={handleField("address")}
                required
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="ship-city">City</label>
                <input
                  id="ship-city"
                  type="text"
                  className="form-control"
                  value={shippingAddress.city}
                  onChange={handleField("city")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ship-state">State</label>
                <input
                  id="ship-state"
                  type="text"
                  className="form-control"
                  value={shippingAddress.state}
                  onChange={handleField("state")}
                  required
                />
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="ship-country">Country</label>
                <input
                  id="ship-country"
                  type="text"
                  className="form-control"
                  value={shippingAddress.country}
                  onChange={handleField("country")}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="ship-postal">Postal Code</label>
                <input
                  id="ship-postal"
                  type="text"
                  className="form-control"
                  value={shippingAddress.postalCode}
                  onChange={handleField("postalCode")}
                  required
                />
              </div>
            </div>

            <h2 style={{ margin: "22px 0 12px", fontSize: "1.2rem" }}>Payment Method</h2>
            <div className="chip-group" style={{ marginBottom: "22px" }}>
              <button
                type="button"
                className={`chip-btn ${paymentMethod === "COD" ? "active" : ""}`}
                onClick={() => setPaymentMethod("COD")}
              >
                Cash on Delivery (COD)
              </button>
              <button
                type="button"
                className={`chip-btn ${paymentMethod === "ONLINE" ? "active" : ""}`}
                onClick={() => setPaymentMethod("ONLINE")}
              >
                Online Payment
              </button>
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={placing}
            >
              <FiCheckCircle />
              {placing ? "Placing Order..." : `Place Order (${formatCurrency(cartSubtotal)})`}
            </button>
          </div>
        </form>

        <aside className="card">
          <div className="card-body">
            <h2 style={{ margin: "0 0 16px", fontSize: "1.2rem" }}>
              Order Review ({cartCount} {cartCount === 1 ? "item" : "items"})
            </h2>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginBottom: "18px" }}>
              {cartItems.map((item) => {
                const product = item.product || {};
                const unitPrice = product.discountPrice ?? product.price ?? item.price ?? 0;

                return (
                  <div
                    key={item._id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      gap: "12px",
                      fontSize: "0.92rem",
                      paddingBottom: "10px",
                      borderBottom: "1px solid var(--border)",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{product.name || "Product"}</div>
                      <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                        {item.size} · {item.color} × {item.quantity}
                      </div>
                    </div>
                    <div style={{ fontWeight: 600 }}>
                      {formatCurrency(unitPrice * item.quantity)}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", fontSize: "1.15rem", fontWeight: 700 }}>
              <span>Total</span>
              <span>{formatCurrency(cartSubtotal)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
