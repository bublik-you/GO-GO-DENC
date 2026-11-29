export function WindLines({ className = "" }: { className?: string }) {
  return (
    <svg className={`wind-lines ${className}`} viewBox="0 0 38 24" aria-hidden="true">
      <path d="M2 8h14q6 0 6-4m-16 8h28q3 0 3 3M2 17h15q5 0 5 4" />
    </svg>
  );
}
