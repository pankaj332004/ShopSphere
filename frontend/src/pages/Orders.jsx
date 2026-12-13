import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiEye, FiXCircle } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage } from "../api/axios";
import OrderStatusBadge from "../components/OrderStatusBadge";
import { useToast } from "../context/hooks";

export default function Orders() {
  const { showToast } = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [cancellingId, setCancellingId] = useState(null);

  useEffect(() => {
    let active = true;

    async function fetchOrders() {
      try {
        const res = await api.get("/orders/my-orders");
        if (!active) return;
        setOrders(res.data?.data || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to fetch orders"));
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchOrders();
    return () => {
      active = false;
    };
  }, []);

  const handleCancelOrder = async (orderId) => {
    setCancellingId(orderId);
    try {
      const res = await api.put(`/orders/${orderId}/cancel`);
      const updated = res.data?.data;
      setOrders((prev) =>
        prev.map((order) => (order._id === orderId ? { ...order, status: updated?.status || "CANCELLED" } : order))
      );
      showToast("Order cancelled and stock restored", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Could not cancel order"), "error");
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>My Orders</h1>
          <p className="section-subtitle">Track deliveries and manage placed orders</p>
        </div>
        <Link to="/products" className="btn btn-outline btn-sm">
          Continue Shopping
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card"><div className="card-body">Loading your orders...</div></div>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <h2 style={{ marginTop: 0 }}>No orders yet</h2>
          <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
            Once you place an order, it will appear here with live fulfillment updates.
          </p>
          <Link to="/products" className="btn btn-primary">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
          {orders.map((order) => (
            <div key={order._id} className="card">
              <div className="card-body">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px", marginBottom: "14px" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>
                      {order.orderNumber}
                    </div>
                    <div style={{ fontSize: "0.84rem", color: "var(--text-muted)" }}>
                      Placed {new Date(order.createdAt).toLocaleString()}
                      {order.seller?.username ? ` · Seller: ${order.seller.username}` : ""}
                      {` · ${order.paymentMethod} (${order.paymentStatus})`}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                    <OrderStatusBadge status={order.status} />
                    <span style={{ fontWeight: 700, fontSize: "1.08rem" }}>
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                </div>

                <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginBottom: "14px" }}>
                  {(order.items || []).map((item) => (
                    <div
                      key={item._id || `${item.product}-${item.size}-${item.color}`}
                      style={{
                        padding: "8px 12px",
                        borderRadius: "var(--radius-sm)",
                        background: "var(--surface-muted)",
                        fontSize: "0.86rem",
                      }}
                    >
                      <strong>{item.name}</strong> ({item.size}, {item.color}) × {item.quantity} — {formatCurrency(item.price)}
                    </div>
                  ))}
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
                  <Link to={`/orders/${order._id}`} className="btn btn-outline btn-sm">
                    <FiEye />
                    View Details
                  </Link>

                  {order.status === "PLACED" && (
                    <button
                      type="button"
                      className="btn btn-danger btn-sm"
                      disabled={cancellingId === order._id}
                      onClick={() => handleCancelOrder(order._id)}
                    >
                      <FiXCircle />
                      {cancellingId === order._id ? "Cancelling..." : "Cancel Order"}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
