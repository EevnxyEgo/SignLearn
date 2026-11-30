export function CourseCardSkeleton() {
  return (
    <div className="skeleton-card p-6 animate-pulse">
      <div className="flex items-start gap-4">
        <div className="w-16 h-16 rounded-xl bg-[var(--surface-3)] flex-shrink-0" />
        <div className="flex-1 space-y-3">
          <div className="h-5 w-40 rounded-lg bg-[var(--surface-3)]" />
          <div className="h-3.5 w-24 rounded-lg bg-[var(--surface-3)]" />
          <div className="h-2 rounded-full bg-[var(--surface-3)]" />
          <div className="flex justify-between">
            <div className="h-3.5 w-20 rounded-lg bg-[var(--surface-3)]" />
            <div className="h-3.5 w-12 rounded-lg bg-[var(--surface-3)]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export function TabContentSkeleton({ count = 3 }) {
  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, i) => (
        <CourseCardSkeleton key={i} />
      ))}
    </div>
  );
}
