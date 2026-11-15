"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { Builder } from "@/components/workflows/builder";

import styles from "./page.module.css";

export default function WorkflowBuilderPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;
  if (!id) {
    return (
      <div className={styles.missing} role="alert">
        <p>This link doesn’t point at a workflow.</p>
        <Link href="/workflows">Back to workflows</Link>
      </div>
    );
  }
  return <Builder workflowId={id} onDeleted={() => router.push("/workflows")} />;
}
