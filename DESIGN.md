---
name: Assessments
description: A workspace for running employee assessments and comparing results.
colors:
  primary: "#2454d8"
  primary-deep: "#1a42b3"
  primary-wash: "#ebf1ff"
  prior-series: "#a7bdf4"
  comparison-navy: "#172b54"
  canvas: "#f5f7fb"
  surface: "#ffffff"
  rail: "#fcfdff"
  ink: "#17233b"
  muted: "#54637a"
  line: "#e0e6f0"
  field-line: "#d7e0ee"
  status-closed: "#43536c"
  status-closed-wash: "#edf0f6"
  status-open: "#196449"
  status-open-wash: "#e3f6eb"
  status-draft: "#795011"
  status-draft-wash: "#fff2d7"
  error: "#9b282c"
  error-wash: "#fff0f0"
typography:
  display:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "2.35rem"
    fontWeight: 710
    lineHeight: 1.12
    letterSpacing: "-0.037em"
  headline:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "1.18rem"
    fontWeight: 680
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  title:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 650
    lineHeight: 1.3
  body:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "14px"
    lineHeight: 1.5
  label:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 650
    lineHeight: 1.5
  comparison-metric:
    fontFamily: "Segoe UI, system-ui, sans-serif"
    fontSize: "1.9rem"
    fontWeight: 700
    lineHeight: 1.16
    letterSpacing: "-0.035em"
rounded:
  bar: "2px"
  chip: "6px"
  control: "8px"
  inset: "9px"
  icon-tile: "10px"
  panel: "14px"
spacing:
  control-gap: "8px"
  field-gap: "11px"
  mobile-gutter: "15px"
  section-gap: "19px"
  panel-inset: "21px"
  workspace-inset: "32px"
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.surface}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
    height: "42px"
  button-primary-hover:
    backgroundColor: "{colors.primary-deep}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
    height: "42px"
  button-text:
    backgroundColor: "transparent"
    textColor: "{colors.primary-deep}"
    rounded: "{rounded.control}"
    padding: "4px 7px"
    height: "42px"
  button-icon:
    backgroundColor: "transparent"
    textColor: "{colors.primary-deep}"
    rounded: "{rounded.control}"
    height: "42px"
    width: "42px"
  button-danger:
    backgroundColor: "#fff4f4"
    textColor: "{colors.error}"
    rounded: "{rounded.control}"
    padding: "7px 14px"
    height: "42px"
  text-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "7px 9px"
    height: "42px"
  workspace-nav-item:
    backgroundColor: "transparent"
    textColor: "{colors.muted}"
    rounded: "{rounded.control}"
    padding: "0 11px"
    height: "44px"
  workspace-nav-item-current:
    backgroundColor: "{colors.primary-wash}"
    textColor: "#1744b9"
  status-chip-closed:
    backgroundColor: "{colors.status-closed-wash}"
    textColor: "{colors.status-closed}"
    rounded: "{rounded.chip}"
    padding: "3px 7px"
  status-chip-open:
    backgroundColor: "{colors.status-open-wash}"
    textColor: "{colors.status-open}"
    rounded: "{rounded.chip}"
    padding: "3px 7px"
  status-chip-draft:
    backgroundColor: "{colors.status-draft-wash}"
    textColor: "{colors.status-draft}"
    rounded: "{rounded.chip}"
    padding: "3px 7px"
  work-panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "{spacing.panel-inset}"
  comparison-band:
    backgroundColor: "{colors.comparison-navy}"
    textColor: "{colors.surface}"
    rounded: "{rounded.panel}"
    padding: "24px 25px"
  comparison-bar-current:
    backgroundColor: "{colors.primary}"
    rounded: "{rounded.bar}"
    height: "8px"
  comparison-bar-prior:
    backgroundColor: "{colors.prior-series}"
    rounded: "{rounded.bar}"
    height: "8px"
---

# Design System for Assessments

## Overview

**Creative North Star: "The Cobalt Notebook Index"**

The workspace reads like a cobalt notebook index. A cool-gray canvas frames white work surfaces, while cobalt marks the actions and selections that move work forward. Headings, fine rules, and aligned figures give administrators a consistent reading order across comparisons, records, and editors.

Employee views use the same controls and surfaces in a narrower column. A single question, its available answers, and the next action share the same reading path. Review rows then make the selected and correct answers easy to find.

**Key Characteristics:**

- White work surfaces on a pale blue-gray canvas.
- Cobalt selection, fine dividers, and navy for concentrated comparisons.
- Aligned figures, compact labels, and readable record rows.

## Colors

### Primary

- **Index Cobalt** identifies the main action, progress, and current comparison bars. Deep Cobalt intensifies actions on hover. Cobalt Wash fills selected navigation and answer rows.
- **Prior-Session Blue** marks the historical series. Place it below the current bar and repeat the pair’s order in the legend.

### Secondary

- **Comparison Navy** frames aggregate scores. Use white figures, pale-blue labels, and mint for a positive difference. Display changes with their sign and point unit.

