import type { Ref } from "react";
import { Kicker } from "./ui";
import { tags, types, type PublicResult } from "../lib/model";
import { typeDetails } from "../lib/result-details";

/** Show personal tag notes only for the local result. */
export function ResultDetails({
  result,
  shared = false,
  ref,
}: {
  result: PublicResult;
  shared?: boolean;
  ref?: Ref<HTMLDivElement>;
}) {
  const t = types.find((type) => type.id === result.typeId)!;
  const story = typeDetails[result.typeId];
  return (
    <div
      className="result-details"
      ref={ref}
      tabIndex={-1}
      role="region"
      aria-label="상세 성향 설명"
    >
      <section>
        <Kicker>이 이름에 담긴 매력</Kicker>
        <h2>{t.hook}</h2>
        {!shared && !story && <p>{t.intro[result.level - 1]}</p>}
        {t.body.split("\n\n").map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </section>
      {story?.sections.map((section) => (
        <section key={section.title}>
          <h2>{section.title}</h2>
          {section.paragraphs.map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </section>
      ))}
      {story && (
        <section aria-label="유형별 Level 설명">
          <Kicker>이 결과의 Level</Kicker>
          <h2>
            Level {result.level} · {t.levelLabels[result.level - 1]}
          </h2>
          <p>
            {
              (shared
                ? story.sharedLevelDescriptions
                : story.levelDescriptions)[result.level - 1]
            }
          </p>
          <p>{story.levelNote}</p>
        </section>
      )}
      {!shared &&
        (result.tags.length ? (
          <section>
            <Kicker>
              {shared ? "함께 담긴 매력 태그" : "당신을 더 닮게 하는 디테일"}
            </Kicker>
            <h2>
              {shared
                ? "이 유형과 함께 확인한 매력"
                : result.tags.length === 2
                  ? "그리고, 당신만의 두 가지 맛."
                  : "당신에게 보인 또 하나의 매력."}
            </h2>
            {story && <p>{story.tagIntro}</p>}
            {result.tags.map((id) => {
              const tag = tags.find((t) => t.id === id)!;
              return (
                <div className="tag-story" key={id}>
                  <h3>{tag.name}</h3>
                  <p>{story?.tagDescriptions[id] ?? tag.body}</p>
                </div>
              );
            })}
          </section>
        ) : story ? (
          <section aria-label="매력 태그 안내">
            <Kicker>당신을 더 닮게 하는 디테일</Kicker>
            <p className="zero-tags">{story.noTags}</p>
          </section>
        ) : (
          <p className="zero-tags">이번에는 유형 중심으로 정리했어요.</p>
        ))}
      {!shared && (
        <section>
          <Kicker>당신을 알아가는 힌트</Kicker>
          {story && <h2>{story.tipTitle}</h2>}
          {t.tip.split("\n\n").map((paragraph, i) => (
            <p key={i}>{paragraph}</p>
          ))}
        </section>
      )}
      {!story && (
        <details>
          <summary>Level은 무슨 뜻인가요?</summary>
          <p>이번 답변에서 유형의 특징이 드러난 정도예요.</p>
          <p>
            Level 1은 다른 모습도 함께, Level 2는 뚜렷하게, Level 3은 해당
            분야에서 고르게 나타났어요. 다른 분야에서도 같은 성격이라는 뜻은
            아니에요.
          </p>
          <p className="level-note">
            Level {result.level} · {t.levelLabels[result.level - 1]}
          </p>
        </details>
      )}
    </div>
  );
}

