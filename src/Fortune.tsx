import { useRef, useState } from "react";
import { Button } from "./components/ui";
import { types, type PublicResult } from "./lib/model";
import { zodiacForYear, zodiacNames, type Zodiac } from "./lib/zodiac";
import { Character } from "./Characters";
import {
  chart,
  branches,
  hasLeapMonth,
  type Birth,
  type Chart,
} from "./lib/pillars";
import { interpret, loveOptions, workOptions } from "./lib/reading";
import "./fortune.css";
import { FortuneShare } from "./FortuneShare";
import { publicFortune } from "./lib/fortune-card";

type BirthFields = {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  branch: string;
};
export type FortuneSession = {
  chart: Chart;
  birth: BirthFields;
  calendar: number;
  kind: number;
  lunarKind?: "lunar" | "leap";
  love: number;
  work: number;
  index: number;
  sign?: Zodiac;
};
type Props = {
  result?: PublicResult;
  initialYear: string;
  linked?: FortuneSession;
  clearLink: () => void;
  addPersonality: (session: FortuneSession) => void;
  go: (url: string) => void;
  setSign: (z: Zodiac) => void;
};
function Select({
  label,
  options,
  value,
  change,
}: {
  label: string;
  options: string[];
  value: number;
  change: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(Number(e.target.value))}>
        {options.map((x, i) => (
          <option key={x} value={i}>
            {x}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Fortune({
  result,
  go,
  setSign,
  initialYear,
  linked,
  clearLink,
  addPersonality,
}: Props) {
  const [birth, setBirth] = useState<BirthFields>(
    linked?.birth ?? {
      year: initialYear,
      month: "",
      day: "",
      hour: "",
      minute: "",
      branch: "자",
    },
  );
  const [calendar, setCalendar] = useState(linked?.calendar ?? 0),
    [kind, setKind] = useState(linked?.kind ?? 0),
    [error, setError] = useState("");
  const [love, setLove] = useState(linked?.love ?? 0),
    [work, setWork] = useState(linked?.work ?? 0);
  const [c, setC] = useState<Chart | undefined>(linked?.chart),
    [index, setIndex] = useState(linked?.index ?? 0);
  const [partial, setPartial] = useState<Chart>();
  const [share, setShare] = useState<"annual" | "monthly">();
  const [lunarKind, setLunarKind] = useState<"lunar" | "leap" | undefined>(
    linked?.lunarKind,
  );
  const [missingKind, setMissingKind] = useState(false);
  const regularRef = useRef<HTMLInputElement>(null);
  const needsChoice =
    calendar === 1 && hasLeapMonth(Number(birth.year), Number(birth.month));
  const minuteRef = useRef<HTMLInputElement>(null);
  const type = types.find((t) => t.id === result?.typeId);
  const back = () => go(result ? "/my-result" : "/");
  const input = (key: keyof typeof birth, label: string, hint: string) => (
    <label>
      {label}
      <input
        ref={key === "minute" ? minuteRef : undefined}
        aria-describedby={
          key === "minute" && partial ? "minute-note" : undefined
        }
        aria-label={label}
        placeholder={hint}
        inputMode="numeric"
        maxLength={hint.length}
        value={birth[key]}
        onChange={(e) => {
          if (key === "year" || key === "month") {
            setLunarKind(undefined);
            setMissingKind(false);
          }
          setBirth({ ...birth, [key]: e.target.value.replace(/[^0-9]/g, "") });
        }}
      />
    </label>
  );
  const context = (
    <div className="two">
      <Select
        label="관계"
        options={loveOptions}
        value={love}
        change={setLove}
      />
      <Select
        label="일과 공부"
        options={workOptions}
        value={work}
        change={setWork}
      />
    </div>
  );
  const start = () => window.scrollTo(0, 0);
  function show(data: Chart) {
    setC(data);
    setPartial(undefined);
    setIndex(0);
    setError("");
    const z = zodiacForYear(String(data.solar.year));
    if (z && result && !result.zodiac) setSign(z);
    start();
  }
  if (!c)
    return (
      <form
        className="panel fortune fields"
        autoComplete="off"
        onChange={() => {
          setError("");
          setPartial(undefined);
        }}
        onSubmit={(e) => {
          e.preventDefault();
          if (needsChoice && !lunarKind) {
            setMissingKind(true);
            regularRef.current?.focus();
            regularRef.current?.scrollIntoView({ block: "center" });
            return;
          }
          try {
            if (kind === 0 && !birth.hour)
              throw Error("태어난 시를 입력하거나 ‘모름’을 선택해 주세요.");
            const time =
              kind === 2
                ? "unknown"
                : kind === 1
                  ? birth.branch
                  : birth.hour.padStart(2, "0") +
                    (birth.minute ? ":" + birth.minute.padStart(2, "0") : "");
            const value: Birth = {
              year: Number(birth.year),
              month: Number(birth.month),
              day: Number(birth.day),
              time,
              calendar:
                calendar === 0
                  ? "solar"
                  : needsChoice && lunarKind === "leap"
                    ? "leap"
                    : "lunar",
            };
            const data = chart(value);
            if (
              kind === 0 &&
              !birth.minute &&
              data.columns.includes(undefined)
            ) {
              setPartial(data);
              minuteRef.current?.focus();
              minuteRef.current?.scrollIntoView({ block: "center" });
              return;
            }
            show(data);
          } catch (e) {
            setError(
              e instanceof Error && /[가-힣]/.test(e.message)
                ? e.message
                : "생년월일과 시각을 다시 확인해 주세요.",
            );
          }
        }}
      >
        <div>
          <p className="kicker">
            {type && result
              ? type.name + " · Level " + result.level
              : "사자팔자 · 무료 운세"}
          </p>
          <h1>
            {result ? "내 성격에 사주를 더하면?" : "내 사주와 2027년 운세"}
          </h1>
          <p>
            태어난 날과 시각을 바탕으로 나의 사주와 2027년 열두 달의 운세를
            풀어드려요.
          </p>
        </div>
        <Select
          label="달력"
          options={["양력", "음력"]}
          value={calendar}
          change={(value) => {
            setCalendar(value);
            setLunarKind(undefined);
            setMissingKind(false);
          }}
        />
        <div className="ymd">
          {input("year", "태어난 해", "YYYY")}
          {input("month", "월", "MM")}
          {input("day", "일", "DD")}
        </div>
        {needsChoice && (
          <div
            className="tint lunar-choice"
            role="radiogroup"
            aria-labelledby="lunar-question"
            aria-required="true"
          >
            <b id="lunar-question">
              {birth.year}년에는 음력 {Number(birth.month)}월이 두 번 있었어요.
              어느 달에 태어나셨나요?
            </b>
            <div className="two">
              {(["lunar", "leap"] as const).map((value) => (
                <label key={value}>
                  <input
                    type="radio"
                    name="lunar-kind"
                    ref={value === "lunar" ? regularRef : undefined}
                    value={value}
                    checked={lunarKind === value}
                    onChange={() => {
                      setLunarKind(value);
                      setMissingKind(false);
                    }}
                  />
                  {value === "lunar" ? "평달" : "윤달"} {Number(birth.month)}월
                </label>
              ))}
            </div>
            {missingKind && (
              <p role="alert">평달과 윤달 중 하나를 선택해 주세요.</p>
            )}
          </div>
        )}
        <Select
          label="태어난 시각 · 한국 출생 기준"
          options={["시각 입력 (24시간제)", "두 시간 단위로 알아요", "모름"]}
          value={kind}
          change={setKind}
        />
        {kind === 0 ? (
          <div className="two">
            {input("hour", "시 (0~23)", "HH")}
            {input("minute", "분 (선택)", "mm")}
          </div>
        ) : kind === 1 ? (
          <label>
            시간대
            <select
              value={birth.branch}
              onChange={(e) => setBirth({ ...birth, branch: e.target.value })}
            >
              {[...branches].map((v, i) => (
                <option key={v} value={v}>
                  {v}시 · {String((i * 2 + 23) % 24).padStart(2, "0")}:00 ~{" "}
                  {String(i * 2).padStart(2, "0")}:59
                </option>
              ))}
            </select>
          </label>
        ) : (
          <small>시주는 비우고 확실히 알 수 있는 부분만 풀어드려요.</small>
        )}
        {partial && (
          <div className="tint">
            <div role="status" id="minute-note">
              <b>이 시간에는 분에 따라 사주가 달라져요.</b>
              <p>
                정확한 분을 알면 입력해 주세요. 모르면 이 시간대에 공통으로
                나타나는 부분만 볼 수 있어요.
              </p>
            </div>
            <button
              type="button"
              className="jump"
              onClick={() => show(partial)}
            >
              분을 모르겠어요 · 공통 부분만 보기
            </button>
          </div>
        )}
        <div>
          <h2>지금 나에게 맞는 이야기</h2>
          <p>
            상황에 맞춰 연애운과 일·사업운의 예시가 달라져요. 나중에 바꿔도
            돼요.
          </p>
        </div>
        {context}
        <div className="tint">
          <b>이 기기에서만 계산해요</b>
          <p>
            생년월일시는 서버로 보내지 않아요. 성격 검사와 이어 볼 때만 이
            화면의 정보를 잠시 기억하고, 새로고침하면 지워요. 성격 검사 결과와
            띠 캐릭터는 이 브라우저에 남아요.
          </p>
        </div>
        {error && <strong role="alert">{error}</strong>}
        <Button type="submit">나의 사자팔자 보기</Button>
        <button type="button" className="text-button" onClick={back}>
          {result ? "성격 결과로 돌아가기" : "홈으로"}
        </button>
      </form>
    );
  const r = interpret(c, result, love, work),
    m = r.calendar[index];
  const year = r.overview;
  const workLabel = ["직장운", "사업운", "학업·취업운"][work];
  const loveLabel = love === 2 ? "대인운" : "연애운";
  function seeMonth(month: number) {
    setIndex(month - 1);
    document.getElementById("months")?.scrollIntoView();
  }
  const combine = () =>
    addPersonality({
      chart: c,
      birth,
      calendar,
      kind,
      lunarKind,
      love,
      work,
      index,
      sign: zodiacForYear(String(c.solar.year)),
    });
  return (
    <div className="fortune report">
      <section className="panel fp-intro">
        <div className="fp-top">
          {result && type ? (
            <Character i={r.index} zodiac={result.zodiac} />
          ) : (
            <img
              className="saju-mark"
              src={import.meta.env.BASE_URL + "symbol.svg"}
              alt=""
            />
          )}
          <div>
            <p className="kicker">
              {result
                ? (result.zodiac ? zodiacNames[result.zodiac] + " · " : "") +
                  "Level " +
                  result.level
                : "사자팔자 · 나의 사주"}
            </p>
            <h1>
              {type ? (
                <>
                  {type.name}의<br />
                  2027 사자팔자
                </>
              ) : (
                "2027년 운세"
              )}
            </h1>
          </div>
        </div>
        <div className="two report-nav">
          <Button
            secondary
            onClick={() => document.getElementById("annual")?.scrollIntoView()}
          >
            2027년 전체운
          </Button>
          <Button secondary onClick={() => seeMonth(index + 1)}>
            월별 운세
          </Button>
        </div>
        <div className="story">
          <p className="kicker">
            {r.mode ? "성격 × 사주 · " + r.mode : "사주로 읽는 나의 강점"}
          </p>
          <h2>{r.axis}</h2>
          {type && result && (
            <p>
              {type.share[result.level - 1]} {r.scene}
            </p>
          )}
          <p>
            {r.note} {r.focus} {r.caution}
          </p>
          {r.tag && (
            <p>
              <b>#{r.tag.name}</b>　{r.tag.body}
            </p>
          )}
          <div className="tint">
            <b>나에게 맞는 한 걸음</b>
            <p>{r.tip}</p>
          </div>
        </div>
        <details className="basis">
          <summary>내 사주팔자와 해석 기준</summary>
          <p>
            양력 {c.solar.year}년 {c.solar.month}월 {c.solar.day}일 · 한국 출생
          </p>
          <div className="pillars">
            {c.columns.map((p, i) => (
              <div key={i}>
                <small>{["태어난 해", "월", "일", "시각"][i]}</small>
                <strong>{p || "—"}</strong>
              </div>
            ))}
          </div>
          <p>
            태어난 날의 첫 글자 ‘{c.day}’ 기준으로 다른 글자와의 관계를 읽어요.{" "}
            {c.repeated ? "여러 번 나타난" : "이번에 중심으로 본"} 관계인 ‘
            {c.dominant}’의 의미는 ‘{r.axis}’예요.
          </p>
          <p>
            한국의 당시 표준시로 계산하고 하루는 자정, 해는 입춘, 달은 절기가
            바뀌는 시점부터 봐요. 지역별 태양시 보정은 하지 않아요. 직접 고른
            캐릭터 띠는 사주의 해와 다를 수 있어요.
          </p>
          {c.columns.includes(undefined) && (
            <p>
              시각을 모르거나 시간대 안에 경계가 있어 확정하기 어려운 기둥은
              제외했어요.
            </p>
          )}
          <p>
            {result &&
              "일치·반전·보완·과잉은 사자성격과 사주를 함께 읽기 위해 만든 분류예요. "}
            운세는 재미와 자기 이해를 위해 가볍게 읽어 주세요.
          </p>
        </details>
      </section>
      <section
        className="panel story"
        id="annual"
        aria-labelledby="annual-heading"
      >
        <h2 id="annual-heading">2027년 전체운</h2>
        <h3 className="year-title">{r.annualTitle}</h3>
        <p>{r.year}</p>
        <Button onClick={() => setShare("annual")}>
          내 사주 결과 카드 공유하기
        </Button>
        <div className="year-flow">
          <div>
            <h3>상반기</h3>
            <p>{year.first}</p>
          </div>
          <div>
            <h3>하반기</h3>
            <p>{year.second}</p>
          </div>
        </div>
        <div className="annual-areas">
          {[
            [loveLabel, year.love],
            [workLabel, year.work],
            ["금전운", year.money],
            ["올해 조심할 점", year.caution],
          ].map(([title, line]) => (
            <div key={title}>
              <h3>{title}</h3>
              <p>{line}</p>
            </div>
          ))}
        </div>
        <h3>눈여겨볼 두 달</h3>
        <div className="year-picks">
          {(
            [
              [year.connect, "함께하기 좋은 달"],
              [year.adjust, "변화에 대비할 달"],
            ] as const
          ).map(([month, label]) => (
            <button key={month} onClick={() => seeMonth(month)}>
              <b>
                {month}월 · {label}
              </b>
              <span>{r.calendar[month - 1].title}</span>
            </button>
          ))}
        </div>
        <details className="basis">
          <summary>전체운은 어떻게 읽었나요?</summary>
          <p>
            2027년 입춘부터 시작되는 정미년의 두 글자를 태어난 날과 비교했어요.
            첫 글자 ‘정’은 한 해의 주제와 분야별 흐름에, 두 번째 글자 ‘미’는
            조심할 점에 반영했어요. 상·하반기는 이 주제를 시기에 맞춰 풀어낸
            제안이에요.
          </p>
          <p>
            열두 달 중 태어난 날의 두 번째 글자와 짝을 이루는 달은 협력의
            기회로, 서로 부딪히는 달은 변화를 살필 때로 읽었어요. 월별 운세에서
            고른 관계와 일의 상황이 전체운에도 반영돼요.
          </p>
        </details>
        {!result && (
          <Button secondary onClick={combine}>
            내 사주에 사자성격 더하기
          </Button>
        )}
      </section>
      <section className="panel" id="months">
        <p className="kicker">2027 · 열두 달 운세</p>
        <h2>어느 달이 궁금하세요?</h2>
        <div className="monthgrid">
          {r.calendar.map((x, i) => (
            <button
              key={i}
              aria-pressed={index === i}
              onClick={() => setIndex(i)}
            >
              {x.month}월
            </button>
          ))}
        </div>
        {context}
        <article className="monthly" aria-live="polite">
          <p className="kicker">
            {m.month}월 · {m.keyword}
          </p>
          <h2>{m.title}</h2>
          <p>{m.lead}</p>
          <div className="lines">
            {[
              [loveLabel, m.love],
              [workLabel, m.work],
              ["금전운", m.money],
              ["조심할 점", m.warn],
            ].map(([title, line]) => (
              <div key={title}>
                <h3>{title}</h3>
                <p>{line}</p>
              </div>
            ))}
          </div>
          <div className="tint">
            <b>
              {type ? type.name + "의 " : ""}
              {m.month}월 실천
            </b>
            <p>
              {m.action} {m.habit}
            </p>
          </div>
          <Button secondary onClick={() => setShare("monthly")}>
            {m.month}월 운세 카드 공유하기
          </Button>
          <details className="basis">
            <summary>{m.month}월은 왜 이렇게 읽었나요?</summary>
            <p>
              {m.month}월 {m.after}일 {m.term} 이후의 흐름을 중심으로 봤어요.
              이달의 두 글자는 {m.pillar}, 태어난 날의 글자와 비교하면 {m.stem}·
              {m.root}로 읽어요. 첫 글자는 기회, 두 번째 글자는 유의할 부분에
              반영했어요.
            </p>
          </details>
        </article>
        <div className="two">
          <Button
            secondary
            disabled={!index}
            onClick={() => {
              setIndex(index - 1);
              document.getElementById("months")?.scrollIntoView();
            }}
          >
            이전 달
          </Button>
          <Button
            onClick={() => {
              setIndex((index + 1) % 12);
              document.getElementById("months")?.scrollIntoView();
            }}
          >
            {index === 11 ? "1월 다시 보기" : index + 2 + "월 보기"}
          </Button>
        </div>
      </section>
      <div className="stack">
        <Button onClick={() => setShare("annual")}>
          2027년 전체운 카드 공유하기
        </Button>
        {result ? (
          <Button onClick={() => go("/share")}>
            성격 카드 공유하고 친구 초대하기
          </Button>
        ) : (
          <Button onClick={combine}>내 사주에 사자성격 더하기</Button>
        )}
        <Button
          secondary
          onClick={() => {
            clearLink();
            setC(undefined);
            start();
          }}
        >
          입력 정보 수정하기
        </Button>
        <button className="text-button" onClick={back}>
          {result ? "성격 결과로 돌아가기" : "홈으로"}
        </button>
        <small>
          운세는 오락용 콘텐츠예요. 중요한 결정은 실제 상황과 확인된 정보를
          바탕으로 내려 주세요.
        </small>
      </div>
      {share && (
        <FortuneShare
          annual={publicFortune(r)}
          monthly={publicFortune(r, index)}
          initial={share}
          close={() => setShare(undefined)}
        />
      )}
    </div>
  );
}
