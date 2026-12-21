import { useCallback, useEffect, useRef, useState } from "react";
import {
  assignmentId,
  seoulDate,
  untilSeoulMidnight,
  type DailyCut,
} from "../lib/daily-cuts";
import { createDailyRepository } from "../lib/daily-platform";
import type { DailyRepository } from "../lib/daily-persistence";

export function useDailyCut(typeId: string) {
  const [today, setToday] = useState(() => seoulDate());
  const [active, setActive] = useState(
    () => document.visibilityState !== "hidden",
  );
  const [attempt, setAttempt] = useState(0);
  const requestKey = typeId + ":" + today + ":" + attempt;
  const [state, setState] = useState<{ requestKey?: string; cut?: DailyCut; error?: string }>({});
  const [viewFailure, setViewFailure] = useState<string>();
  const repository = useRef<DailyRepository | undefined>(undefined);
  const viewAttempt = useRef<string | undefined>(undefined);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      setToday(seoulDate());
      setActive(document.visibilityState !== "hidden");
      clearTimeout(timer);
      timer = setTimeout(update, untilSeoulMidnight());
    };
    timer = setTimeout(update, untilSeoulMidnight());
    document.addEventListener("visibilitychange", update);
    window.addEventListener("focus", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
      window.removeEventListener("focus", update);
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    let alive = true;
    viewAttempt.current = undefined;
    void createDailyRepository()
      .then(async (r) => {
        const cut = await r.getOrCreate(typeId, new Date());
        if (alive) {
          repository.current = r;
          setState({ requestKey, cut });
        }
      })
      .catch(() => {
        if (alive)
          setState({
            requestKey,
            error:
              "이 기기의 한 컷 기록을 불러오거나 보관하지 못했어요. 다시 시도해주세요.",
          });
      });
    return () => {
      alive = false;
    };
  }, [typeId, requestKey, active]);
  const current = state.requestKey === requestKey ? state : undefined;
  const cut =
    current?.cut?.recipientTypeId === typeId && current.cut.date === today
      ? current.cut
      : undefined;
  const markViewed = useCallback(() => {
    if (!cut || !repository.current || document.visibilityState === "hidden")
      return;
    const id = assignmentId(cut);
    if (viewAttempt.current === id) return;
    viewAttempt.current = id;
    void repository.current
      .markViewed(cut)
      .then(() => setViewFailure(undefined))
      .catch(() => setViewFailure(id));
  }, [cut]);
  return {
    cut,
    error: current?.error,
    loading: !cut && !current?.error,
    viewError: !!cut && viewFailure === assignmentId(cut),
    markViewed,
    retry: () => setAttempt((x) => x + 1),
    retryView: () => {
      viewAttempt.current = undefined;
      markViewed();
    },
  };
}
