export default function OrderStatusBadge({ status }) {
  const safeStatus = status || "PLACED";
  return <span className={`status-badge status-${safeStatus}`}>{safeStatus}</span>;
}
