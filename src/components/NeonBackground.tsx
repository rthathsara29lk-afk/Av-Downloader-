export function NeonBackground() {
  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle perspective dot/line grid tinted with neon energy */}
      <div className="neon-grid-overlay absolute inset-0" />

      {/* Luminous floating ambient neon orbs (compositor-only animations) */}
      <div className="neon-orb neon-orb-cyan absolute -left-24 -top-20 h-[420px] w-[420px] rounded-full" />
      <div className="neon-orb neon-orb-pink absolute -right-28 top-12 h-[460px] w-[460px] rounded-full" />
      <div className="neon-orb neon-orb-violet absolute bottom-[-140px] left-[28%] h-[480px] w-[480px] rounded-full" />
      <div className="neon-orb neon-orb-emerald absolute bottom-[12%] right-[12%] h-[320px] w-[320px] rounded-full" />
    </div>
  );
}
