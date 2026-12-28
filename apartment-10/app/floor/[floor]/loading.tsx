import styles from "./floor.module.css";

export default function Loading() {
  return <main className={styles.loading} role="status" aria-live="polite"><div className={styles.loadingHud}><span className={styles.loadingNameplate}>APARTMENT 10</span><p>6층으로 이동 중...</p></div></main>;
}
