import confetti from 'canvas-confetti';

const CONFETTI_COLORS = ['#ffd84d', '#e63946', '#1d9a6c', '#ffffff'];

export function burst(kind: 'gift' | 'finale'): void {
  if (kind === 'gift') {
    void confetti({
      particleCount: 120,
      spread: 80,
      origin: { x: 0.5, y: 0.5 },
      colors: CONFETTI_COLORS,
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
        particleCount: 110,
        spread: 85,
        origin: { x: shot.x, y: 0.55 },
        colors: CONFETTI_COLORS,
      });
    }, shot.delayMs);
  }
}
