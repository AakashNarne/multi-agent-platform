/**
 * The panel vocabulary. Every route composes from these; `components/ui/*`
 * stays for form controls and dialogs, which are not panel primitives.
 */
export { Pane, PaneSection, PaneTitle } from "@/components/panel/pane";
export {
  RouteShell,
  Band,
  BandRow,
  hueText,
  hueBg,
  type RouteHue,
  type BandCols,
} from "@/components/panel/route";
export { RouteHeader, type HeaderStat } from "@/components/panel/route-header";
export {
  Instrument,
  InstrumentReadout,
  type InstrumentSeries,
} from "@/components/panel/instrument";
export { Split } from "@/components/panel/split";
export { DataTable, type Column } from "@/components/panel/data-table";
export { Readout, ReadoutGroup } from "@/components/panel/readout";
export { Sparkline } from "@/components/panel/sparkline";
export {
  StatusMark,
  StatusReadout,
  type Status,
} from "@/components/panel/status-mark";
export { Tape, TapeRow } from "@/components/panel/tape";
export { Segmented, ToolButton, TOOL_BUTTON } from "@/components/panel/toolbar";
export { Meter } from "@/components/panel/meter";
export { Blanking } from "@/components/panel/blanking";
export { Matrix, type MatrixAxis } from "@/components/panel/matrix";
export { Schematic } from "@/components/panel/schematic";
export { Field, type FieldProps } from "@/components/panel/field";
export { Headline } from "@/components/panel/headline";
export { CountUp } from "@/components/panel/count-up";
export { Reveal } from "@/components/panel/reveal";
export { MarkField, type FieldLayout, type MarkFieldProps } from "@/components/panel/markfield";
export { Fold, FoldAction, FOLD_LINK, fieldHue, type FoldFigure } from "@/components/panel/fold";
