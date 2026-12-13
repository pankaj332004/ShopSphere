import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiEdit2, FiPlus, FiTrash2 } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage, getImageUrl } from "../api/axios";
import OrderStatusBadge from "../components/OrderStatusBadge";
import { useToast } from "../context/hooks";

const NEXT_STATUS_OPTIONS = {
  PLACED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export default function SellerDashboard() {
  const { showToast } = useToast();
  const [tab, setTab] = useState("products");
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalOrders: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchSellerWorkspace() {
      try {
        const [prodRes, orderRes] = await Promise.all([
          api.get("/products/seller/mine", { signal: controller.signal }),
          api.get("/orders/seller/orders", {
            params: {
              page,
              limit: 15,
              ...(statusFilter ? { status: statusFilter } : {}),
            },
            signal: controller.signal,
          }),
        ]);
        setProducts(prodRes.data?.data?.products || []);
        setOrders(orderRes.data?.data || []);
        setPagination(
          orderRes.data?.pagination || { page: 1, limit: 15, totalOrders: 0, totalPages: 1 }
        );
        setError("");
      } catch (err) {
        if (err?.code === "ERR_CANCELED") return;
        setError(getErrorMessage(err, "Failed to load seller workspace"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchSellerWorkspace();
    return () => {
      controller.abort();
    };
  }, [statusFilter, page]);

  const handleDeleteProduct = async (productId) => {
    setBusyId(productId);
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      showToast("Product deleted", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to delete product"), "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleUpdateOrderStatus = async (orderId, nextStatus) => {
    setBusyId(orderId);
    try {
      const res = await api.put(`/orders/seller/orders/${orderId}/status`, {
        status: nextStatus,
      });
      const updated = res.data?.data;
      setOrders((prev) =>
        prev.map((o) =>
          o._id === orderId
            ? {
                ...o,
                status: updated?.status || nextStatus,
                paymentStatus: updated?.paymentStatus || o.paymentStatus,
              }
            : o
        )
      );
      showToast(`Order marked as ${nextStatus}`, "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to update order status"), "error");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Seller Hub</h1>
          <p className="section-subtitle">Manage your product catalog and fulfill incoming orders</p>
        </div>

        <Link to="/admin/add-product" className="btn btn-primary">
          <FiPlus />
          Add Product
        </Link>
      </div>

      <div className="chip-group" style={{ marginBottom: "20px" }}>
        <button
          type="button"
          className={`chip-btn ${tab === "products" ? "active" : ""}`}
          onClick={() => setTab("products")}
        >
          My Products ({products.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${tab === "orders" ? "active" : ""}`}
          onClick={() => setTab("orders")}
        >
          Seller Orders ({pagination.totalOrders || orders.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card"><div className="card-body">Loading seller data...</div></div>
      ) : tab === "products" ? (
        products.length === 0 ? (
          <div className="empty-state">
            <h2 style={{ marginTop: 0 }}>No products listed yet</h2>
            <p style={{ color: "var(--text-muted)", marginBottom: "18px" }}>
              Publish your first product to start receiving orders.
            </p>
            <Link to="/admin/add-product" className="btn btn-primary">
              Add First Product
            </Link>
          </div>
        ) : (
          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => {
                    const totalStock = (product.variants || []).reduce(
                      (sum, v) => sum + (v.stock || 0),
                      0
                    );
                    return (
                      <tr key={product._id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            {product.images?.[0] && (
                              <img
                                src={getImageUrl(product.images[0])}
                                alt={product.name}
                                style={{ width: "44px", height: "44px", borderRadius: "8px", objectFit: "cover" }}
                              />
                            )}
                            <div>
                              <Link to={`/product/${product._id}`} style={{ fontWeight: 600 }}>
                                {product.name}
                              </Link>
                              <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                                {product.variants?.length || 0} variants
                              </div>
                            </div>
                          </div>
                        </td>
                        <td>{product.category?.name || "—"}</td>
                        <td>
                          <strong>{formatCurrency(product.discountPrice ?? product.price)}</strong>
                          {product.discountPrice ? (
                            <span style={{ marginLeft: "6px", fontSize: "0.8rem", color: "var(--text-muted)", textDecoration: "line-through" }}>
                              {formatCurrency(product.price)}
                            </span>
                          ) : null}
                        </td>
                        <td>{totalStock} units</td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "8px" }}>
                            <Link to={`/admin/edit-product/${product._id}`} className="btn btn-outline btn-sm">
                              <FiEdit2 />
                              Edit
                            </Link>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: "var(--danger)" }}
                              disabled={busyId === product._id}
                              onClick={() => handleDeleteProduct(product._id)}
                            >
                              <FiTrash2 />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )
      ) : (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px", gap: "12px", flexWrap: "wrap" }}>
            <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
              Showing page {pagination.page} of {Math.max(pagination.totalPages || 1, 1)} ({pagination.totalOrders || 0} total orders)
            </span>

            <select
              className="form-control"
              style={{ maxWidth: "220px" }}
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PLACED">PLACED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          {orders.length === 0 ? (
            <div className="empty-state">No orders matching this filter.</div>
          ) : (
            <div className="card">
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th style={{ textAlign: "right" }}>Update Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((order) => {
                      const nextOptions = NEXT_STATUS_OPTIONS[order.status] || [];
                      return (
                        <tr key={order._id}>
                          <td>
                            <Link to={`/orders/${order._id}`} style={{ fontWeight: 600 }}>
                              {order.orderNumber}
                            </Link>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                              {new Date(order.createdAt).toLocaleDateString()}
                            </div>
                          </td>
                          <td>
                            <div>{order.user?.username || "Customer"}</div>
                            <div style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                              {order.shippingAddress?.city}, {order.shippingAddress?.state}
                            </div>
                          </td>
                          <td>
                            {(order.items || []).map((i) => `${i.name} (${i.size}/${i.color}×${i.quantity})`).join(", ")}
                          </td>
                          <td><strong>{formatCurrency(order.totalAmount)}</strong></td>
                          <td><OrderStatusBadge status={order.status} /></td>
                          <td style={{ textAlign: "right" }}>
                            {nextOptions.length === 0 ? (
                              <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Finalized</span>
                            ) : (
                              <div style={{ display: "inline-flex", gap: "6px" }}>
                                {nextOptions.map((nextStatus) => (
                                  <button
                                    key={nextStatus}
                                    type="button"
                                    className={`btn btn-sm ${nextStatus === "CANCELLED" ? "btn-danger" : "btn-outline"}`}
                                    disabled={busyId === order._id}
                                    onClick={() => handleUpdateOrderStatus(order._id, nextStatus)}
                                  >
                                    {nextStatus}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {(pagination.totalPages || 1) > 1 && (
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "14px" }}>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                disabled={page >= (pagination.totalPages || 1)}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
