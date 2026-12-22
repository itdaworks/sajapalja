import { useEffect, useRef, useState } from "react";
import { Close } from "./components/icons";
import { Button } from "./components/ui";
import { createFortuneCard, type PublicFortune } from "./lib/fortune-card";
import type { CardImage } from "./lib/card-image";

type Period = "annual" | "monthly";
type Props = {
  annual: PublicFortune;
  monthly: PublicFortune;
  initial: Period;
  close: () => void;
};

export function FortuneShare({ annual, monthly, initial, close }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [period, setPeriod] = useState<Period>(initial);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      className="fortune-share"
      aria-labelledby="share-heading"
      ref={ref}
      onClose={close}
    >
      <button
        className="icon-button close-dialog"
        aria-label="닫기"
        onClick={() => ref.current?.close()}
      >
        <Close size={23} />
      </button>
      <h2 id="share-heading">내 운세 카드 공유하기</h2>
      <div className="two choose-card">
        <button
          aria-pressed={period === "annual"}
          onClick={() => setPeriod("annual")}
        >
          2027년 전체운
        </button>
        <button
          aria-pressed={period === "monthly"}
          onClick={() => setPeriod("monthly")}
        >
          {monthly.period.replace("2027년 ", "")}
        </button>
      </div>
      <CardPreview key={period} card={period === "annual" ? annual : monthly} />
    </dialog>
  );
}
function CardPreview({ card }: { card: PublicFortune }) {
  const [image, setImage] = useState<CardImage>();
  const [attempt, retry] = useState(0);
  const [error, setError] = useState(false);
  const [note, setNote] = useState("");
  const [link, setLink] = useState("");
  useEffect(() => {
    let active = true;
    createFortuneCard(card)
      .then((value) => {
        if (active) setImage(value);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [card, attempt]);
  let canSend = false;
  try {
    canSend =
      !!image &&
      typeof navigator.share === "function" &&
      !!navigator.canShare?.({ files: [image.file] });
  } catch {
    canSend = false;
  }
  async function send(file: File) {
    try {
      await navigator.share({
        files: [file],
        title: "사자팔자 · " + card.period,
      });
      setNote("");
    } catch (e) {
      if ((e as Error).name !== "AbortError")
        setNote("이미지를 저장한 뒤 친구에게 보내 주세요.");
    }
  }
  async function copyInvite() {
    const url = new URL("./#/fortune", location.href).href;
    try {
      await navigator.clipboard.writeText(url);
      setNote("친구가 직접 운세를 볼 수 있는 초대 링크를 복사했어요.");
    } catch {
      setLink(url);
      setNote("아래 초대 링크를 선택해 복사해 주세요.");
    }
  }
  return (
    <>
      {image ? (
        <img
          src={image.dataUrl}
          className="fortune-preview"
          alt={[
            card.period,
            card.title,
            card.label,
            card.summary,
            card.advice,
          ].join(" · ")}
        />
      ) : error ? (
        <Button
          secondary
          onClick={() => {
            setError(false);
            retry((n) => n + 1);
          }}
        >
          이미지 다시 만들기
        </Button>
      ) : (
        <p role="status">카드를 만들고 있어요.</p>
      )}
      <p className="card-notice">
        카드에는 보이는 내용만 담겨요. 생년월일시와 띠, 사주 원문은 들어가지
        않아요.
      </p>
      {image && (
        <div className="card-actions">
          {canSend && (
            <Button onClick={() => send(image.file)}>이미지 공유하기</Button>
          )}
          <a
            className={canSend ? "button secondary" : "button primary"}
            href={image.dataUrl}
            download={image.file.name}
          >
            카드 이미지 저장
          </a>
        </div>
      )}
      {image && !canSend && (
        <small>이미지를 저장하거나 길게 눌러 친구에게 보내세요.</small>
      )}
      <button className="jump" onClick={copyInvite}>
        친구용 운세 시작 링크 복사
      </button>
      {note && <p role="status">{note}</p>}
      {link && (
        <input
          aria-label="운세 시작 링크"
          value={link}
          readOnly
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </>
  );
}
