export default function Loading() {
  return (
    <main className="workspace-loading" aria-label="Memuat halaman" aria-live="polite">
      <div className="workspace-loading-top">
        <div className="workspace-skeleton workspace-skeleton-title" />
        <div className="workspace-skeleton workspace-skeleton-action" />
      </div>
      <div className="workspace-loading-nav">
        {Array.from({ length: 5 }).map((_, index) => <div key={index} className="workspace-skeleton workspace-skeleton-nav" />)}
      </div>
      <div className="workspace-skeleton workspace-skeleton-heading" />
      <div className="workspace-loading-stats">
        {Array.from({ length: 3 }).map((_, index) => <div key={index} className="workspace-skeleton workspace-skeleton-stat" />)}
      </div>
      <div className="workspace-skeleton workspace-skeleton-panel" />
    </main>
  );
}
