"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";

import { Builder } from "@/components/workflows/builder";

export default function WorkflowBuilderPage(): React.ReactElement {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = params.id;
  if (!id) return <div className="text-sm text-muted">missing workflow id</div>;
  return (
    <Builder workflowId={id} onDeleted={() => router.push("/workflows")} />
  );
}
