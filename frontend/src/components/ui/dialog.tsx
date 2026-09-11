"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { animate } from "animejs";
import { X } from "lucide-react";

import { useAnimeScope } from "@/lib/motion/use-anime-scope";
import { springTier } from "@/lib/motion/springs";
import { motionIsOff, tier } from "@/lib/motion/tiers";
import { cn } from "@/lib/utils";

/**
 * Radix's Portal wraps each of its children in a Presence, so a child of the
 * portal mounts when the dialog opens and unmounts when it closes — a mount
 * effect IS the open animation. The component that CALLS <DialogContent>, by
 * contrast, stays mounted the whole time the screen is alive, which is why the
 * animated surface is its own component below (`DialogSurface`) rather than an
 * effect in DialogContent: an effect there fires once, on a null ref, and the
 * dialog never animates at all.
 *
 * The surface scales through Tailwind's own `--tw-scale-*` custom properties
 * rather than through anime's `scale`, because writing an inline `transform`
 * would clobber the `-translate-x-1/2 -translate-y-1/2` classes that centre
 * the panel and the dialog would jump to the bottom-right quadrant mid-spring.
 * Tailwind's transform chain reads those variables, so animating them springs
 * the panel without touching its centring.
 *
 * A HIDDEN DOCUMENT skips the entrance outright. anime pauses its engine while
 * the tab is in the background and the browser suspends rAF there anyway, so
 * an entrance started in a hidden tab would apply its from-state — opacity 0 —
 * and hold it. Skipping leaves the surface at its natural CSS values, which is
 * exactly where the animation would have landed.
 *
 * CLOSE stays on the tailwindcss-animate classes: Radix's Presence keeps a
 * closing element mounted only while it can see a CSS animation name on it,
 * and replacing that with JS means either unmounting instantly or holding the
 * element open by hand — which is how a focus trap ends up outliving its
 * dialog.
 */
function useDialogEntrance<T extends HTMLElement>(): React.RefObject<T> {
  const { ref } = useAnimeScope<T>((self) => {
    const root = self.root as T | null;
    if (root === null || motionIsOff() || document.hidden) return;
    animate(root, {
      opacity: [0, 1],
      "--tw-scale-x": [0.94, 1],
      "--tw-scale-y": [0.94, 1],
      // Percentages, not pixels: the panel is centred by a -50% translate, so
      // the rise has to be expressed in the same unit or the landing misses.
      "--tw-translate-y": ["-53%", "-50%"],
      ...springTier("settle"),
    });
  });
  return ref;
}

/** Merge the forwarded ref with the scope's own, so both see the node. */
function useMergedRef<T>(
  forwarded: React.ForwardedRef<T>,
  local: React.RefObject<T>,
): (node: T | null) => void {
  return React.useCallback(
    (node: T | null) => {
      (local as React.MutableRefObject<T | null>).current = node;
      if (typeof forwarded === "function") forwarded(node);
      else if (forwarded !== null) forwarded.current = node;
    },
    [forwarded, local],
  );
}

const Dialog = DialogPrimitive.Root;
const DialogTrigger = DialogPrimitive.Trigger;
const DialogPortal = DialogPrimitive.Portal;
const DialogClose = DialogPrimitive.Close;

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => {
  const { ref: scopeRef } = useAnimeScope<HTMLDivElement>((self) => {
    const root = self.root as HTMLDivElement | null;
    if (root === null || motionIsOff() || document.hidden) return;
    animate(root, { opacity: [0, 1], ...tier("standard") });
  });
  return (
    <DialogPrimitive.Overlay
      ref={useMergedRef(ref, scopeRef)}
      className={cn(
        "fixed inset-0 z-50 bg-[hsl(var(--overlay)/0.7)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        className,
      )}
      {...props}
    />
  );
});
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>((props, ref) => (
  <DialogPortal>
    <DialogOverlay />
    <DialogSurface ref={ref} {...props} />
  </DialogPortal>
));
DialogContent.displayName = DialogPrimitive.Content.displayName;

const DialogSurface = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => {
  const scopeRef = useDialogEntrance<HTMLDivElement>();
  return (
    <DialogPrimitive.Content
      ref={useMergedRef(ref, scopeRef)}
      className={cn(
        "fixed left-1/2 top-1/2 z-50 grid max-h-[90dvh] w-full max-w-2xl -translate-x-1/2 -translate-y-1/2 grid-cols-[minmax(0,1fr)] gap-4 overflow-y-auto overflow-x-hidden overscroll-contain border border-faint bg-panel p-6 data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
        className,
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close className="absolute right-4 top-4 text-muted transition-opacity hover:opacity-80 focus:outline-none focus:ring-1 focus:ring-ring disabled:pointer-events-none">
        <X className="h-4 w-4" />
        <span className="sr-only">Close</span>
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  );
});
DialogSurface.displayName = "DialogSurface";

const DialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement => (
  <div
    className={cn("flex flex-col space-y-1.5 text-left", className)}
    {...props}
  />
);
DialogHeader.displayName = "DialogHeader";

const DialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>): React.ReactElement => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className,
    )}
    {...props}
  />
);
DialogFooter.displayName = "DialogFooter";

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className,
    )}
    {...props}
  />
));
DialogTitle.displayName = DialogPrimitive.Title.displayName;

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn("text-sm text-muted", className)}
    {...props}
  />
));
DialogDescription.displayName = DialogPrimitive.Description.displayName;

export {
  Dialog,
  DialogPortal,
  DialogOverlay,
  DialogTrigger,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
};
