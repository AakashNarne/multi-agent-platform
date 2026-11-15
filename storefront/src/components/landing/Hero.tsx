import Link from "next/link";

import { Machine } from "@/components/machine";
import { Button } from "@/components/ui/button";
import styles from "./Hero.module.css";

export function Hero(): React.ReactElement {
  return (
    <section
      id="assembled"
      data-chapter="assembled"
      data-ground="stone"
      data-under-nav
      className={styles.hero}
      aria-labelledby="hero-title"
    >
      <div className={styles.inner}>
        <div data-slot="copy" className={styles.copy}>
          <h1 id="hero-title" className={styles.headline}>
            Build an AI agent. <span>It works on your computer.</span>
          </h1>
          <p className={styles.sub}>
            Agents that handle your recurring computer work — reading, researching, writing
            reports — on your own machine. Free to start.
          </p>
          <div className={styles.actions}>
            <Button variant="default" size="lg" asChild>
              <Link href="/pricing#download">Download free</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="#run">See it run</Link>
            </Button>
          </div>
          <p className={styles.platforms}>macOS · Windows · Linux · runs offline</p>
        </div>
        <figure data-slot="figure" className={styles.figure}>
          <Machine
            pose="assembled"
            ground="stone"
            title="An AI agent, drawn as one machine"
            className={styles.machine}
          />
        </figure>
      </div>
    </section>
  );
}
