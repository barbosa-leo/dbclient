// Thin highlight drawn on a resize separator: a 2px line that fades out at the top and bottom,
// shown on hover and while `data-active="true"` (dragging). The separator keeps its own, wider
// hit area; callers add the horizontal position of the line (`after:left-*` / `after:right-*`).
const RESIZE_LINE_BASE =
  "after:pointer-events-none after:absolute after:inset-y-0 after:w-0.5 after:rounded-full after:bg-linear-to-b after:from-transparent after:to-transparent after:opacity-0 after:transition-opacity after:duration-150 after:content-[''] hover:after:opacity-100 data-[active=true]:after:opacity-100";

// Column separators of the result table.
export const RESIZE_LINE_CLASS = `${RESIZE_LINE_BASE} after:via-line-strong`;

// Explorar panel separator: same line, with its own theme token (lighter in the dark theme,
// where the panel edge sits on the darkest background).
export const PANEL_RESIZE_LINE_CLASS = `${RESIZE_LINE_BASE} after:via-line-panel-resize`;
