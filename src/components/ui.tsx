import { portrait, zodiacNames } from "../lib/zodiac";
import { resultArt } from "../lib/result-art";
import { useEffect, useRef, type ReactNode } from "react";
import { Close } from "./icons";
import { shareSummary } from "../lib/sharing";
import { tags, types, type PublicResult } from "../lib/model";

export function Button({
  children,
  secondary = false,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { secondary?: boolean }) {
  return (
    <button
      {...props}
      className={secondary ? "button secondary" : "button primary"}
    >
      {children}
    </button>
  );
}
export function Footer({
  children,
  onBack,
  showBack,
}: {
  children: ReactNode;
  onBack?: () => void;
  showBack?: boolean;
}) {
  return (
    <div className="footer">
      {children}
      {showBack && (
        <button className="text-button" onClick={onBack}>
          이전으로
        </button>
      )}
    </div>
  );
}
export function Kicker({ children }: { children: ReactNode }) {
  return <p className="kicker">{children}</p>;
}
export function BrandMark() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 64 64"
      className="brand-mark"
      fill="none"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="18"
        stroke="currentColor"
        strokeWidth="2"
      />
      <path d="M32 2v60M2 32h60" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="17" cy="17" r="5" fill="currentColor" />
      <path
        d="m42 13 9 9m0-9-9 9M12 44c3 7 9 7 12 0m19-1h8m-8 6h8"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function NameTiles({
  name,
  decorative = false,
}: {
  name: string;
  decorative?: boolean;
}) {
  return (
    <div
      className="name-tiles"
      role={decorative ? undefined : "img"}
      aria-label={decorative ? undefined : name}
      aria-hidden={decorative || undefined}
    >
      {[...name].map((c, i) => (
        <span aria-hidden="true" key={i}>
          {c}
        </span>
      ))}
    </div>
  );
}
export function ResultCard({
  result,
  shared = false,
  showTags = true,
}: {
  result: PublicResult;
  shared?: boolean;
  showTags?: boolean;
}) {
  const t = types.find((t) => t.id === result.typeId)!;
  const art = resultArt[t.id];
  const animal = result.zodiac && zodiacNames[result.zodiac];
  const caption = {
    관계: "사람을 잇는 매력",
    경험: "즐거움을 찾는 매력",
    성취: "해내는 나의 방식",
  }[t.domain];
  return (
    <article
      className="result-card"
      data-domain={t.domain}
      data-type={t.id}
      data-art="illustrated"
      aria-label={t.name + " 성격 카드"}
    >
      <img
        className="card-background-image"
        src={art.background}
        alt=""
        aria-hidden="true"
        decoding="async"
      />
      <div className="card-top">
        <span className="card-brand">
          <BrandMark />
          사자성격
        </span>
        {animal && <span className="card-animal">{animal}</span>}
      </div>
      <div className="card-portrait">
        {result.zodiac ? (
          <img
            className="card-character"
            src={portrait(result.zodiac, t.id)}
            alt={animal + " " + t.name + " 캐릭터"}
            width="168"
            height="168"
          />
        ) : (
          <img
            className="card-artwork card-pictogram"
            src={art.pictogram}
            alt=""
            aria-hidden="true"
            width="104"
            height="104"
          />
        )}
        <NameTiles name={t.name} />
      </div>
      <div className="card-level">
        <span>Level {result.level}</span>
        <span>{t.levelLabels[result.level - 1]}</span>
      </div>
      <p className="card-line">{shareSummary(result)}</p>
      {showTags && !shared && result.tags.length > 0 && (
        <div className="chips">
          {result.tags.map((id) => (
            <span key={id}>{tags.find((t) => t.id === id)!.name}</span>
          ))}
        </div>
      )}
      <div className="card-bottom">
        <span className="card-caption">{caption}</span>
        <img
          className="card-seal"
          src={art.seal}
          alt=""
          aria-hidden="true"
          width="68"
          height="68"
        />
      </div>
    </article>
  );
}

export function Dialog({
  title,
  description,
  confirm,
  cancel,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirm: string;
  cancel: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby="confirmation-title"
      aria-describedby="confirmation-description"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-content">
        <button
          className="icon-button close-dialog"
          aria-label="닫기"
          onClick={onClose}
        >
          <Close size={22} />
        </button>
        <h2 id="confirmation-title">{title}</h2>
        <p id="confirmation-description">{description}</p>
        <div className="stack">
          <Button onClick={onConfirm}>{confirm}</Button>
          <Button secondary onClick={onClose} autoFocus>
            {cancel}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
