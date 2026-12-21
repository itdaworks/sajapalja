import { Button, BrandMark, Footer, Kicker } from "./components/ui";
import {
  complete,
  confirmationBack,
  domainCandidates,
  enterConfirmation,
  modeCandidates,
  questions,
  selectedDomain,
  updateAnswer,
  toggleAnswer,
  validAnswer,
  type Domain,
  type Draft,
  type Mode,
} from "./lib/model";
export function Quiz({
  draft,
  onChange,
  onBack,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  onBack: () => void;
}) {
  const q = questions[draft.index],
    a = draft.answers[q.id] ?? [],
    multi = q.kind === "태그";
  return (
    <div className="quiz">
      <div className="progress-label">
        <span>일상의 장면을 골라주세요</span>
        <strong>
          {draft.index + 1} <span>/ 24</span>
        </strong>
      </div>
      <progress
        value={draft.index}
        max={24}
        aria-label={`기본 질문 ${draft.index + 1}번, 24개 중 ${draft.index}개 완료`}
      />
      {draft.index >= 8 && (
        <aside className="pacer" role="status" aria-live="polite">
          <BrandMark />
          <div>
            <span>
              {draft.index < 16
                ? "첫 반환점을 지났어요"
                : "이제 마지막 구간이에요"}
            </span>
            <strong>
              {draft.index < 16
                ? "일상 장면이 하나씩 모이고 있어요."
                : `기본 질문은 ${24 - draft.index}개 남았어요. 다음 장면도 골라볼까요?`}
            </strong>
          </div>
        </aside>
      )}
      <div className="question-heading">
        <Kicker>
          장면 {String(q.id).padStart(2, "0")} · {q.title}
        </Kicker>
        <h1 tabIndex={-1}>{q.stem}</h1>
        <p>
          {multi
            ? "최근 한 달, 실제로 한 행동을 모두 골라주세요."
            : "평소의 나와 가까운 하나를 골라주세요."}
        </p>
      </div>
      <div
        role={multi ? "group" : "radiogroup"}
        aria-label={q.stem}
        className="choices"
      >
        {[...q.choices, ...(multi ? ["해당하는 행동 없음."] : [])].map(
          (text, i) => (
            <button
              key={i}
              role={multi ? "checkbox" : "radio"}
              aria-checked={a.includes(i)}
              className={`choice ${a.includes(i) ? "selected" : ""} ${i === 4 ? "none-choice" : ""}`}
              onClick={() =>
                onChange(updateAnswer(draft, q, toggleAnswer(q, a, i)))
              }
            >
              <span
                className={`selection-mark ${multi ? "square" : ""}`}
                aria-hidden="true"
              >
                {a.includes(i) && (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
                    <path
                      d="m5 12 4 4L19 6"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </span>
              <span>{text}</span>
            </button>
          ),
        )}
      </div>
      <Footer onBack={onBack} showBack>
        <Button
          disabled={!validAnswer(q, a)}
          onClick={() =>
            onChange(
              draft.index === 23 && complete(draft.answers)
                ? enterConfirmation(draft)
                : { ...draft, index: draft.index + 1 },
            )
          }
        >
          {draft.index === 23 ? "답변 마치기" : "다음 장면"}
        </Button>
      </Footer>
    </div>
  );
}
const domainLines: Record<Domain, string> = {
  관계: "함께하고 싶은 사람과 연결을 이어가는 시간",
  경험: "궁금한 즐거움과 내 취향을 알아가는 시간",
  성취: "내가 해내고 싶은 일을 진전시키는 시간",
};
const modeStems: Record<Domain, string> = {
  관계: "사람들과 관계를 이어갈 때, 더 익숙한 방식은?",
  경험: "좋아하는 분야를 다음에도 즐긴다면, 더 익숙한 방식은?",
  성취: "과제나 목표를 다음 단계로 이어갈 때, 더 익숙한 방식은?",
};
const modeLines: Record<Domain, string[]> = {
  관계: [
    "여러 사람에게 먼저 접점을 만든다.",
    "여러 사람의 반응을 살펴 접점을 찾는다.",
    "한 사람에게 먼저 다가가 접점을 깊게 만든다.",
    "한 사람과 알아가는 시간을 조금씩 쌓는다.",
  ],
  경험: [
    "여러 새로운 것을 직접 접해본다.",
    "여러 후보의 특징을 비교한다.",
    "좋아하는 대상에 직접 참여한다.",
    "좋아하는 대상을 자세히 음미한다.",
  ],
  성취: [
    "여러 방법을 작게 시험한다.",
    "여러 경로와 변수를 비교한다.",
    "정한 결과를 직접 고치며 다듬는다.",
    "정한 목표의 조건과 준비를 쌓는다.",
  ],
};
export function Confirmation({
  draft,
  onChange,
  busy,
}: {
  draft: Draft;
  onChange: (d: Draft) => void;
  busy: boolean;
}) {
  const domain = selectedDomain(draft);
  const options =
    draft.stage === "domain"
      ? domainCandidates(draft.answers).map((d) => ({
          key: d,
          text: domainLines[d],
        }))
      : domain
        ? modeCandidates(draft.answers, domain).map((m) => ({
            key: String(m),
            text: modeLines[domain][m],
          }))
        : [];
  const selection =
    draft.stage === "domain" ? draft.domain : String(draft.mode);
  function choose(key: string) {
    if (draft.stage === "domain") {
      const next = key as Domain;
      onChange(
        next === draft.domain
          ? draft
          : { ...draft, domain: next, mode: undefined, tagIds: undefined },
      );
    } else {
      const next = Number(key) as Mode;
      onChange(
        next === draft.mode
          ? draft
          : { ...draft, mode: next, tagIds: undefined },
      );
    }
  }
  return (
    <div className="confirmation">
      <div className="phase-label">
        <span>기본 질문 완료</span>
        <span>유형 확인</span>
      </div>
      <div className="phase-track">
        <span />
        <span className={draft.stage === "mode" ? "filled" : ""} />
      </div>
      <div className="question-heading">
        <Kicker>마지막으로, 나다운 쪽에 한 표</Kicker>
        <h1>
          {draft.stage === "domain"
            ? "다음에 한 번 더 시간을 쓸 수 있다면, 더 마음이 가는 쪽은?"
            : modeStems[domain!]}
        </h1>
        <p>마지막으로, 당신에게 더 가까운 쪽을 확인할게요.</p>
      </div>
      <div className="choices" role="radiogroup" aria-label="더 가까운 모습">
        {options.map((o) => (
          <button
            key={o.key}
            role="radio"
            aria-checked={selection === o.key}
            className={"choice " + (selection === o.key ? "selected" : "")}
            onClick={() => choose(o.key)}
          >
            <span className="selection-mark" aria-hidden="true" />
            <span>{o.text}</span>
          </button>
        ))}
      </div>
      <Footer onBack={() => onChange(confirmationBack(draft))} showBack>
        <Button
          disabled={busy || !options.some((o) => o.key === selection)}
          onClick={() => onChange(enterConfirmation(draft))}
        >
          {busy ? "결과를 보관하고 있어요" : "이 모습으로 계속"}
        </Button>
      </Footer>
    </div>
  );
}
