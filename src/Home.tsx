import { useRef, useEffect, useState } from "react";
import { types, type SavedState } from "./lib/model";
import { Deck, Character, profiles, Spark } from "./Characters";
import { ChevronLeft, ChevronRight, Close } from "./components/icons";
import { ZodiacPicker } from "./components/ZodiacPicker";
import { zodiacIds, zodiacNames, type Zodiac } from "./lib/zodiac";
export function Arrow() {
  return (
    <svg
      aria-hidden="true"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 12h16m-7-7 7 7-7 7" />
    </svg>
  );
}
type Actions = {
  state: SavedState;
  start: () => void;
  navigate: (url: string) => void;
};
export function Home({ state, start, navigate }: Actions) {
  const [selected, setSelected] = useState<number>();
  const [ends, setEnds] = useState([true, false]);
  const rail = useRef<HTMLDivElement>(null);
  const d = state.draft,
    r = state.result;
  const label = d ? "이어서 답하기" : r ? "내 결과 보기" : "사자성격 검사하기";
  useEffect(() => {
    const track = rail.current!;
    function sync() {
      setEnds([
        track.scrollLeft < 2,
        track.scrollLeft + track.clientWidth >= track.scrollWidth - 2,
      ]);
    }
    const obs = new ResizeObserver(sync);
    obs.observe(track);
    sync();
    track.addEventListener("scroll", sync);
    return () => {
      obs.disconnect();
      track.removeEventListener("scroll", sync);
    };
  }, []);
  function move(dir: number) {
    const el = rail.current!;
    el.scrollBy({
      left:
        dir *
        ((el.children[1] as HTMLElement).offsetLeft -
          (el.children[0] as HTMLElement).offsetLeft),
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <h1>
              내 성격과
              <br />
              <em>2027 운세</em>는?
            </h1>
            <p>
              생년월일시로 <b>열두 달 운세</b>를 보고
              <br />네 글자 성격과도 맞춰 보세요.
            </p>
          </div>
          <Deck onSelect={setSelected} />
          <div className="hero-go">
            <button
              className="button primary saju-start"
              onClick={() => navigate("/fortune")}
            >
              사주와 2027 운세 보기 <Arrow />
            </button>
            <button
              className="cta"
              onClick={() =>
                d ? navigate("/quiz") : r ? navigate("/my-result") : start()
              }
            >
              {label}
              <Arrow />
            </button>
            {(!r || d) && (
              <div className="info">
                <span>
                  <svg viewBox="0 0 24 24">
                    <rect x="4" y="4" width="16" height="18" rx="3" />
                    <rect
                      x="9"
                      y="2"
                      width="6"
                      height="4"
                      rx="1"
                      fill="#f4f1ff"
                    />
                    <path d="M9 11h6m-6 5h4" />
                  </svg>
                  {d
                    ? Object.keys(d.answers).length + " / 24문항"
                    : "총 24문항"}
                </span>
                <span>
                  <svg viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  약 3분
                </span>
              </div>
            )}
            {(d || r) && (
              <button className="text-button restart" onClick={start}>
                {d ? "처음부터 다시 하기" : "다시 해보기"}
              </button>
            )}
          </div>
        </div>
      </section>
      <section className="wrap collection" id="types">
        <div className="section-head">
          <h2>
            <Spark />
            12가지 사자성격
          </h2>
          <div className="controls">
            <button
              aria-label="이전 유형"
              disabled={ends[0]}
              onClick={() => move(-1)}
            >
              <ChevronLeft size={21} />
            </button>
            <button
              aria-label="다음 유형"
              disabled={ends[1]}
              onClick={() => move(1)}
            >
              <ChevronRight size={21} />
            </button>
          </div>
        </div>
        <div className="strip" ref={rail}>
          {types.map((t, i) => (
            <button
              className="sample"
              key={t.id}
              onClick={() => setSelected(i)}
              style={{ background: profiles[i].color }}
            >
              <Character i={i} lazy />
              <span className="sample-sign">
                {zodiacNames[profiles[i].zodiac]}
              </span>
              <strong>{t.name}</strong>
              <span>{profiles[i].caption}</span>
            </button>
          ))}
        </div>
      </section>
      {selected !== undefined && (
        <Preview
          i={selected}
          close={() => setSelected(undefined)}
          action={() => {
            setSelected(undefined);
            d ? navigate("/quiz") : start();
          }}
          label={d ? "이어서 답하기" : r ? "다시 해보기" : label}
        />
      )}
    </>
  );
}
function Preview({
  i,
  close,
  action,
  label,
}: {
  i: number;
  close: () => void;
  action: () => void;
  label: string;
}) {
  const [zodiac, setZodiac] = useState<Zodiac>(profiles[i].zodiac);
  const step = (delta: number) =>
    setZodiac(
      (current) =>
        zodiacIds[
          (zodiacIds.indexOf(current) + delta + zodiacIds.length) %
            zodiacIds.length
        ],
    );
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => el.close();
  }, []);
  const t = types[i];
  return (
    <dialog
      ref={dialog}
      className="preview"
      onCancel={close}
      onClick={(e) => {
        if (e.target === dialog.current) close();
      }}
      aria-labelledby="preview-name"
    >
      <div>
        <div className="sample-head" style={{ background: profiles[i].color }}>
          <button
            className="close-dialog icon-button"
            onClick={close}
            aria-label="닫기"
          >
            <Close size={23} />
          </button>
          <div className="controls preview-signs">
            <button onClick={() => step(-1)} aria-label="이전 띠">
              <ChevronLeft size={21} />
            </button>
            <Character key={zodiac} i={i} zodiac={zodiac} />
            <button onClick={() => step(1)} aria-label="다음 띠">
              <ChevronRight size={21} />
            </button>
          </div>
          <div className="sign-hint">다른 띠로 미리보기</div>
        </div>
        <div className="sample-body">
          <h2 id="preview-name" aria-live="polite">
            <span>{zodiacNames[zodiac]}</span> {t.name}
          </h2>
          <p>{t.hook}</p>
          <button className="button primary" onClick={action}>
            {label}
          </button>
        </div>
      </div>
    </dialog>
  );
}
export function Intro({
  begin,
  initialYear,
  resume,
  goHome,
  hasDraft,
}: {
  begin: (zodiac?: Zodiac, year?: string) => void;
  initialYear?: string;
  resume?: () => void;
  goHome: () => void;
  hasDraft: boolean;
}) {
  return (
    <section className="panel intro">
      <p className="kicker">시작하기 전에</p>
      <h1>나를 닮은 네 글자는?</h1>
      <p className="intro-summary">
        일상 속 24가지 장면에서 나다운 답을 골라 보세요. MBTI와 달리 평소 행동과
        관심사로 12가지 사자성격 중 하나를 찾아드려요. 결과가 나오면
        생년월일시로 2027년 월별 운세도 볼 수 있어요.
      </p>
      <details className="intro-more">
        <summary>테스트와 결과 안내</summary>
        <p>
          여러 개를 고르는 질문도 있어요. 성향이 드러난 정도는 3단계로, 자주
          보인 특징은 최대 두 개의 매력 태그로 알려드려요. 재미로 즐기고 친구와
          카드를 나눠 보세요. 매일 ‘오늘의 성격 한 컷’도 만날 수 있어요.
        </p>
        <p>
          진행 상황과 최신 결과는 이 브라우저에 보관돼요. 띠는 채점에 영향을
          주지 않아요.
        </p>
      </details>
      {resume ? (
        <button className="button primary" onClick={resume}>
          이어서 답하기
        </button>
      ) : (
        <ZodiacPicker
          initialYear={initialYear}
          onSave={begin}
          action="24문항 시작하기"
        >
          {hasDraft && (
            <p className="note">
              새로 시작하면 지금까지 고른 답변이 초기화돼요.
            </p>
          )}
        </ZodiacPicker>
      )}
      <button className="text-button" onClick={goHome}>
        홈으로
      </button>
    </section>
  );
}
