export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Memuat halaman">
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-line" style={{ maxWidth: 420 }} />
      <div className="grid-3 section-gap">
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
        <div className="skeleton skeleton-card" />
      </div>
      <div
        className="skeleton skeleton-card section-gap"
        style={{ height: 220 }}
      />
    </div>
  );
}
