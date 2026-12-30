/**
 * BlueChip Healthcare logo.
 * variant "light": for light backgrounds.
 * variant "onDark": places the logo on a white card so it stays readable on dark panels.
 */
function BrandLogo({ variant = 'light', className = '' }) {
  const logo = (
    <img
      src="/bluechip-logo.png"
      alt="BlueChip Healthcare"
      className={`h-14 w-auto select-none ${className}`}
      draggable={false}
    />
  );

  if (variant === 'onDark') {
    return <span className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 shadow-sm">{logo}</span>;
  }
  return logo;
}

export default BrandLogo;
