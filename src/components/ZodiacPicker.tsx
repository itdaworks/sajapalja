import { useRef, useState, type ReactNode } from "react";
import {
  currentYear,
  portrait,
  zodiacForYear,
  zodiacIds,
  zodiacNames,
  type Zodiac,
} from "../lib/zodiac";

export function ZodiacPicker({
  initial,
  initialYear = "",
  typeId,
  onSave,
  action,
  children,
}: {
  initial?: Zodiac;
  initialYear?: string;
  typeId?: string;
  onSave: (zodiac?: Zodiac, year?: string) => void;
  action: string;
  children?: ReactNode;
}) {
  const [manual, setManual] = useState(!!initial);
  const [year, setYear] = useState(initialYear);
  const [choice, choose] = useState(initial);
  const [attempted, setAttempted] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const selected = manual || !year ? choice : zodiacForYear(year);
  const invalid = !manual && year !== "" && !selected;
  const showError = invalid && (attempted || year.length === 4);

  return (
    <form
      autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        if (invalid) {
          setAttempted(true);
          input.current?.focus();
          return;
        }
        onSave(selected, zodiacForYear(year) ? year : undefined);
      }}
    >
      <div className="zodiac-heading">
        <h2 id="zodiac-title">
          내 띠 캐릭터 <small>선택 사항</small>
        </h2>
        {(selected || invalid) && (
          <button
            type="button"
            onClick={() => {
              setYear("");
              choose(undefined);
              setAttempted(false);
            }}
          >
            선택 해제
          </button>
        )}
      </div>
      <p className="zodiac-copy">
        내 띠 동물이 사자성격에 맞춰 변신해요. 결과 카드와 공유 이미지에서 만나
        보세요.
      </p>
      <div className="zodiac-switch" role="group" aria-label="띠 선택 방법">
        <button
          type="button"
          aria-pressed={!manual}
          onClick={() => setManual(false)}
        >
          태어난 해 입력
        </button>
        <button
          type="button"
          aria-pressed={manual}
          onClick={() => {
            if (!manual) choose(selected ?? choice);
            if (invalid) setYear("");
            setManual(true);
          }}
        >
          띠 직접 선택
        </button>
      </div>
      {manual ? (
        <div className="zodiac-grid" role="group" aria-label="나의 띠">
          {zodiacIds.map((id) => (
            <button
              type="button"
              key={id}
              aria-pressed={id === choice}
              onClick={() => {
                choose(id);
                setAttempted(false);
              }}
            >
              <img
                src={portrait(id, typeId ?? "01")}
                alt=""
                width="48"
                height="48"
              />
              {zodiacNames[id]}
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="zodiac-year">
            <input
              ref={input}
              type="text"
              inputMode="numeric"
              maxLength={4}
              autoComplete="off"
              value={year}
              placeholder={selected && !year ? "변경할 연도" : "예) 1999"}
              aria-label="태어난 해"
              aria-invalid={showError}
              aria-describedby="zodiac-guide"
              onChange={(e) => {
                setYear(e.target.value.trim());
                choose(undefined);
                setAttempted(false);
              }}
            />
            <span aria-live="polite">
              {selected && (
                <>
                  <img
                    src={portrait(selected, typeId ?? "01")}
                    alt=""
                    width="44"
                    height="44"
                  />
                  {zodiacNames[selected]}
                </>
              )}
            </span>
          </div>
          <p className="zodiac-help" id="zodiac-guide" aria-live="polite">
            {showError ? (
              <strong>
                1900년부터 {currentYear()}년까지 네 자리로 입력해 주세요.
              </strong>
            ) : (
              "입력한 연도는 사주를 볼 때 자동으로 채워져요. 새로고침하면 지워져요. 띠가 다르면 직접 골라 주세요."
            )}
          </p>
        </>
      )}
      {children}
      <button className="button primary zodiac-save" type="submit">
        {action}
      </button>
    </form>
  );
}

export function ZodiacEditor({
  zodiac,
  typeId,
  onSave,
}: {
  zodiac?: Zodiac;
  typeId: string;
  onSave: (value?: Zodiac, year?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        className="zodiac-edit"
        onClick={() => {
          setOpen(true);
          dialog.current?.showModal();
        }}
      >
        {zodiac ? "띠 변경" : "띠 추가"}
      </button>
      <dialog
        className="zodiac-dialog"
        aria-labelledby="zodiac-title"
        ref={dialog}
        onClose={() => setOpen(false)}
      >
        {open && (
          <ZodiacPicker
            initial={zodiac}
            typeId={typeId}
            action="카드에 적용하기"
            onSave={(value, year) => {
              onSave(value, year);
              dialog.current?.close();
            }}
          />
        )}
        <button className="text-button" onClick={() => dialog.current?.close()}>
          취소
        </button>
      </dialog>
    </>
  );
}
