import { Machine, type Pose } from "@/components/machine";
import styles from "./Chapter.module.css";

export type ChapterId = "role" | "tools" | "memory" | "model" | "schedule";

export interface ChapterProps {
  chapter: ChapterId;
  /** Mono index, e.g. "01 / 05". */
  index: string;
  heading: string;
  copy: string;
  /** Which side the drawing sits on at desktop widths. Phones always stack copy, then figure. */
  figureSide: "left" | "right";
  /** Accessible name for the drawing; its description comes from the pose. */
  figureTitle: string;
}

const POSE: Record<ChapterId, Pose> = {
  role: "role",
  tools: "tools",
  memory: "memory",
  model: "model",
  schedule: "schedule",
};

/**
 * One chapter of the static landing layout: a copy block and a figure slot. The later scroll
 * stage hooks onto `[data-chapter]`, `[data-slot="copy"]` and `[data-slot="figure"]`.
 */
export function Chapter({
  chapter,
  index,
  heading,
  copy,
  figureSide,
  figureTitle,
}: ChapterProps): React.ReactElement {
  return (
    <section
      id={chapter}
      data-chapter={chapter}
      data-ground="stone"
      data-figure-side={figureSide}
      className={styles.section}
      aria-labelledby={`${chapter}-title`}
    >
      <div className={styles.container}>
        <div data-slot="copy" className={styles.copy}>
          <p className={styles.index}>{index}</p>
          <h2 id={`${chapter}-title`} className={styles.heading}>
            {heading}
          </h2>
          <p className={styles.body}>{copy}</p>
        </div>
        <figure data-slot="figure" className={styles.figure}>
          <Machine pose={POSE[chapter]} ground="stone" title={figureTitle} className={styles.machine} />
        </figure>
      </div>
    </section>
  );
}
