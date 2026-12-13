import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiPlus, FiTrash2 } from "react-icons/fi";
import api, { getErrorMessage, getImageUrl } from "../api/axios";
import { useToast } from "../context/hooks";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL"];

const createEmptyVariant = () => ({
  size: "M",
  color: "",
  stock: 10,
  sku: "",
});

export default function AddProduct() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [categories, setCategories] = useState([]);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [discountPrice, setDiscountPrice] = useState("");
  const [category, setCategory] = useState("");
  const [variants, setVariants] = useState([createEmptyVariant()]);
  const [imageFiles, setImageFiles] = useState([]);
  const [existingImages, setExistingImages] = useState([]);

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => {
        const cats = res.data?.data || [];
        setCategories(cats);
        if (!isEditMode && cats.length > 0) {
          setCategory((prev) => prev || cats[0]._id);
        }
      })
      .catch(() => {});
  }, [isEditMode]);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    async function loadExisting() {
      try {
        const res = await api.get(`/products/${id}`);
        if (!active) return;
        const p = res.data?.data?.product;
        if (!p) {
          setError("Product not found");
          return;
        }
        setName(p.name || "");
        setDescription(p.description || "");
        setPrice(String(p.price ?? ""));
        setDiscountPrice(
          p.discountPrice !== null && p.discountPrice !== undefined
            ? String(p.discountPrice)
            : ""
        );
        setCategory(p.category?._id || p.category || "");
        setVariants(
          p.variants?.length
            ? p.variants.map((v) => ({
                size: v.size || "M",
                color: v.color || "",
                stock: v.stock ?? 0,
                sku: v.sku || "",
              }))
            : [createEmptyVariant()]
        );
        setExistingImages(p.images || []);
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, "Failed to load product"));
      } finally {
        if (active) setLoading(false);
      }
    }

    loadExisting();
    return () => {
      active = false;
    };
  }, [id, isEditMode]);

  const handleVariantChange = (index, field, value) => {
    setVariants((prev) =>
      prev.map((item, idx) =>
        idx === index
          ? { ...item, [field]: field === "stock" ? Number(value) : value }
          : item
      )
    );
  };

  const addVariantRow = () => {
    setVariants((prev) => [...prev, createEmptyVariant()]);
  };

  const removeVariantRow = (index) => {
    setVariants((prev) => (prev.length > 1 ? prev.filter((_, i) => i !== index) : prev));
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    setImageFiles(files);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!isEditMode && imageFiles.length === 0) {
      setError("Please upload at least 1 product image (max 5).");
      return;
    }

    const cleanedVariants = variants.map((v) => ({
      size: v.size,
      color: v.color.trim(),
      stock: Number(v.stock),
      ...(v.sku.trim() ? { sku: v.sku.trim().toUpperCase() } : {}),
    }));

    if (cleanedVariants.some((v) => !v.color || Number.isNaN(v.stock) || v.stock < 0)) {
      setError("Each variant must have a color and non-negative stock.");
      return;
    }

    const formData = new FormData();
    formData.append("name", name.trim());
    formData.append("description", description.trim());
    formData.append("price", price);
    formData.append("discountPrice", discountPrice);
    formData.append("category", category);
    formData.append("variants", JSON.stringify(cleanedVariants));

    imageFiles.forEach((file) => {
      formData.append("images", file);
    });

    setSubmitting(true);
    try {
      if (isEditMode) {
        await api.put(`/products/${id}`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("Product updated successfully", "success");
      } else {
        await api.post("/products", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        showToast("Product created successfully", "success");
      }
      navigate("/seller/dashboard");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to save product"));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="container page-section">
        <div className="card"><div className="card-body">Loading product...</div></div>
      </div>
    );
  }

  return (
    <div className="container page-section" style={{ maxWidth: "860px" }}>
      <div style={{ marginBottom: "18px" }}>
        <Link to="/seller/dashboard" className="btn btn-outline btn-sm">
          <FiArrowLeft />
          Back to Seller Hub
        </Link>
      </div>

      <div className="card">
        <div className="card-body">
          <h1 style={{ margin: "0 0 6px", fontSize: "1.65rem" }}>
            {isEditMode ? "Edit Product" : "Add New Product"}
          </h1>
          <p style={{ margin: "0 0 22px", color: "var(--text-muted)", fontSize: "0.92rem" }}>
            Configure product details, up to 5 images, and size/color inventory variants.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="prod-name">Product Name</label>
              <input
                id="prod-name"
                type="text"
                className="form-control"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                maxLength={150}
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prod-desc">Description</label>
              <textarea
                id="prod-desc"
                className="form-control"
                rows={4}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                required
                maxLength={2000}
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prod-price">Regular Price (INR)</label>
                <input
                  id="prod-price"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-discount">Discount Price (optional)</label>
                <input
                  id="prod-discount"
                  type="number"
                  min="0"
                  step="0.01"
                  className="form-control"
                  value={discountPrice}
                  onChange={(e) => setDiscountPrice(e.target.value)}
                  placeholder="Leave empty for no discount"
                />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prod-category">Category</label>
              <select
                id="prod-category"
                className="form-control"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                <option value="">Select a category</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="prod-images">
                Product Images (JPG, PNG, WebP · max 5)
              </label>
              <input
                id="prod-images"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="form-control"
                onChange={handleFileChange}
              />
              {isEditMode && existingImages.length > 0 && imageFiles.length === 0 && (
                <div style={{ display: "flex", gap: "8px", marginTop: "10px", flexWrap: "wrap" }}>
                  {existingImages.map((img) => (
                    <img
                      key={img}
                      src={getImageUrl(img)}
                      alt="Current product"
                      style={{ width: "64px", height: "64px", objectFit: "cover", borderRadius: "6px", border: "1px solid var(--border)" }}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="form-group">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" }}>
                <span className="form-label" style={{ marginBottom: 0 }}>Inventory Variants</span>
                <button type="button" className="btn btn-outline btn-sm" onClick={addVariantRow}>
                  <FiPlus />
                  Add Variant
                </button>
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {variants.map((variant, index) => (
                  <div
                    key={index}
                    style={{
                      display: "grid",
                      gridTemplateColumns: "110px 1fr 110px 1fr auto",
                      gap: "10px",
                      alignItems: "center",
                    }}
                  >
                    <select
                      className="form-control"
                      value={variant.size}
                      onChange={(e) => handleVariantChange(index, "size", e.target.value)}
                    >
                      {SIZES.map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>

                    <input
                      type="text"
                      className="form-control"
                      placeholder="Color (e.g. Black)"
                      value={variant.color}
                      onChange={(e) => handleVariantChange(index, "color", e.target.value)}
                      required
                    />

                    <input
                      type="number"
                      min="0"
                      className="form-control"
                      placeholder="Stock"
                      value={variant.stock}
                      onChange={(e) => handleVariantChange(index, "stock", e.target.value)}
                      required
                    />

                    <input
                      type="text"
                      className="form-control"
                      placeholder="SKU (optional)"
                      value={variant.sku}
                      onChange={(e) => handleVariantChange(index, "sku", e.target.value)}
                    />

                    <button
                      type="button"
                      className="btn btn-outline btn-sm"
                      style={{ color: "var(--danger)" }}
                      disabled={variants.length <= 1}
                      onClick={() => removeVariantRow(index)}
                      aria-label="Remove variant"
                    >
                      <FiTrash2 />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "22px" }}>
              <Link to="/seller/dashboard" className="btn btn-outline">
                Cancel
              </Link>
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting
                  ? "Saving..."
                  : isEditMode
                  ? "Update Product"
                  : "Publish Product"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
