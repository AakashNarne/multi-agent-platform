import type { ReactElement } from "react";
import { MarketplaceCatalog } from "@/components/marketplace/marketplace-catalog";
import { listApprovedListings } from "@/lib/api";
import styles from "./page.module.css";

export const metadata = {
  title: "Marketplace — Multi-Agent Platform",
  description:
    "Browse agent and workflow templates published by other operators. Buy once, run on your own machine.",
};

export const dynamic = "force-dynamic";

export default async function MarketplacePage(): Promise<ReactElement> {
  const listings = await listApprovedListings();

  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <MarketplaceCatalog listings={listings} />
      </div>
    </div>
  );
}
