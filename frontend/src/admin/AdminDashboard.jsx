import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FiEdit2, FiPlus, FiTrash2, FiX } from "react-icons/fi";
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
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, totalOrders: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Create / edit category state
  const [editingCatId, setEditingCatId] = useState(null);
  const [catName, setCatName] = useState("");
  const [catSlug, setCatSlug] = useState("");
  const [catDesc, setCatDesc] = useState("");
  const [catImage, setCatImage] = useState(null);
  const [savingCat, setSavingCat] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchAdminData() {
      try {
        const [catRes, prodRes, orderRes] = await Promise.all([
          api.get("/categories", { signal: controller.signal }),
          api.get("/products/seller/mine", { signal: controller.signal }),
          api.get("/orders/admin/orders", {
            params: {
              page,
              limit: 15,
              ...(statusFilter ? { status: statusFilter } : {}),
            },
            signal: controller.signal,
          }),
        ]);
        setCategories(catRes.data?.data || []);
        setProducts(prodRes.data?.data?.products || []);
        setOrders(orderRes.data?.data || []);
        setPagination(
          orderRes.data?.pagination || { page: 1, limit: 15, totalOrders: 0, totalPages: 1 }
        );
        setError("");
      } catch (err) {
        if (err?.code === "ERR_CANCELED") return;
        setError(getErrorMessage(err, "Failed to load admin data"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchAdminData();
    return () => {
      controller.abort();
    };
  }, [statusFilter, page]);

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setCatName("");
    setCatSlug("");
    setCatDesc("");
    setCatImage(null);
  };

  const startEditCategory = (cat) => {
    setEditingCatId(cat._id);
    setCatName(cat.name || "");
    setCatSlug(cat.slug || "");
    setCatDesc(cat.description || "");
    setCatImage(null);
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    setSavingCat(true);
    try {
      const formData = new FormData();
      formData.append("name", catName.trim());
      if (catSlug.trim()) formData.append("slug", catSlug.trim());
      formData.append("description", catDesc.trim());
      if (catImage) formData.append("image", catImage);

      if (editingCatId) {
        const res = await api.put(`/categories/${editingCatId}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        const updated = res.data?.data;
        setCategories((prev) =>
          prev.map((c) => (c._id === editingCatId ? updated : c))
        );
        showToast("Category updated", "success");
      } else {
        const res = await api.post("/categories", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        setCategories((prev) => [res.data?.data, ...prev]);
        showToast("Category created", "success");
      }

      resetCategoryForm();
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to save category"), "error");
    } finally {
      setSavingCat(false);
    }
  };

  const handleDeleteCategory = async (categoryId) => {
    try {
      await api.delete(`/categories/${categoryId}`);
      setCategories((prev) => prev.filter((c) => c._id !== categoryId));
      if (editingCatId === categoryId) resetCategoryForm();
      showToast("Category deleted", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to delete category"), "error");
    }
  };

  const handleDeleteProduct = async (productId) => {
    try {
      await api.delete(`/products/${productId}`);
      setProducts((prev) => prev.filter((p) => p._id !== productId));
      showToast("Product deleted", "success");
    } catch (err) {
      showToast(getErrorMessage(err, "Failed to delete product"), "error");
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
          <p className="section-subtitle">Manage storefront categories, catalog products, and platform orders</p>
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
          className={`chip-btn ${tab === "products" ? "active" : ""}`}
          onClick={() => setTab("products")}
        >
          All Products ({products.length})
        </button>
        <button
          type="button"
          className={`chip-btn ${tab === "orders" ? "active" : ""}`}
          onClick={() => setTab("orders")}
        >
          All Orders ({pagination.totalOrders || orders.length})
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
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              onClick={() => startEditCategory(cat)}
                            >
                              <FiEdit2 />
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: "var(--danger)" }}
                              onClick={() => handleDeleteCategory(cat._id)}
                            >
                              <FiTrash2 />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <form className="card" onSubmit={handleSaveCategory}>
            <div className="card-body">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                <h2 style={{ margin: 0, fontSize: "1.18rem" }}>
                  {editingCatId ? "Edit Category" : "Create Category"}
                </h2>
                {editingCatId && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={resetCategoryForm}>
                    <FiX />
                    Cancel
                  </button>
                )}
              </div>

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
                {savingCat
                  ? "Saving..."
                  : editingCatId
                  ? "Update Category"
                  : "Create Category"}
              </button>
            </div>
          </form>
        </div>
      ) : tab === "products" ? (
        <div className="card">
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Seller</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: "center", color: "var(--text-muted)" }}>
                      No active products found.
                    </td>
                  </tr>
                ) : (
                  products.map((product) => {
                    const totalStock = (product.variants || []).reduce(
                      (sum, v) => sum + (v.stock || 0),
                      0
                    );
                    return (
                      <tr key={product._id}>
                        <td>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {product.images?.[0] && (
                              <img
                                src={getImageUrl(product.images[0])}
                                alt={product.name}
                                style={{ width: "42px", height: "42px", borderRadius: "8px", objectFit: "cover" }}
                              />
                            )}
                            <Link to={`/product/${product._id}`} style={{ fontWeight: 600 }}>
                              {product.name}
                            </Link>
                          </div>
                        </td>
                        <td>{product.seller?.username || "—"}</td>
                        <td>{product.category?.name || "—"}</td>
                        <td><strong>{formatCurrency(product.discountPrice ?? product.price)}</strong></td>
                        <td>{totalStock} units</td>
                        <td style={{ textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            <Link to={`/admin/edit-product/${product._id}`} className="btn btn-outline btn-sm">
                              <FiEdit2 />
                              Edit
                            </Link>
                            <button
                              type="button"
                              className="btn btn-outline btn-sm"
                              style={{ color: "var(--danger)" }}
                              onClick={() => handleDeleteProduct(product._id)}
                            >
                              <FiTrash2 />
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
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
