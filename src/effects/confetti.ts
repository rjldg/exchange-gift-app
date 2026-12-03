import confetti from 'canvas-confetti';

export type BurstKind = 'gift' | 'finale' | 'sparkle';

// Colours come from the active look; origin is a point on screen from 0 to 1 on each axis.
export function burst(kind: BurstKind, colors: readonly string[], origin?: { x: number; y: number }): void {
  // Slow devices get half the particles; reduce motion gets a quarter and no sparkles at all.
  const mode = document.documentElement.dataset.motion;
  if (kind === 'sparkle' && mode === 'reduced') return;
  const share = mode === 'reduced' ? 0.25 : mode === 'lite' ? 0.5 : 1;
  const count = (n: number) => Math.round(n * share);
  const palette = [...colors];

  if (kind === 'gift') {
    void confetti({
      particleCount: count(120),
      spread: 80,
      origin: origin ?? { x: 0.5, y: 0.5 },
      colors: palette,
    });
    return;
  }

  if (kind === 'sparkle') {
    // A small, slow, short-lived puff where someone tapped the backdrop.
    void confetti({
      particleCount: count(16),
      spread: 360,
      startVelocity: 9,
      gravity: 0.35,
      decay: 0.86,
      ticks: 55,
      scalar: 0.55,
      shapes: ['circle'],
      origin: origin ?? { x: 0.5, y: 0.5 },
      colors: palette,
    });
    return;
  }

  const shots = [
    { delayMs: 0, x: 0.2 },
    { delayMs: 750, x: 0.5 },
    { delayMs: 1500, x: 0.8 },
  ];

  for (const shot of shots) {
    window.setTimeout(() => {
      void confetti({
        particleCount: count(110),
        spread: 85,
        origin: { x: shot.x, y: 0.55 },
        colors: palette,
      });
    }, shot.delayMs);
  }
}
