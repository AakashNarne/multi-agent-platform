import type * as React from "react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import styles from "./builder.module.css";
import { BackIcon, CheckIcon, PlusIcon, TrashIcon } from "./icons";

interface BuilderToolbarProps {
  name: string;
  description: string;
  onNameChange: (name: string) => void;
  onDescriptionChange: (description: string) => void;
  saveState: "dirty" | "saved" | "clean";
  canAddNode: boolean;
  onAddNode: () => void;
  isDirty: boolean;
  saving: boolean;
  onSave: () => void;
  onDelete: () => void;
}

/** Back link, the editable name and description, save state, and actions. */
export function BuilderToolbar({
  name,
  description,
  onNameChange,
  onDescriptionChange,
  saveState,
  canAddNode,
  onAddNode,
  isDirty,
  saving,
  onSave,
  onDelete,
}: BuilderToolbarProps): React.ReactElement {
  return (
    <div className={styles.toolbar}>
      <Link href="/workflows" className={styles.back}>
        <BackIcon />
        <span>Workflows</span>
      </Link>
      <div className={styles.titles}>
        <Input
          className={styles.nameInput}
          value={name}
          onChange={(e) => onNameChange(e.target.value)}
          placeholder="Name this workflow"
          aria-label="Workflow name"
        />
        <Input
          className={styles.descInput}
          value={description}
          onChange={(e) => onDescriptionChange(e.target.value)}
          placeholder="Add a short description"
          aria-label="Workflow description"
        />
      </div>
      <span className={styles.saveState} data-state={saveState} role="status">
        <span className={styles.saveMark} aria-hidden="true">
          {saveState === "saved" ? <CheckIcon size={9} /> : null}
        </span>
        {saveState === "dirty" ? "Unsaved changes" : saveState === "saved" ? "Saved" : "All changes saved"}
      </span>
      <div className={styles.tools}>
        <Button size="sm" onClick={onAddNode} disabled={!canAddNode}>
          <PlusIcon />
          Add step
        </Button>
        <Button
          size="sm"
          variant={isDirty ? "default" : "outline"}
          onClick={onSave}
          disabled={saving || !isDirty}
          title="Save (Cmd or Ctrl + S)"
        >
          {saving ? "Saving…" : "Save"}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className={styles.delete}
          onClick={onDelete}
          aria-label="delete workflow"
          title="Delete workflow"
        >
          <TrashIcon />
        </Button>
      </div>
    </div>
  );
}
