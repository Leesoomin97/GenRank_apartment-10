import Image from "next/image";
import styles from "./RoomPrototype.module.css";

type DialoguePortraitProps = {
  src: string;
};

export function DialoguePortrait({ src }: DialoguePortraitProps) {
  return <Image className={styles.dialoguePortrait} src={src} alt="" aria-hidden="true" width={350} height={467} unoptimized />;
}
