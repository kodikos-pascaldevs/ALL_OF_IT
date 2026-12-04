/**
 * Consistent page-level header block across dashboard routes.
 */
export default function PageHeader({ title, subtitle, actions, size = "lg" }) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div>
        <h1
          className={`font-display font-bold text-[#0F2942] ${
            size === "md" ? "text-2xl" : "text-3xl"
          }`}
        >
          {title}
        </h1>
        {subtitle && (
          <p className={`mt-1 text-[#0F2942]/75 ${size === "md" ? "text-sm" : "text-base"}`}>
            {subtitle}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}
