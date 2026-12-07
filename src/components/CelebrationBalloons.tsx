interface CelebrationBalloonsProps {
  active: boolean;
  burstKey?: number;
}

interface BalloonSpec {
  id: number;
  left: string;
  size: number;
  color: string;
  accent: string;
  riseDuration: string;
  riseDelay: string;
  swayDuration: string;
}

interface ConfettiSpec {
  id: number;
  left: string;
  color: string;
  width: number;
  height: number;
  duration: string;
  delay: string;
}

const BALLOONS: BalloonSpec[] = [
  { id: 1, left: '4%', size: 52, color: '#164E3F', accent: '#34D399', riseDuration: '12.5s', riseDelay: '-2s', swayDuration: '3.6s' },
  { id: 2, left: '11%', size: 46, color: '#D97706', accent: '#FDE68A', riseDuration: '14s', riseDelay: '-8s', swayDuration: '4.1s' },
  { id: 3, left: '18%', size: 58, color: '#BE185D', accent: '#FBCFE8', riseDuration: '11.5s', riseDelay: '-5s', swayDuration: '3.3s' },
  { id: 4, left: '26%', size: 44, color: '#0369A1', accent: '#BAE6FD', riseDuration: '15s', riseDelay: '-11s', swayDuration: '4.4s' },
  { id: 5, left: '34%', size: 54, color: '#B45309', accent: '#FEF3C7', riseDuration: '13s', riseDelay: '-1s', swayDuration: '3.8s' },
  { id: 6, left: '43%', size: 48, color: '#164E3F', accent: '#A7F3D0', riseDuration: '14.5s', riseDelay: '-6.5s', swayDuration: '4.0s' },
  { id: 7, left: '53%', size: 56, color: '#9D174D', accent: '#F9A8D4', riseDuration: '12s', riseDelay: '-9.5s', swayDuration: '3.5s' },
  { id: 8, left: '62%', size: 46, color: '#0F766E', accent: '#99F6E4', riseDuration: '13.8s', riseDelay: '-3.5s', swayDuration: '4.2s' },
  { id: 9, left: '71%', size: 60, color: '#D97706', accent: '#FEF08A', riseDuration: '11.8s', riseDelay: '-7s', swayDuration: '3.7s' },
  { id: 10, left: '79%', size: 45, color: '#1D4ED8', accent: '#BFDBFE', riseDuration: '14.8s', riseDelay: '-12s', swayDuration: '4.5s' },
  { id: 11, left: '87%', size: 54, color: '#164E3F', accent: '#6EE7B7', riseDuration: '12.2s', riseDelay: '-4.2s', swayDuration: '3.4s' },
  { id: 12, left: '93%', size: 48, color: '#C2410C', accent: '#FED7AA', riseDuration: '13.4s', riseDelay: '-10s', swayDuration: '3.9s' },
];

const CONFETTI: ConfettiSpec[] = [
  { id: 1, left: '8%', color: '#D97706', width: 7, height: 12, duration: '7.5s', delay: '0s' },
  { id: 2, left: '16%', color: '#164E3F', width: 8, height: 8, duration: '8.2s', delay: '-2.1s' },
  { id: 3, left: '25%', color: '#BE185D', width: 6, height: 11, duration: '6.9s', delay: '-4.2s' },
  { id: 4, left: '36%', color: '#0369A1', width: 7, height: 10, duration: '7.8s', delay: '-1.3s' },
  { id: 5, left: '47%', color: '#F59E0B', width: 8, height: 8, duration: '8.5s', delay: '-5.4s' },
  { id: 6, left: '58%', color: '#164E3F', width: 6, height: 12, duration: '7.1s', delay: '-3.0s' },
  { id: 7, left: '68%', color: '#BE185D', width: 8, height: 9, duration: '7.9s', delay: '-6.1s' },
  { id: 8, left: '77%', color: '#D97706', width: 7, height: 11, duration: '6.8s', delay: '-1.8s' },
  { id: 9, left: '86%', color: '#0F766E', width: 8, height: 8, duration: '8.0s', delay: '-4.7s' },
  { id: 10, left: '94%', color: '#1D4ED8', width: 6, height: 11, duration: '7.4s', delay: '-2.6s' },
];

export function CelebrationBalloons({ active, burstKey = 0 }: CelebrationBalloonsProps) {
  if (!active) return null;

  return (
    <div
      key={burstKey}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-50 overflow-hidden select-none"
    >
      {/* Confetti ribbons */}
      {CONFETTI.map((piece) => (
        <span
          key={`conf-${piece.id}`}
          className="animate-confetti-fall absolute top-0 rounded-[1px]"
          style={{
            left: piece.left,
            width: `${piece.width}px`,
            height: `${piece.height}px`,
            backgroundColor: piece.color,
            animationDuration: piece.duration,
            animationDelay: piece.delay,
          }}
        />
      ))}

      {/* Floating balloons */}
      {BALLOONS.map((balloon) => {
        const height = Math.round(balloon.size * 1.24);
        return (
          <div
            key={`balloon-${balloon.id}`}
            className="animate-balloon-rise absolute top-0"
            style={{
              left: balloon.left,
              width: `${balloon.size}px`,
              animationDuration: balloon.riseDuration,
              animationDelay: balloon.riseDelay,
            }}
          >
            <div
              className="animate-balloon-sway flex flex-col items-center"
              style={{ animationDuration: balloon.swayDuration }}
            >
              <svg
                width={balloon.size}
                height={height + 44}
                viewBox="0 0 60 118"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* Balloon body */}
                <path
                  d="M30 4C15.5 4 5 16.5 5 33C5 51 19 67 30 71C41 67 55 51 55 33C55 16.5 44.5 4 30 4Z"
                  fill={balloon.color}
                  fillOpacity="0.9"
                />
                {/* Soft highlight */}
                <path
                  d="M17 18C13.5 23 12 30 13 37"
                  stroke={balloon.accent}
                  strokeOpacity="0.65"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                {/* Balloon knot */}
                <path
                  d="M27 71L33 71L30 76Z"
                  fill={balloon.color}
                  fillOpacity="0.95"
                />
                {/* Gentle curved string */}
                <path
                  d="M30 76C26 86 35 95 29 105C27 110 29 114 31 117"
                  stroke="#6B7280"
                  strokeOpacity="0.55"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          </div>
        );
      })}
    </div>
  );
}