### Neutral

- **Cool-Gray Canvas** sits behind the work. White panels and a near-white rail establish the navigation and content boundaries.
- **Ink** leads headings and record names. Slate carries metadata and labels. Divider and Field Border separate adjacent information and define control edges.

### Semantic states

- Use green for open sessions and correct answers, amber for drafts, slate for closed sessions, and red for errors and incorrect answers. Set the darker ink over its corresponding wash.

**The Cobalt Selection Rule.** Use cobalt for the primary action, selection, progress, and the current data series. Give prior data a lighter blue with a visible period label.

## Typography

Segoe UI, system UI, and sans-serif form the shared stack. The page title has tighter tracking than body text, with section and record headings stepping down in size and weight. Body copy starts at 14px with a 1.5 line height and paragraphs cap at 75ch.

- **Display** carries the current page or assessment name and scales down to 1.95rem at the navigation breakpoint. The overview title uses 1.7rem at 510px and below.
- **Headline and title** distinguish panel headings, assessment prompts, and individual records.
- **Label** carries table headers and filter labels in sentence case. Use muted text for context and dates.
- **Comparison metric** gives aggregate scores and their difference a common height. The point unit is smaller than the count.

**The Aligned Numbers Rule.** Use tabular numerals for comparable figures and align percentages on a common edge.

## Layout

A sticky rail (236px) and ruled utility header (66px minimum height) frame content capped at 1500px. Main content uses a 32px outer inset and 19px between primary dashboard sections. Most work panels and editors use a 21px inset. Editors cap at 910px and employee testing surfaces at 850px.

- **At 1200px** the rail narrows to 208px and the content and header insets to 23px.
- **At 1010px** the rail narrows to 184px. The comparison summary and its metrics stack, and the chart and session panels become a single column.
- **At 750px** the header menu opens the navigation over the page. The side gutter is 15px and core actions have a 44px minimum height.
- **At 510px** page headings and their actions stack, form grids become one column, and summary grids retain two columns. Result tables scroll horizontally to preserve column alignment.
- **At 360px** the utility header hides the initials avatar to make room for the navigation control, current page label, and language selector.

## Elevation & Depth

Contrast between the canvas and the white panels establishes the surface hierarchy. A fine border defines each work panel. The comparison band uses a restrained upper-right radial highlight over navy. The mobile menu has an overlay shadow.

**The Tonal Layers Rule.** Separate adjacent surfaces with cool-gray rules and tonal shifts. Add a shadow where mobile navigation overlays the workspace.

## Shapes

Work panels and the comparison band share a 14px radius. Buttons, fields, and answer rows use 8px corners. Status chips use 6px corners. Chart tracks use a 2px radius to keep the bars aligned and endpoints legible. Avatars and status dots are circular.

## Components

### Buttons

The filled cobalt button leads creation, saving, and assessment progression. White outlined buttons handle secondary actions. Use cobalt text and icon buttons for inline navigation and row actions. The red-tinted removal button belongs next to the accompanying confirmation. Primary, secondary, and removal buttons share a 42px desktop minimum height, a 7px vertical inset, and a 14px horizontal inset.

Button and navigation hover states use 140ms color transitions. Interactive controls use a 2px cobalt focus outline offset by 3px. Disabled buttons fade to 58% opacity.

### Fields

Use white fields with a cool border and visible labels. The search field puts an outline icon inside the same border. Answer choices use full-width bordered labels and a radio input, with a blue wash on hover or selection. The radio dot communicates which answer is selected. Validation messages use red ink and a tinted bordered container.

### Navigation

Use outline icons beside sentence-case labels on the rail. The current section takes a cobalt wash and blue text. Other sections use slate with a soft hover surface. The top utility row contains the breadcrumb, language selector, and initials avatar.

### Status chips

Use compact text with a small dot showing the same ink color. Open uses green, draft uses amber, and closed uses slate. Percentage chips use a blue tint and tabular numerals. Keep the status text visible next to its dot.

### Work panels and record lists

Group a heading, local controls, and associated data in a white, lightly ruled panel. Use dividers between records and a pale header row in tables. Preserve table labels, row actions, and keyboard access when the table scrolls. Record names can wrap in lists.

### Comparison and progress

Pair current and prior bars on the same 0–100% scale. Place the group name at the leading edge and align both percentages at the trailing edge in series order. Provide each period and its value as text for screen readers. Session and assessment progress use a slim cobalt bar with an accompanying count or accessible label. Comparison bars transition over 220ms with ease-out when periods or grouping change. Reduced-motion preferences suppress the transition.

## Do's and Don'ts

- Do pair state colors with visible text, and use check or cross icons in answer review.
- Do preserve shared scales and reading order when comparisons stack on smaller screens.
- Do let English and Italian labels wrap in page headings, record rows, and action groups.
- Don't substitute a zero for a missing score. Use the em dash and leave the comparison track unfilled.
- Don't use status colors as chart series colors.
- Don't add card shadows to in-flow work surfaces.
