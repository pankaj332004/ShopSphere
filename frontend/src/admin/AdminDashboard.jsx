import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiPlus, FiTrash2 } from "react-icons/fi";
import api, { formatCurrency, getErrorMessage, getImageUrl } from "../api/axios";
import OrderStatusBadge from "../components/OrderStatusBadge";
import { useToast } from "../context/hooks";

const ADMIN_NEXT_STATUS = {
  PLACED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["SHIPPED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
};

export default function AdminDashboard() {
  const { showToast } = useToast();
  const [tab, setTab] = useState("categories");
  const [categories, setCategories] = useState([]);
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create category state
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catImage, setCatImage] = useState(null);
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    let active = true;

    async function fetchAdminData() {
      try {
        const [catRes, orderRes] = await Promise.all([
          api.get("/categories"),
          api.get("/orders/admin/orders", {
            params: statusFilter ? { status: statusFilter } : {},
          }),
        ]);
        if (!active) return;
        setCategories(catRes.data?.data || []);
        setOrders(orderRes.data?.data || []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load admin data"));
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchAdminData();
    return () => {
      active = false;
    };
  }, [statusFilter]);

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const formData = new FormData();
      formData.append("name", catName.trim());
      if (catSlug.trim()) formData.append("slug", catSlug.trim());
      if (catDesc.trim()) formData.append("description", catDesc.trim());
      if (catImage) formData.append("image", catImage);

      const res = await api.post("/categories", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setCategories((prev) => [res.data?.data, ...prev]);
      setCatName("");
      setCatSlug("");
      setCatDesc("");
      setCatImage(null);
      showToast("Category created", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to create category"), "error");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    try {
      await api.delete(`/categories/${categoryId}`);
      setCategories((prev) => prev.filter((c) => c._id !== categoryId));
      showToast("Category deleted", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to delete category"), "error");
    }
  };

  const handleAdminOrderStatus = async (orderId, nextStatus) => {
    try {
      const res = await api.put(`/orders/admin/orders/${orderId}/status`, {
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
      showToast(`Order updated to ${nextStatus}`, "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to update order"), "error");
    }
  };

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Admin Console</h1>
          <p className="section-subtitle">Manage storefront categories and oversee all platform orders</p>
        </div>

        <Link to="/admin/add-product" className="btn btn-primary">
          <FiPlus />
          Add Product
        </Link>
      </div>

      <div className="chip-group" style={{ marginBottom: "20px" }}>
        <button
          type="button"
          className={`chip-btn ${tab === "categories" ? "active" : ""}`}
          onClick={() => setTab("categories")}
        >
          Categories ({categories.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${tab === "orders" ? "active" : ""}`}
          onClick={() => setTab("orders")}
        >
          All Orders ({orders.length})
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card"><div className="card-body">Loading admin workspace...</div></div>
      ) : tab === "categories" ? (
        <div className="two-col-layout">
          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Slug</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.length === 0 ? (
                    <tr>
                      <td colSpan={3} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                        No categories yet.
                      </td>
                    </tr>
                  ) : (
                    categories.map((cat) => (
                      <tr key={cat._id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {cat.image && (
                              <img
                                src={getImageUrl(cat.image)}
                                alt={cat.name}
                                style={{ width: "40px", height: "40px", borderRadius: "8px", objectFit: "cover" }}
                              />
                            )}
                            <div>
                              <strong>{cat.name}</strong>
                              {cat.description && (
                                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                                  {cat.description}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td><code>{cat.slug}</code></td>
                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            style={{ color: "var(--danger)" }}
                            onClick={() => handleDeleteCategory(cat._id)}
                          >
                            <FiTrash2 />
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form className="card" onSubmit={handleCreateCategory}>
            <div className="card-body">
              <h2 style={{ margin: "0 0 14px", fontSize: "1.18rem" }}>Create Category</h2>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-name">Name</label>
                <input
                  id="cat-name"
                  type="text"
                  className="form-control"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  required
                  placeholder="e.g. Outerwear"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-slug">Slug (optional)</label>
                <input
                  id="cat-slug"
                  type="text"
                  className="form-control"
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="auto-generated if blank"
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-desc">Description</label>
                <textarea
                  id="cat-desc"
                  className="form-control"
                  rows={3}
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="cat-image">Cover Image (optional)</label>
                <input
                  id="cat-image"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="form-control"
                  onChange={(e) => setCatImage(e.target.files?.[0] || null)}
                />
              </div>

              <button type="submit" className="btn btn-primary" style={{ width: "100%" }} disabled={savingCat}>
                <FiPlus />
                {savingCat ? "Creating..." : "Create Category"}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div>
          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "14px" }}>
            <select
              className="form-control"
              style={{ maxWidth: "220px" }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="PLACED">PLACED</option>
              <option value="PROCESSING">PROCESSING</option>
              <option value="SHIPPED">SHIPPED</option>
              <option value="DELIVERED">DELIVERED</option>
              <option value="CANCELLED">CANCELLED</option>
            </select>
          </div>

          <div className="card">
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Buyer</th>
                    <th>Seller</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th style={{ textAlign: "right" }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                        No orders found.
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => {
                      const nextOptions = ADMIN_NEXT_STATUS[order.status] || [];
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
                          <td>{order.user?.username || "—"}</td>
                          <td>{order.seller?.username || "—"}</td>
                          <td><strong>{formatCurrency(order.totalAmount)}</strong></td>
                          <td><OrderStatusBadge status={order.status} /></td>
                          <td style={{ textAlign: "right" }}>
                            {nextOptions.length === 0 ? (
                              <span style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>Finalized</span>
                            ) : (
                              <div style={{ display: "inline-flex", gap: "6px" }}>
                                {nextOptions.map((st) => (
                                  <button
                                    key={st}
                                    type="button"
                                    className={`btn btn-sm ${st === "CANCELLED" ? "btn-danger" : "btn-outline"}`}
                                    onClick={() => handleAdminOrderStatus(order._id, st)}
                                  >
                                    {st}
                                  </button>
                                ))}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
