"use client";

import Link from "next/link";
import styles from "./floor.module.css";

export default function FloorError({ reset }: { reset: () => void }) {
  return (
    <main className={styles.page}>
      <section className={styles.panel} role="alert">
        <p>APARTMENT-10</p>
        <h1>방을 불러오지 못했어요.</h1>
        <span>잠시 후 다시 시도하거나 아파트 메인으로 돌아가 주세요.</span>
        <div className={styles.actions}>
          <button type="button" onClick={reset}>다시 시도하기</button>
          <Link href="/">아파트 메인으로 돌아가기</Link>
        </div>
      </section>
    </main>
  );
}
