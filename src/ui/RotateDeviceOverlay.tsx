interface RotateDeviceOverlayProps {
  visible: boolean;
  onDismiss: () => void;
}

export function RotateDeviceOverlay({ visible, onDismiss }: RotateDeviceOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 bg-[#05050a] text-center">
      <svg
        viewBox="0 0 96 96"
        className="w-16 h-16 mb-5 text-[#00e5ff]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <rect x="28" y="14" width="40" height="68" rx="6" opacity="0.32" />
        <rect x="14" y="28" width="68" height="40" rx="6" stroke="#eef2f8" />
        <path d="M 74 18 A 28 28 0 0 1 82 32" stroke="#ff1e56" strokeLinecap="round" />
        <path
          d="M 78 30 L 82 33 L 85 28"
          stroke="#ff1e56"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <h2 className="font-display text-2xl font-bold uppercase tracking-[0.12em] text-[#eef2f8] mb-2">
        Rotate to Landscape
      </h2>
      <p className="text-sm text-[#8d98b0] max-w-xs leading-relaxed mb-6">
        Confessions is designed for 16:9 widescreen landscape orientation. Turn your device
        sideways for the full fighting stage and touch controls.
      </p>

      <button
        type="button"
        onClick={onDismiss}
        className="min-h-[44px] px-5 py-2.5 bg-[#101325] hover:bg-[#191e38] border border-[#00e5ff]/35 rounded-sm text-xs font-semibold uppercase tracking-[0.1em] text-[#eef2f8] transition-colors cursor-pointer"
      >
        Continue in Portrait
      </button>
    </div>
  );
}
