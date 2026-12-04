const TONE_CLASSES = {
  primary: "bg-[#0284C7] text-white border border-transparent",
  navy: "bg-[#0F2942] text-white border border-transparent",
  subtle: "border border-[#0F2942]/20 bg-[#F3F6FA] text-[#0F2942]",
  held: "border border-[#0F2942]/50 bg-white text-[#0F2942]",
};

/**
 * Shared two-hue status pill matching Figma StatusBadge variants.
 */
export default function StatusBadge({ tone = "subtle", children, className = "" }) {
  const toneClass = TONE_CLASSES[tone] || TONE_CLASSES.subtle;
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5 whitespace-nowrap ${toneClass} ${className}`}
    >
      {children}
    </span>
  );
}
