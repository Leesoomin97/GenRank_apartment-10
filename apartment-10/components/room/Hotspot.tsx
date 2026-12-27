"use client";

import Image from "next/image";
import type { CSSProperties } from "react";
import type { RoomItem } from "@/lib/shared/types";
import styles from "./RoomPrototype.module.css";

type HotspotProps = {
  item: RoomItem;
  discovered: boolean;
  onSelect: (item: RoomItem) => void;
};

export function Hotspot({ item, discovered, onSelect }: HotspotProps) {
  const position = {
    left: `${item.x}%`,
    top: `${item.y}%`,
    width: `${item.width}%`,
    height: `${item.height}%`,
    "--item-accent": item.accent,
  } as CSSProperties;

  return (
    <button
      className={`${styles.hotspot} ${discovered ? styles.discovered : ""}`}
      style={position}
      type="button"
      aria-label={`${item.label} 소품 열기`}
      aria-pressed={discovered}
      onClick={() => onSelect(item)}
    >
      <span className={styles.hotspotGlow} aria-hidden="true" />
      <span className={styles.hotspotImage}>
        <Image src={item.assetPath} alt="" fill unoptimized sizes="(max-width: 700px) 15vw, 10vw" />
      </span>
      <span className={styles.hotspotLabel}>{item.label}</span>
      {discovered && <span className={styles.discoveredMark}>✓</span>}
    </button>
  );
}
