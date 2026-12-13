import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FiSearch, FiX } from "react-icons/fi";
import api, { getErrorMessage } from "../api/axios";
import ProductCard from "../components/ProductCard";

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const selectedCategory = searchParams.get("category") || "";
  const [sort, setSort] = useState(searchParams.get("sort") || "newest");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");

  useEffect(() => {
    api
      .get("/categories")
      .then((res) => setCategories(res.data?.data || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function fetchProducts() {
      try {
        const params = {};
        if (search.trim()) params.search = search.trim();
        if (selectedCategory) params.category = selectedCategory;
        if (sort && sort !== "newest") params.sort = sort;
        if (minPrice !== "") params.minPrice = minPrice;
        if (maxPrice !== "") params.maxPrice = maxPrice;

        const res = await api.get("/products", {
          params,
          signal: controller.signal,
        });
        setProducts(res.data?.data?.products || []);
        setError("");
      } catch (err) {
        if (err?.code === "ERR_CANCELED") return;
        setError(getErrorMessage(err, "Failed to load products"));
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    const timer = setTimeout(fetchProducts, 200);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [search, selectedCategory, sort, minPrice, maxPrice]);

  const handleCategoryChange = (catId) => {
    const next = new URLSearchParams(searchParams);
    if (catId) {
      next.set("category", catId);
    } else {
      next.delete("category");
    }
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearch("");
    setSort("newest");
    setMinPrice("");
    setMaxPrice("");
    setSearchParams({});
  };

  return (
    <div className="container page-section">
      <div className="section-header">
        <div>
          <h1 className="section-title" style={{ fontSize: "2rem" }}>Shop Catalog</h1>
          <p className="section-subtitle">
            {products.length} {products.length === 1 ? "item" : "items"} available
          </p>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "24px" }}>
        <div className="card-body">
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "12px", alignItems: "end" }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="catalog-search">Search</label>
              <div style={{ position: "relative" }}>
                <FiSearch style={{ position: "absolute", left: "11px", top: "50%", transform: "translateY(-50%)", color: "var(--text-muted)" }} />
                <input
                  id="catalog-search"
                  type="text"
                  className="form-control"
                  style={{ paddingLeft: "34px" }}
                  placeholder="Search products..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="catalog-category">Category</label>
              <select
                id="catalog-category"
                className="form-control"
                value={selectedCategory}
                onChange={(e) => handleCategoryChange(e.target.value)}
              >
                <option value="">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="catalog-min-price">Min Price</label>
              <input
                id="catalog-min-price"
                type="number"
                min="0"
                className="form-control"
                placeholder="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="catalog-max-price">Max Price</label>
              <input
                id="catalog-max-price"
                type="number"
                min="0"
                className="form-control"
                placeholder="Any"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label" htmlFor="catalog-sort">Sort By</label>
              <select
                id="catalog-sort"
                className="form-control"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="newest">Newest</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>

            <button type="button" className="btn btn-outline" onClick={resetFilters}>
              <FiX />
              Reset
            </button>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card"><div className="card-body">Loading products...</div></div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <h3 style={{ marginTop: 0 }}>No matching products found</h3>
          <p style={{ color: "var(--text-muted)", marginBottom: "16px" }}>
            Try adjusting your search query or clearing your filters.
          </p>
          <button type="button" className="btn btn-primary" onClick={resetFilters}>
            Clear Filters
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((product) => (
            <ProductCard key={product._id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
