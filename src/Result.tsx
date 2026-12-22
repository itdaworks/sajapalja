import { ZodiacEditor } from "./components/ZodiacPicker";
import type { Zodiac } from "./lib/zodiac";
import { useState, useRef, useEffect } from "react";
import { ResultCard, Button } from "./components/ui";
import { ResultDetails } from "./components/ResultDetails";
import { createCardImage, type CardImage } from "./lib/card-image";
import type { PublicResult } from "./lib/model";
type Nav = (url: string) => void;
export function Results({
  result,
  go,
  start,
  shared = false,
  onZodiacChange,
}: {
  result: PublicResult;
  go: Nav;
  start: () => void;
  shared?: boolean;
  onZodiacChange?: (value?: Zodiac, year?: string) => void;
}) {
  return (
    <div className="wrap results">
      <div className="sticky">
        <div className="result-title">
          <h1>{shared ? "친구의 사자성격" : "나의 사자성격"}</h1>
          {!shared && onZodiacChange && (
            <ZodiacEditor
              zodiac={result.zodiac}
              typeId={result.typeId}
              onSave={onZodiacChange}
            />
          )}
        </div>
        <ResultCard result={result} shared={shared} />
        <div className="stack">
          {shared ? (
            <Button onClick={() => go("/")}>내 사자성격 찾기</Button>
          ) : (
            <>
              <Button onClick={() => go("/fortune")}>
                내 사주와 2027 월별 운세 보기
              </Button>
              <Button secondary onClick={() => go("/share")}>
                성격 카드 공유하기
              </Button>
              <Button secondary onClick={() => go("/daily")}>
                오늘의 성격 한 컷 보기
              </Button>
              <button className="text-button" onClick={start}>
                다시 해보기
              </button>
            </>
          )}
        </div>
      </div>
      <div>
        <ResultDetails result={result} shared={shared} />
        <Button onClick={() => go(shared ? "/" : "/fortune")}>
          {shared ? "내 사자성격 찾기" : "내 사주와 2027 월별 운세 보기"}
        </Button>
      </div>
    </div>
  );
}
export function Share({ result, go }: { result: PublicResult; go: Nav }) {
  const ref = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<CardImage>();
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    createCardImage(ref.current!.querySelector("article")!, result)
      .then((img) => {
        if (live) setImage(img);
      })
      .catch(() => {
        if (live) setErr(true);
      });
    return () => {
      live = false;
    };
  }, [result, attempt]);
  async function copy() {
    setBusy(true);
    try {
      const url = new URL("./", location.href).href;
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        setNote("초대 링크를 복사했어요.");
      } catch {
        setNote("아래 주소를 선택해서 복사해 주세요.");
      }
    } catch {
      setNote("링크를 만들지 못했어요. 다시 시도하거나 카드를 저장해 주세요.");
    } finally {
      setBusy(false);
    }
  }
  async function send(data: ShareData) {
    try {
      await navigator.share(data);
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setNote("공유할 수 없어요. 링크를 복사하거나 이미지를 저장해 주세요.");
    }
  }
  return (
    <div className="wrap sharing">
      <div ref={ref} className="preview-image">
        <ResultCard result={result} showTags={false} />
        {image && (
          <img src={image.dataUrl} alt="저장할 성격 카드" className="png" />
        )}
      </div>
      <section className="stack">
        <h1>내 사자성격 공유하기</h1>
        <p>
          {result.zodiac
            ? "친구에게는 띠 캐릭터와 유형, 레벨이 보여요."
            : "친구에게는 유형과 레벨만 보여요."}{" "}
          초대 링크는 테스트 첫 화면으로 연결돼요. 생년월일시와 사주 결과는
          공유되지 않아요.
        </p>
        {image ? (
          <>
            <a
              className="button primary"
              href={image.dataUrl}
              download={image.file.name}
            >
              카드 이미지 저장
            </a>
            {canShare(image.file) && (
              <Button
                secondary
                onClick={() =>
                  send({ title: "내 사자성격", files: [image.file] })
                }
              >
                이미지 공유하기
              </Button>
            )}
          </>
        ) : err ? (
          <Button
            onClick={() => {
              setErr(false);
              retry((n) => n + 1);
            }}
          >
            카드 이미지 다시 만들기
          </Button>
        ) : (
          <p role="status">카드 이미지를 만들고 있어요.</p>
        )}
        <Button secondary onClick={copy} disabled={busy}>
          {busy ? "링크를 만들고 있어요" : "테스트 초대 링크 복사"}
        </Button>
        <p role="status">{note}</p>
        {link && (
          <>
            <input
              aria-label="공유 링크"
              readOnly
              value={link}
              onFocus={(e) => e.target.select()}
            />
            {typeof navigator.share === "function" && (
              <Button
                secondary
                onClick={() =>
                  send({
                    text:
                      "나의 네 글자 성격과 2027 월별 운세를 알아보세요. " +
                      link,
                  })
                }
              >
                친구에게 테스트 보내기
              </Button>
            )}
          </>
        )}
        <button className="text-button" onClick={() => go("/my-result")}>
          결과로 돌아가기
        </button>
      </section>
    </div>
  );
}

function canShare(file: File) {
  try {
    return navigator.canShare?.({ files: [file] }) ?? false;
  } catch {
    return false;
  }
}
