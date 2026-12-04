export default function Card({ className = "", children }) {
  return (
    <div
      className={`rounded-2xl border border-slate-800 bg-slate-900/70 p-5 shadow-lg ${className}`}
    >
      {children}
    </div>
  );
}
