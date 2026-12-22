import { createRoot } from "react-dom/client";
import { lazy, Suspense, useEffect, useState } from "react";
import { Home, Intro } from "./Home";
import { Quiz, Confirmation } from "./Quiz";
import { Dialog } from "./components/ui";
import {
  emptyState,
  makeResult,
  newDraft,
  types,
  type SavedState,
  type Draft,
} from "./lib/model";
import { decodeSaved } from "./lib/persistence";
import "pretendard/dist/web/variable/pretendardvariable.css";
import "./web.css";
import "./card.css";
import "./pages.css";
import "./zodiac.css";
import type { Zodiac } from "./lib/zodiac";
import type { FortuneSession } from "./Fortune";

const Daily = lazy(() =>
  import("./Daily").then((m) => ({ default: m.DailyCutSection })),
);
const Results = lazy(() =>
  import("./Result").then((m) => ({ default: m.Results })),
);
const Fortune = lazy(() => import("./Fortune"));
const Share = lazy(() =>
  import("./Result").then((m) => ({ default: m.Share })),
);
const key = "sajapalja:quiz:v1";
function load() {
  try {
    const report = decodeSaved(localStorage.getItem(key));
    return {
      state: report.state,
      warning:
        report.draftIncompatible || report.resultIncompatible
          ? "이전 기록 일부를 읽을 수 없어요. 새로 시작해 주세요."
          : "",
    };
  } catch {
    return {
      state: emptyState(),
      warning:
        "이 브라우저에서 기록을 읽지 못했어요. 저장 없이도 테스트할 수 있어요.",
    };
  }
}
const current = () => location.hash.slice(1) || "/";
function App() {
  const [route, setRoute] = useState(current);
  const [{ state, warning }, update] = useState(load);
  const [restart, setRestart] = useState(false);
  const [fresh, setFresh] = useState(false);
  // Never put birth inputs in SavedState, browser history or share links.
  const [birthYear, setBirthYear] = useState("");
  const [linked, setLinked] = useState<FortuneSession>();
  const r = state.result,
    d = state.draft;
  const path = route.split("?")[0] || "/";
  const view =
    path === "/quiz" && !d
      ? "/intro"
      : !r && ["/my-result", "/daily", "/share"].includes(path)
        ? "/intro"
        : path;
  const step = view === "/quiz" && d ? d.stage + ":" + d.index : "";
  useEffect(() => {
    const pop = () => {
      setRoute(current());
      setRestart(false);
      setFresh(false);
    };
    window.addEventListener("popstate", pop);
    return () => window.removeEventListener("popstate", pop);
  }, []);
  useEffect(() => {
    document.title =
      ({
        "/fortune": "나의 사주와 2027 월별 운세",
        "/daily": "오늘의 성격 한 컷",
        "/my-result": "내 결과",
        "/share": "결과 공유",
        "/quiz": "성격 테스트",
        "/intro": "시작하기 전에",
      }[view] || "사자성격과 2027 월별 운세") + " | 사자팔자";
    window.scrollTo(0, 0);
    document.querySelector<HTMLElement>("main")?.focus({ preventScroll: true });
  }, [view, step]);
  function go(url: string, replace = false) {
    if (url !== current()) {
      if (replace) history.replaceState(null, "", "#" + url);
      else history.pushState(null, "", "#" + url);
    }
    setFresh(false);
    setRoute(current());
  }
  function save(state: SavedState) {
    let warning = "";
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      warning =
        "이 브라우저에 저장할 수 없어요. 창을 닫으면 이번 기록이 사라질 수 있어요.";
    }
    update({ state, warning });
  }
  function answer(next: Draft) {
    if (next.stage === "ready") {
      save({ schema: 1, result: makeResult(next) });
      go("/my-result", true);
    } else
      save({
        ...state,
        draft: { ...next, updatedAt: new Date().toISOString() },
      });
  }
  function start() {
    if (d || r) setRestart(true);
    else go("/intro");
  }
  function begin(zodiac?: Zodiac, year = "") {
    setBirthYear(year);
    if (year !== birthYear) setLinked(undefined);
    answer({ ...newDraft(), zodiac });
    go("/quiz", true);
  }
  const resume = () => go("/quiz", true);
  function back() {
    if (d && d.index > 0) answer({ ...d, index: d.index - 1 });
    else go("/");
  }
  return (
    <>
      <header>
        <div className="wrap topbar">
          <a
            className="logo"
            href="#/"
            onClick={(e) => {
              e.preventDefault();
              go("/");
            }}
          >
            <img src={import.meta.env.BASE_URL + "symbol.svg"} alt="" />
            사자팔자
          </a>
          <nav>
            {[
              ["/", "성격 테스트"],
              ["/fortune", "2027 운세"],
              ["/my-result", "내 결과"],
            ].map(([url, title], i) => (
              <a
                key={url}
                href={"#" + url}
                aria-current={
                  path === url ||
                  (i === 0 && ["/quiz", "/intro"].includes(path))
                    ? "page"
                    : undefined
                }
                onClick={(e) => {
                  if (!e.ctrlKey && !e.metaKey) {
                    e.preventDefault();
                    go(url);
                  }
                }}
              >
                {i === 2 && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                  >
                    <circle cx="12" cy="7.5" r="4" />
                    <path d="M4 21v-2a8 6 0 0 1 16 0v2" strokeLinecap="round" />
                  </svg>
                )}
                {title}
              </a>
            ))}
          </nav>
        </div>
      </header>
      <main tabIndex={-1}>
        {warning && (
          <aside className="warning" role="status">
            {warning}
          </aside>
        )}
        <Suspense
          fallback={
            <p className="panel" role="status">
              잠시만 기다려 주세요.
            </p>
          }
        >
          {view === "/fortune" ? (
            <Fortune
              result={r}
              go={go}
              initialYear={birthYear}
              linked={linked}
              clearLink={() => setLinked(undefined)}
              addPersonality={(session) => {
                setLinked(session);
                setBirthYear(String(session.chart.solar.year));
                if (d) {
                  if (!d.zodiac)
                    save({ ...state, draft: { ...d, zodiac: session.sign } });
                  go("/quiz");
                } else go("/intro");
              }}
              setSign={(zodiac) => {
                if (r && !r.zodiac)
                  save({ ...state, result: { ...r, zodiac } });
              }}
            />
          ) : view === "/intro" ? (
            <>
              {path !== "/intro" && path !== "/quiz" && (
                <p className="prompt">
                  테스트를 마치면{" "}
                  {path === "/daily" ? "오늘의 한 컷을" : "내 결과를"} 볼 수
                  있어요.
                </p>
              )}
              <Intro
                begin={begin}
                initialYear={linked ? birthYear : undefined}
                goHome={() => go("/")}
                resume={d && !fresh ? resume : undefined}
                hasDraft={!!d}
              />
            </>
          ) : view === "/quiz" && d ? (
            <section className="panel">
              {d.stage === "question" ? (
                <Quiz key={step} draft={d} onChange={answer} onBack={back} />
              ) : d.stage === "ready" ? (
                <button className="button primary" onClick={() => answer(d)}>
                  결과 보기
                </button>
              ) : (
                <Confirmation draft={d} onChange={answer} busy={false} />
              )}
            </section>
          ) : view === "/my-result" && r ? (
            <Results
              result={r}
              start={start}
              go={go}
              onZodiacChange={(zodiac, year = "") => {
                if (year ? year !== birthYear : !zodiac) {
                  setBirthYear(year);
                  setLinked(undefined);
                }
                save({ ...state, result: { ...r, zodiac } });
              }}
            />
          ) : view === "/share" && r ? (
            <Share result={r} go={go} />
          ) : view === "/daily" && r ? (
            <section className="panel daily">
              <p className="kicker">
                {types.find((t) => t.id === r.typeId)!.name}인 나에게
              </p>
              <h1>오늘의 성격 한 컷</h1>
              <Daily typeId={r.typeId} zodiac={r.zodiac} />
              <div className="stack">
                <button
                  className="button primary"
                  onClick={() => go("/my-result")}
                >
                  내 결과 보기
                </button>
                <button
                  className="text-button"
                  onClick={() => (d ? go("/quiz") : start())}
                >
                  {d ? "이어서 답하기" : "다시 해보기"}
                </button>
              </div>
            </section>
          ) : (
            <Home state={state} start={start} navigate={go} />
          )}
        </Suspense>
        {restart && (
          <Dialog
            title={d ? "처음부터 다시 답할까요?" : "다시 해볼까요?"}
            description={
              d
                ? "새로 시작하면 지금까지 고른 답변은 초기화돼요."
                : "새 결과가 나오기 전까지는 지금 결과를 볼 수 있어요."
            }
            confirm="다시 시작하기"
            cancel="취소"
            onConfirm={() => {
              setRestart(false);
              setLinked(undefined);
              setBirthYear("");
              go("/intro");
              setFresh(true);
            }}
            onClose={() => setRestart(false)}
          />
        )}
      </main>
      <footer className="wrap site-bottom">
        <span>© 사자팔자 · 무료 베타</span>
        <a href="mailto:support@itdaworks.com">문의하기</a>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
