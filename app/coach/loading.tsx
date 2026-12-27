export default function Loading() {
  return (
    <div data-loading className="space-y-5 max-w-6xl" aria-label="Loading">
      <div className="rc-skeleton h-10 w-44" />
      <div className="rc-skeleton h-56" />
      <div className="rc-skeleton h-40" />
    </div>
  );
}
