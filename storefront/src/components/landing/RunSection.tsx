import { Machine } from "@/components/machine";
import styles from "./RunSection.module.css";

interface TapeRow {
  time: string;
  step: string;
  detail: string;
  /** Right-hand readout (duration or state). */
  value?: string;
  state?: "ok";
}

// Sample data. The section labels it as a demo, and nothing here is a measurement.
const TAPE: readonly TapeRow[] = [
  { time: "07:00:00", step: "trigger", detail: "schedule · every day at 07:00" },
  { time: "07:00:01", step: "http_fetch", detail: "source-a.example/feed", value: "212 ms" },
  { time: "07:00:01", step: "http_fetch", detail: "source-b.example/news", value: "187 ms" },
  { time: "07:00:02", step: "http_fetch", detail: "source-c.example/latest", value: "241 ms" },
  { time: "07:00:04", step: "summarise", detail: "3 sources" },
  { time: "07:00:04", step: "tokens", detail: "1,133 in / 207 out" },
  { time: "07:00:05", step: "write_file", detail: "briefing.md" },
  { time: "07:00:05", step: "done", detail: "briefing ready", value: "ok", state: "ok" },
];

export function RunSection(): React.ReactElement {
  return (
    <section
      id="run"
      data-chapter="running"
      data-ground="charcoal"
      className={styles.section}
      aria-labelledby="run-title"
    >
      <div className={styles.container}>
        <div data-slot="copy" className={styles.copy}>
          <p className={styles.index}>06 / 06</p>
          <h2 id="run-title" className={styles.heading}>
            Watch every step as it happens.
          </h2>
          <p className={styles.body}>
            When the schedule fires, the agent gets to work and every step is written down as it
            goes: what it fetched, what it wrote, how long each part took. If something goes
            wrong, you can see exactly where.
          </p>
        </div>
        <figure data-slot="figure" className={styles.figure}>
          <Machine
            pose="running"
            ground="charcoal"
            title="The agent machine, running"
            className={styles.machine}
          />
        </figure>
        <div data-slot="tape" className={styles.tape} role="group" aria-labelledby="tape-label">
          <p id="tape-label" className={styles.tapeLabel}>
            demo run · sample data
          </p>
          <ol className={styles.rows}>
            {TAPE.map((row, i) => (
              <li key={i} className={styles.row} data-state={row.state}>
                <span className={styles.time}>{row.time}</span>
                <span className={styles.step}>{row.step}</span>
                <span className={styles.detail}>{row.detail}</span>
                <span className={styles.value}>{row.value}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
