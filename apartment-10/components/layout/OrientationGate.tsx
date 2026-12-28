"use client";

import type { ReactNode } from "react";
import styles from "./OrientationGate.module.css";

type Props = { children: ReactNode };

export function OrientationGate({ children }: Props) {
  return (
    <>
      <div className={styles.serviceContent}>{children}</div>
      <div className={styles.rotateNotice} role="status" aria-live="polite">
        <div className={styles.rotateIcon} aria-hidden="true"><span /></div>
        <p className={styles.rotateTitle}>APARTMENT 10</p>
        <p>휴대폰을 가로로 돌려주세요.</p>
        <p>가로 화면에서 이웃들을 만나보세요.</p>
      </div>
    </>
  );
}
