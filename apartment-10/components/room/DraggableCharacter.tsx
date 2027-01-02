"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from "react";
import { clampCharacterPosition, readCharacterPosition, writeCharacterPosition } from "@/lib/shared/characterPosition";
import type { CharacterPlacement, NormalizedPosition } from "@/lib/shared/types";
import styles from "./RoomPrototype.module.css";

type Props = {
  floor: number;
  name: string;
  src: string;
  placement: CharacterPlacement;
  sceneRef: RefObject<HTMLDivElement | null>;
  onStorageError?: () => void;
  showBubble?: boolean;
  onDoubleClick?: () => void;
};

type ActiveDrag = { pointerId: number; offsetX: number; offsetY: number };
type TouchTap = { time: number; x: number; y: number };

export function DraggableCharacter({ floor, name, src, placement, sceneRef, onStorageError, showBubble = false, onDoubleClick }: Props) {
  const [position, setPosition] = useState<NormalizedPosition>(placement.initial);
  const [dragging, setDragging] = useState(false);
  const positionRef = useRef(position);
  const dragRef = useRef<ActiveDrag | null>(null);
  const draggedRef = useRef(false);
  const lastTouchTapRef = useRef<TouchTap | null>(null);

  function handleTouchTap(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== "touch" || draggedRef.current) return;
    const now = Date.now();
    const previous = lastTouchTapRef.current;
    const isDoubleTap = previous && now - previous.time <= 360 && Math.hypot(event.clientX - previous.x, event.clientY - previous.y) <= 28;
    if (isDoubleTap) {
      lastTouchTapRef.current = null;
      event.preventDefault();
      event.stopPropagation();
      onDoubleClick?.();
    } else {
      lastTouchTapRef.current = { time: now, x: event.clientX, y: event.clientY };
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const restored = readCharacterPosition(floor, placement);
      positionRef.current = restored;
      setPosition(restored);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [floor, placement]);

  function updatePosition(next: NormalizedPosition) {
    const clamped = clampCharacterPosition(next, placement);
    positionRef.current = clamped;
    setPosition(clamped);
  }

  function finishDrag(pointerId: number) {
    if (dragRef.current?.pointerId !== pointerId) return;
    dragRef.current = null;
    setDragging(false);
    if (!writeCharacterPosition(floor, positionRef.current)) onStorageError?.();
  }

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (dragRef.current || (event.pointerType === "mouse" && event.button !== 0)) return;
    const scene = sceneRef.current?.getBoundingClientRect();
    if (!scene || !scene.width || !scene.height) return;
    event.preventDefault();
    event.stopPropagation();
    const current = positionRef.current;
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - (scene.left + current.x * scene.width),
      offsetY: event.clientY - (scene.top + current.y * scene.height),
    };
    draggedRef.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function handlePointerMove(event: PointerEvent<HTMLButtonElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const scene = sceneRef.current?.getBoundingClientRect();
    if (!scene || !scene.width || !scene.height) return;
    event.preventDefault();
    updatePosition({
      x: (event.clientX - drag.offsetX - scene.left) / scene.width,
      y: (event.clientY - drag.offsetY - scene.top) / scene.height,
    });
    draggedRef.current = true;
  }

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onDoubleClick?.();
      return;
    }
    const delta = event.shiftKey ? 0.05 : 0.02;
    const direction = {
      ArrowLeft: [-delta, 0],
      ArrowRight: [delta, 0],
      ArrowUp: [0, -delta],
      ArrowDown: [0, delta],
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    updatePosition({ x: positionRef.current.x + direction[0], y: positionRef.current.y + direction[1] });
    if (!writeCharacterPosition(floor, positionRef.current)) onStorageError?.();
  }

  return (
    <div
      className={styles.characterLayer}
      style={{
        left: `${(position.x - placement.width / 2) * 100}%`,
        top: `${(position.y - placement.height * placement.footOffset) * 100}%`,
        width: `${placement.width * 100}%`,
        height: `${placement.height * 100}%`,
      }}
    >
      <Image src={src} alt="" fill unoptimized draggable={false} sizes="(max-width: 700px) 22vw, 18vw" />
      <button
        className={`${styles.characterDragHandle} ${dragging ? styles.characterDragging : ""}`}
        type="button"
        aria-label={`${name} 전신 캐릭터 이동 (드래그 또는 방향키)`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(event) => { finishDrag(event.pointerId); handleTouchTap(event); }}
        onPointerCancel={(event) => finishDrag(event.pointerId)}
        onLostPointerCapture={(event) => finishDrag(event.pointerId)}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => { if (!draggedRef.current) onDoubleClick?.(); }}
      />
      {showBubble && (
        <button
          className={`${styles.characterSpeechBubble} ${position.x < 0.5 ? styles.characterSpeechBubbleRight : styles.characterSpeechBubbleLeft}`}
          type="button"
          onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
          onPointerUp={(event) => {
            event.stopPropagation();
            if (event.pointerType === "touch") {
              event.preventDefault();
              onDoubleClick?.();
              return;
            }
            handleTouchTap(event);
          }}
          onClick={(event) => event.stopPropagation()}
          onDoubleClick={(event) => { event.stopPropagation(); onDoubleClick?.(); }}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onDoubleClick?.(); }
          }}
          aria-label="이선에게 추가 질문하기"
        ><span className={styles.desktopSearchHint}>더 궁금한 게 있다면</span><span className={styles.desktopSearchHint}>나를 두 번 눌러줘!</span><span className={styles.mobileSearchHint}>더 궁금한 게 있다면</span><span className={styles.mobileSearchHint}>나를 터치해줘!</span></button>
      )}
    </div>
  );
}
