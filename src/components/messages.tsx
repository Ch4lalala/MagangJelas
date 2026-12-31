"use client";

import {
  IconAlertTriangle,
  IconArrowBackUp,
  IconInfoCircle,
  IconRefresh,
  IconX,
} from "@tabler/icons-react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

const UNDO_SECONDS = 10;

type Message = {
  text: string;
  takesFocus?: boolean;
} & (
  | { kind: "undo" | "failed"; onAction: () => void }
  | { kind: "info"; onAction?: undefined }
);

// Pesan lama dengan id yang sama diganti, atau ditutup kalau tidak ada gantinya
type SetMessage = (id: string, message?: Message) => void;

const MessagesContext = createContext<SetMessage>(() => {});
export const useSetMessage = () => useContext(MessagesContext);

function Countdown({ secondsLeft }: { secondsLeft: number }) {
  return (
    <span
      aria-hidden
      className="relative flex size-8 shrink-0 items-center justify-center font-bold text-small"
    >
      <svg
        viewBox="0 0 32 32"
        className="-rotate-90 absolute inset-0 fill-none stroke-3 stroke-panel"
      >
        <title>Sisa waktu</title>
        <circle cx="16" cy="16" r="14.5" className="opacity-25" />
        <circle
          cx="16"
          cy="16"
          r="14.5"
          pathLength={UNDO_SECONDS}
          strokeDasharray={UNDO_SECONDS}
          strokeDashoffset={UNDO_SECONDS - secondsLeft}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      {secondsLeft}
    </span>
  );
}

function MessageBox({
  id,
  message: { kind, text, onAction, takesFocus },
  setMessage,
}: {
  id: string;
  message: Message;
  setMessage: SetMessage;
}) {
  const [secondsLeft, setSecondsLeft] = useState(UNDO_SECONDS);
  const [isPointed, setIsPointed] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const actionButton = useRef<HTMLButtonElement>(null);
  const isUndo = kind === "undo";
  const isCounting = isUndo && !isPointed && !isFocused;
  const ActionIcon = isUndo ? IconArrowBackUp : IconRefresh;

  useEffect(() => {
    if (takesFocus) actionButton.current?.focus();
  }, [takesFocus]);

  useEffect(() => {
    if (!isCounting) return;
    const timer = setTimeout(() => {
      if (secondsLeft > 1) setSecondsLeft(secondsLeft - 1);
      else setMessage(id);
    }, 1000);
    return () => clearTimeout(timer);
  }, [isCounting, secondsLeft, id, setMessage]);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: hanya menghentikan hitungan
    <div
      // Bukan onPointerEnter: React melewatkannya kalau kursor datang dari kartu yang baru dihapus
      onPointerOver={() => setIsPointed(true)}
      onPointerLeave={() => setIsPointed(false)}
      onFocus={() => setIsFocused(true)}
      onBlur={() => setIsFocused(false)}
      className="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-x-3.5 gap-y-2 rounded-card bg-ink py-2 pr-2 pl-4 text-panel sm:flex-nowrap"
    >
      {isUndo && <Countdown secondsLeft={secondsLeft} />}
      {kind === "failed" && (
        <IconAlertTriangle size={20} aria-hidden className="shrink-0" />
      )}
      {kind === "info" && (
        <IconInfoCircle size={20} aria-hidden className="shrink-0" />
      )}
      <p className="min-w-0 flex-1 basis-3/4 wrap-anywhere sm:basis-auto">
        {text}
      </p>
      {onAction && (
        <button
          ref={actionButton}
          type="button"
          onClick={onAction}
          className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-control border border-panel pr-4 pl-3.5 font-bold outline-panel!"
        >
          <ActionIcon size={20} aria-hidden />
          {isUndo ? "Urungkan" : "Coba lagi"}
        </button>
      )}
      <button
        type="button"
        aria-label="Tutup pesan"
        onClick={() => setMessage(id)}
        className="flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-control outline-panel!"
      >
        <IconX size={20} aria-hidden />
      </button>
    </div>
  );
}

export function MessagesProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<{ id: string; message: Message }[]>(
    [],
  );
  const setMessage = useCallback<SetMessage>((id, message) => {
    setMessages((shown) => [
      ...(message ? [{ id, message }] : []),
      ...shown.filter((other) => other.id !== id),
    ]);
  }, []);

  return (
    <MessagesContext value={setMessage}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-26 z-20 flex max-h-[calc(100dvh-7.5rem)] flex-col-reverse items-center gap-2 overflow-y-auto lg:right-10 lg:left-72"
      >
        {messages.map(({ id, message }) => (
          <MessageBox
            key={id}
            id={id}
            message={message}
            setMessage={setMessage}
          />
        ))}
      </div>
    </MessagesContext>
  );
}
