import axios from "axios";

const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";
const BACKEND_ORIGIN = import.meta.env.VITE_BACKEND_URL || "";

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
});

export function getImageUrl(imagePath) {
  if (!imagePath) return "";
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }
  return `${BACKEND_ORIGIN}${imagePath}`;
}

export function getErrorMessage(error, fallback = "Something went wrong") {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export function formatCurrency(amount) {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(num);
}

export default api;
