export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Memuat detail periode">
      <div className="grid-2">
        <div className="skeleton skeleton-card" style={{ height: 220 }} />
        <div className="skeleton skeleton-card" style={{ height: 220 }} />
      </div>
    </div>
  );
}
