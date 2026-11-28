interface RotateDeviceOverlayProps {
  visible: boolean;
  onDismiss: () => void;
}

export function RotateDeviceOverlay({ visible, onDismiss }: RotateDeviceOverlayProps) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 bg-[#0d0c0f] text-center">
      <svg
        viewBox="0 0 96 96"
        className="w-16 h-16 mb-5 text-[#c9a25b]"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <rect x="28" y="14" width="40" height="68" rx="6" opacity="0.35" />
        <rect x="14" y="28" width="68" height="40" rx="6" stroke="#f2ece4" />
        <path d="M 74 18 A 28 28 0 0 1 82 32" stroke="#c83a32" strokeLinecap="round" />
        <path d="M 78 30 L 82 33 L 85 28" stroke="#c83a32" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <h2 className="font-display text-2xl font-semibold text-[#f2ece4] mb-2">
        Rotate to Landscape
      </h2>
      <p className="text-sm text-[#a39b93] max-w-xs leading-relaxed mb-6">
        Confessions is designed for 16:9 widescreen landscape orientation. Turn your device
        sideways for the full fighting stage and touch controls.
      </p>

      <button
        type="button"
        onClick={onDismiss}
        className="min-h-[44px] px-5 py-2.5 bg-[#1b1820] hover:bg-[#25212c] border border-[#f2ece4]/14 rounded-md text-xs font-medium text-[#f2ece4] transition-colors cursor-pointer"
      >
        Continue in Portrait
      </button>
    </div>
  );
}
