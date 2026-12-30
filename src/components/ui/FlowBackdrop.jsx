/*
 * Decorative layered wave lines that drift slowly behind hero and sign-in panels.
 * Purely visual: aria-hidden and pointer-events disabled.
 */
const WAVE_PATH =
  'M0 160 C240 60 480 60 720 160 C960 260 1200 260 1440 160 ' +
  'C1680 60 1920 60 2160 160 C2400 260 2640 260 2880 160';

const LAYERS = [
  { top: '8%', speed: '34s', opacity: 0.14, stroke: 1.2 },
  { top: '30%', speed: '46s', opacity: 0.18, stroke: 1.6 },
  { top: '56%', speed: '28s', opacity: 0.12, stroke: 1 },
  { top: '78%', speed: '40s', opacity: 0.1, stroke: 1.4 },
];

function FlowBackdrop({ className = '' }) {
  return (
    <div className={`flow-backdrop ${className}`} aria-hidden="true">
      {LAYERS.map((layer) => (
        <svg
          key={layer.top}
          className="wave-layer"
          style={{ '--speed': layer.speed, top: layer.top, height: '240px', opacity: layer.opacity }}
          viewBox="0 0 2880 320"
          preserveAspectRatio="none"
          fill="none"
        >
          <path d={WAVE_PATH} stroke="#ffffff" strokeWidth={layer.stroke} vectorEffect="non-scaling-stroke" />
        </svg>
      ))}
    </div>
  );
}

export default FlowBackdrop;
