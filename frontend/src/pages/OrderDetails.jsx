import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { FiArrowLeft, FiXCircle } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage, getImageUrl } from "../api/axios";
import OrderStatusBadge from "../components/OrderStatusBadge";
import { useAuth, useToast } from "../context/hooks";

export default function OrderDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchOrder() {
      setLoading(true);
      setError("");
      try {
        const res = await api.get(`/orders/${id}`);
        if (!active) return;
        setOrder(res.data?.data || null);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load order details"));
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchOrder();
    return () => {
      active = false;
    };
  }, [id]);

  const handleCancel = async () => {
    setCancelling(true);
    try {
      const res = await api.put(`/orders/${id}/cancel`);
      setOrder((prev) => ({
        ...prev,
        status: res.data?.data?.status || "CANCELLED",
        paymentStatus: res.data?.data?.paymentStatus || prev.paymentStatus,
      }));
      showToast("Order cancelled and stock restored", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not cancel order"), "error");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <div className="card"><div className="card-body">Loading order details...</div></div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container page-section">
        <div className="alert alert-error">{error || "Order not found"}</div>
        <Link to="/orders" className="btn btn-outline">
          <FiArrowLeft />
          Back to Orders
        </Link>
      </div>
    );
  }

  const isBuyer = order.user?._id === user?._id || order.user === user?._id;

  return (
    <div className="container page-section">
      <div style={{ marginBottom: "18px" }}>
        <Link to="/orders" className="btn btn-outline btn-sm">
          <FiArrowLeft />
          Back to My Orders
        </Link>
      </div>

      <div className="card" style={{ marginBottom: "20px" }}>
        <div className="card-body">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
            <div>
              <h1 style={{ margin: 0, fontSize: "1.6rem" }}>{order.orderNumber}</h1>
              <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                Checkout Group: {order.checkoutGroupId} · Placed {new Date(order.createdAt).toLocaleString()}
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <OrderStatusBadge status={order.status} />
              {isBuyer && order.status === "PLACED" && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={handleCancel}
                  disabled={cancelling}
                >
                  <FiXCircle />
                  {cancelling ? "Cancelling..." : "Cancel Order"}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="two-col-layout">
        <div className="card">
          <div className="card-body">
            <h2 style={{ margin: "0 0 16px", fontSize: "1.15rem" }}>Items</h2>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              {(order.items || []).map((item) => (
                <div
                  key={item._id || `${item.product}-${item.size}-${item.color}`}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "64px 1fr auto",
                    gap: "14px",
                    alignItems: "center",
                    paddingBottom: "12px",
                    borderBottom: "1px solid var(--border)",
                  }}
                >
                  <div style={{ width: "64px", height: "64px", borderRadius: "var(--radius-sm)", overflow: "hidden", background: "var(--surface-muted)" }}>
                    {item.image ? (
                      <img src={getImageUrl(item.image)} alt={item.name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : null}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600 }}>{item.name}</div>
                    <div style={{ fontSize: "0.85rem", color: "var(--text-muted)" }}>
                      Size: {item.size} · Color: {item.color} · Qty: {item.quantity}
                    </div>
                  </div>
                  <div style={{ fontWeight: 700 }}>
                    {formatCurrency(item.price * item.quantity)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div className="card">
            <div className="card-body">
              <h2 style={{ margin: "0 0 12px", fontSize: "1.15rem" }}>Shipping Details</h2>
              <p style={{ margin: "0 0 4px", fontWeight: 600 }}>{order.shippingAddress?.fullName}</p>
              <p style={{ margin: "0 0 4px", color: "var(--text-muted)", fontSize: "0.9rem" }}>
                {order.shippingAddress?.phone}
              </p>
              <p style={{ margin: 0, color: "var(--text-muted)", fontSize: "0.9rem" }}>
                {order.shippingAddress?.address}, {order.shippingAddress?.city}, {order.shippingAddress?.state} - {order.shippingAddress?.postalCode}, {order.shippingAddress?.country}
              </p>
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <h2 style={{ margin: "0 0 12px", fontSize: "1.15rem" }}>Payment & Summary</h2>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", fontSize: "0.92rem" }}>
                <span style={{ color: "var(--text-muted)" }}>Seller</span>
                <strong>{order.seller?.username || "Seller"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px", fontSize: "0.92rem" }}>
                <span style={{ color: "var(--text-muted)" }}>Payment Method</span>
                <strong>{order.paymentMethod}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px", fontSize: "0.92rem" }}>
                <span style={{ color: "var(--text-muted)" }}>Payment Status</span>
                <strong>{order.paymentStatus}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", paddingTop: "12px", borderTop: "1px solid var(--border)", fontSize: "1.12rem", fontWeight: 700 }}>
                <span>Total</span>
                <span>{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
