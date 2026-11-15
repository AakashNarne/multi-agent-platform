import { Chapter } from "@/components/landing/Chapter";
import { Hero } from "@/components/landing/Hero";
import { RunSection } from "@/components/landing/RunSection";
import { ScrollStage } from "@/components/landing/ScrollStage";
import { Machine, STAGE_VIEW } from "@/components/machine";
import styles from "./page.module.css";

/*
 * Static landing layout. Every chapter is a <section data-chapter> with a copy slot and a
 * figure slot, in normal document flow. This is what JS-off, reduced-motion and phones get.
 * ScrollStage enhances hero → run after mount: on desktop one sticky Machine is re-posed by
 * scroll (the `stage` drawing below), on phones each chapter's drawing animates in once.
 */
export default function LandingPage(): React.ReactElement {
  return (
    // globals.css only drops main's top padding for a direct child marked data-under-nav.
    <div className={styles.page} data-under-nav>
      <ScrollStage
        stage={<Machine pose="assembled" ground="stone" view={STAGE_VIEW} title="An AI agent, drawn as a machine" />}
      >
        <Hero />

        <Chapter
          chapter="role"
          index="01 / 05"
          heading="Give it a job."
          copy="An agent starts as a job description in plain words: “every morning, read these three sites and write me a summary.” Give it a name, a role and a few goals, and the setup is done."
          figureSide="right"
          figureTitle="The machine with its role nameplate slid out"
        />
        <Chapter
          chapter="tools"
          index="02 / 05"
          heading="Hand it tools."
          copy="Choose what it may use: web search, web pages, Python, SQL, and reading and writing files in a folder you set aside. It can’t touch anything you haven’t handed it."
          figureSide="left"
          figureTitle="The machine with its four tool cartridges slid out"
        />
        <Chapter
          chapter="memory"
          index="03 / 05"
          heading="It remembers."
          copy="Turn memory on and the agent keeps the useful facts from each run, like your preferences or the project you’re in the middle of, and starts the next run with them. It saves what’s worth keeping, not the whole conversation."
          figureSide="right"
          figureTitle="The machine with its memory drum lifted clear"
        />
        <Chapter
          chapter="model"
          index="04 / 05"
          heading="Your computer is the brain."
          copy="By default the thinking happens on your own machine through Ollama: no account, nothing sent anywhere. If one agent needs a cloud model, you can pick a provider for that agent and leave the rest local."
          figureSide="left"
          figureTitle="The machine with its model core lifted clear and lit"
        />
        <Chapter
          chapter="schedule"
          index="05 / 05"
          heading="It wakes up on time."
          copy="Set a schedule, like every day at 07:00, or let a webhook start it when something happens. You can also just run it once. Either way it does the job and leaves the result in your folder."
          figureSide="right"
          figureTitle="The machine with its schedule wheel set to 07:00"
        />

        <RunSection />
      </ScrollStage>

      {/* Placeholders for later tasks. Do not build here; each task fills in its own section. */}
      {/* chain: several machines wired into a workflow (charcoal) */}
      <section id="chain" data-chapter="chain" data-ground="charcoal" />
      {/* yours: "stays on your machine" spec sheet (stone) */}
      <section id="yours" data-chapter="yours" data-ground="stone" />
      {/* market: marketplace teaser (stone) */}
      <section id="market" data-chapter="market" data-ground="stone" />
      {/* close: final download call (charcoal) */}
      <section id="close" data-chapter="close" data-ground="charcoal" />
    </div>
  );
}
