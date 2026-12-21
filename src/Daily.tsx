import { useEffect, useRef } from "react";
import { Button } from "./components/ui";
import { types } from "./lib/model";
import { Character, profiles, Spark } from "./Characters";
import { zodiacNames, type Zodiac } from "./lib/zodiac";
import { resultArt } from "./lib/result-art";
import { useDailyCut } from "./hooks/useDailyCut";

export function DailyCutSection({
  typeId,
  zodiac,
}: {
  typeId: string;
  zodiac?: Zodiac;
}) {
  const { cut, error, loading, viewError, markViewed, retry, retryView } =
    useDailyCut(typeId);
  const area = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!cut || !area.current) return;
    const visible = () => {
      if (document.visibilityState !== "hidden") markViewed();
    };
    let intersecting = false;
    const onVisibility = () => {
      if (intersecting) visible();
    };
    if (typeof IntersectionObserver === "undefined") {
      visible();
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        intersecting = entries.some(
          (e) => e.isIntersecting && e.intersectionRatio >= 0.15,
        );
        if (intersecting) visible();
      },
      { threshold: 0.15 },
    );
    observer.observe(area.current);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [cut, markViewed]);
  if (loading)
    return (
      <section className="daily-status" aria-busy="true">
        <p role="status">오늘 빌려볼 매력을 고르고 있어요.</p>
      </section>
    );
  if (error || !cut)
    return (
      <section className="daily-status">
        <p role="alert">{error}</p>
        <Button secondary onClick={retry}>
          한 컷 다시 불러오기
        </Button>
      </section>
    );
  const donorIndex = types.findIndex((t) => t.id === cut.borrowedTypeId);
  const donor = types[donorIndex];
  const profile = profiles[donorIndex];
  const [year, month, day] = cut.date.split("-");
  return (
    <section ref={area} className="daily-cut" aria-label="오늘의 제안">
      <div className="daily-meta">
        <time dateTime={cut.date}>
          {year}년 {Number(month)}월 {Number(day)}일
        </time>
        <span>{cut.isReview ? "다시 꺼낸 한 컷" : "오늘 빌려온 매력"}</span>
      </div>
      <div className="daily-donor" style={{ backgroundColor: profile.color }}>
        {zodiac ? (
          <div className="daily-portrait">
            <Spark className="daily-glint" />
            <Character key={zodiac + donor.id} i={donorIndex} zodiac={zodiac} />
            <Spark className="daily-glint" />
          </div>
        ) : (
          <img
            className="daily-icon"
            src={resultArt[donor.id].pictogram}
            alt=""
          />
        )}
        <div className="daily-identity">
          {zodiac && <span className="daily-sign">{zodiacNames[zodiac]}</span>}
          <strong>{donor.name}</strong>
          <span className="daily-trait">{profile.caption}</span>
        </div>
      </div>
      <h2>{cut.title}</h2>
      <p className="daily-lead">{cut.lead}</p>
      <p>{cut.context}</p>
      <div className="daily-mission">
        <h3>오늘의 작은 제안</h3>
        <p>{cut.mission}</p>
      </div>
      <div className="daily-nudge">
        <span>다정한 잔소리</span>
        <p>{cut.gentleNudge}</p>
      </div>
      <p className="daily-footnote">
        내게 맞는 장면이 있을 때만 해봐요. 오늘의 제안이 내 성격이나 Level을
        바꾸지는 않아요.
      </p>
      {viewError && (
        <div className="daily-view-error" role="status">
          <p>본 기록을 보관하지 못했어요. 한 컷은 그대로 읽을 수 있어요.</p>
          <button className="text-button" onClick={retryView}>
            본 기록 다시 보관하기
          </button>
        </div>
      )}
    </section>
  );
}
