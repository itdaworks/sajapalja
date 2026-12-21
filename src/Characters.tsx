import { portrait, zodiacNames, type Zodiac } from "./lib/zodiac";
import { types } from "./lib/model";

// One example per sign and personality, in the same order as the type strip.
export const profiles = [
  { zodiac: "04", color: "#eee8ff", caption: "분위기를 띄우는 한마디" },
  { zodiac: "01", color: "#e1f5ff", caption: "말보다 빠른 눈치" },
  { zodiac: "03", color: "#ffeaee", caption: "마음을 데우는 다정함" },
  { zodiac: "02", color: "#e1f7ed", caption: "볼수록 진해지는 매력" },
  { zodiac: "07", color: "#ffefd9", caption: "신상은 내가 먼저" },
  { zodiac: "08", color: "#f6e6ff", caption: "꺼내도 또 나오는 취향" },
  { zodiac: "11", color: "#ffe4ee", caption: "좋아하면 일단 직진" },
  { zodiac: "06", color: "#e4f2ff", caption: "파도 파도 새로운 취향" },
  { zodiac: "09", color: "#ffefd9", caption: "일단 해보는 용기" },
  { zodiac: "12", color: "#eeeaff", caption: "늘 준비된 플랜 B" },
  { zodiac: "10", color: "#fff6d3", caption: "한 끗을 살리는 손길" },
  { zodiac: "05", color: "#e2f6e6", caption: "조용히 자라는 큰 꿈" },
] as const;
export function Character({
  i,
  zodiac = profiles[i].zodiac,
  lazy = false,
}: {
  i: number;
  zodiac?: Zodiac;
  lazy?: boolean;
}) {
  return (
    <img
      className="home-character"
      src={portrait(zodiac, types[i].id)}
      width="480"
      height="480"
      alt=""
      loading={lazy ? "lazy" : "eager"}
    />
  );
}
export function Spark({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 50 54"
      fill="currentColor"
    >
      <path
        d="M25 2 Q28 23 47 27 Q28 30 25 52 Q21 30 3 27 Q22 23 25 2Z"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
      />
    </svg>
  );
}
const ink = "#252139";
export function Deck({ onSelect }: { onSelect: (i: number) => void }) {
  return (
    <div className="deck" role="group" aria-label="띠와 사자성격 조합 예시">
      <svg
        className="doodles"
        aria-hidden="true"
        viewBox="0 0 600 440"
        fill="none"
        stroke={ink}
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path
          fill="#ffda47"
          d="M89 36Q90 64 114 66Q90 68 86 95Q84 69 62 66Q84 63 89 36Z"
        />
        <path d="M463 66l8-26m7 35 22-20m-12 32 20-6" />
        <path
          fill="#ffda47"
          d="M548 307q1 21 20 23-20 3-23 24-1-21-18-23 18-5 21-24Z"
        />
        <path
          stroke="#9573ff"
          strokeWidth="5"
          d="M40 306q-44 33 2 42c38 3 23-37 5-9q-10 19 28 40"
        />

        <path
          fill="#ff96ae"
          d="M388 36c-8-26 32-25 17-1L390 50q-31-10-21-22 9-8 19 8Z"
        />
      </svg>
      {[2, 11, 0].map((i, k) => (
        <button
          key={i}
          className={"playing c" + k}
          aria-label={
            zodiacNames[profiles[i].zodiac] + " " + types[i].name + " 미리보기"
          }
          onClick={() => onSelect(i)}
        >
          <span className="sign-label">{zodiacNames[profiles[i].zodiac]}</span>
          <Character i={i} />
          <strong>{types[i].name}</strong>
        </button>
      ))}
    </div>
  );
}
