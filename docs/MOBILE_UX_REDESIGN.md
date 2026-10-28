# Smart Shop — Mobile UX redesign

**Status:** Agreed priority direction; implementation pending.  
**Decision date:** 2026-10-28.  
**Scope:** Improve the presentation and interactions of the working Expo Android app before shipping. Do not replace the hosted Supabase shop-mart service or DeepSeek integration; no Docker.

## Problems verified in the existing code

- `src/app/(tabs)/scan.tsx` stacks a full trip summary, Buy again list, large image placeholder, Camera/Gallery buttons, multiple long explanatory notices, detail fields, budget preview and save action in a scrolling `Screen`. The actual add control is far from the opening actions.
- `src/components/ui.tsx` sets a single padded `ScrollView` for nearly every page and uses fairly generous card spacing.
- `src/app/(tabs)/_layout.tsx` renders tab icons from text glyphs; elsewhere raw emojis and symbols stand in for icons.
- `src/app/(tabs)/scan.tsx`, `src/app/(tabs)/cart.tsx`, `src/app/budget.tsx` and other screens use native `Alert.alert` for decisions. They vary by platform and cannot follow the product's visual system.
- User-facing Add copy names AI/provider and backend services, quota implementation, and technical behavior rather than focusing on a shopping decision.
- `src/app/(tabs)/insights.tsx` currently shows a lifetime total and category progress bars but no time-based exploration or drill-down.

## Design principles — apply across every screen

1. **Tap-first.** Keep the primary action and immediate status in reach; use a meaningful modal, sheet, segmented control or tab rather than tall sequences of cards. Do not hide essential actions behind scrolling. Small screens and large font settings may still need scroll.
2. **One clear task per surface.** Default Add screen is a launchpad; the review/edit form belongs in the wizard after the user starts an action. Home is summary + next actions. Insights is exploration.
3. **Progressive disclosure.** User copy must explain benefits and necessary choices, not internals. Remove "DeepSeek", "Supabase", "API", migration, technical quota, and developer warnings from routine UI. Keep clear privacy disclosures in an accessible info/about path, and disclose a new potentially charged scan at the explicit Retry action. Never conceal real data sharing or automatic image analysis.
4. **Fast without false instant-loading claims.** Photo analysis still runs asynchronously; show an honest concise loading state, allow cancellation, and keep manual correction possible. Do not add an API request or a mandatory waiting step to create a cosmetic wizard.
5. **Safe by default.** Price, name and category remain editable and user-confirmed. A historical price is never assumed current. Never silently combine two cart items or variants.
6. **Consistent design system.** Single vector icon family; theme-aware colors; shared modal actions; compact spacing, typography, empty states, gestures and screen-reader labels.
7. **Correct accounting.** Overall budget, cart projections, completed purchases, and PHP centavos must remain distinct and exact.

## Phase A — Core Add redesign (first implementation PR)

### Compact default Add screen

Suggested first viewport (text wireframe, not final visual design):

```
[ Add product ]                    [ Cart 3 ]
[ ₱465.00 planned ]        [ ₱535.00 left ]

[    Camera    ] [    Gallery    ]
[        Enter manually         ]

[ Buy again ] [ Milk 1L ] [ Soap x6 ] [ See all ]
```

- Primary source actions are large, visually consistent and accessible. Camera and Gallery launch the existing image-picker permissions and behavior; Manual opens the same review wizard without image recognition. Buy again can open the wizard with previous product details/photo and **blank current price**.
- Collapse recent products to compact chips/one-row suggestions; a separate sheet shows the longer history if needed.
- Show one compact budget/cart summary. Warning copy is concise, not a multi-paragraph alert at every step.
- Remove permanently visible empty 220px image stage and duplicated help text from the default Add landing.
- No forced navigation to Cart after saving.

### Product wizard (modal/sheet)

The wizard should feel like one continuous surface with state changes, not a multi-page funnel with repeated taps:

```
[ x ]  Add product                       [1 of 2]
[ Compact product photo with centered circular spinner while processing ]
[ On completion, show the editable review directly — no success banner ]
 Product name       [ editable ]
 Current shelf price[ editable ]
 Category           [ choose ]
 [ Budget impact: ₱ ... if added ]
 [ Add & scan next ]     [ Cancel ]
```

**States:** choose source → prepare/analyze (automatically with a minimal circular progress indicator over the photo) → review/edit → saving → success (return to compact Add with confirmation). When recognition finishes, directly reveal the editable fields without an extra "Next" tap or "suggestions ready" announcement. If recognition fails, allow manual entry without discarding the photo.

### P0 — Minimal scan loading and result presentation (explicit user direction)

- **While processing:** center a smooth theme-colored circular indeterminate spinner (`ActivityIndicator`, not an invented percentage) in the small photo preview or wizard content. Keep the surrounding layout stable, with no large status panels, bouncing cards, multiple progress messages, or technical provider branding.
- **On success:** automatically replace the spinner with the concise editable form and detected values. No visible banners such as "DeepSeek is reading your photo", "AI suggestions ready", confidence scores, raw detection diagnostics, or per-field "detected/not detected" chatter. Do not require another tap just to proceed to review.
- **On uncertainty:** preserve the photo and show fields requiring a shopper's input; a brief contextual hint such as "Check the price" is permitted only when actually useful, not a generic success notification. The shopper must still confirm the current shelf price before saving.
- **On failure/timeout:** stop the spinner and show a compact, friendly action ("Couldn't read this photo" with "Enter manually" and optional "Try again"), without exposing internal exception details. A retry must be an explicit action with an honest note when it consumes an additional scan attempt; do not silently retry and incur extra provider charges.
- **On save:** use a concise loading state in the primary button and then return to the Add launchpad with quiet confirmation; avoid competing spinners or duplicate-save taps.
- **Accessibility:** expose an accessible processing state ("Reading product details") and announce completion/error for screen readers; don't rely solely on animation to communicate state. Respect reduced-motion settings and dark/light contrast. If the network stalls, keep manual entry accessible.
- **Performance:** use the existing single recognition request and response path; the spinner is presentation only, not an extra analysis step. Keep preview dimensions fixed so the wizard doesn't jump when results arrive.

**Acceptance:** scanning a photo shows only a centered circular loading indicator, then prefilled editable fields; the normal visual experience shows no technical AI status or diagnostic paragraphs. Errors have actionable choices; no unnecessary screen changes, extra scans, or scrolling are introduced.

**Edge cases:** Android hardware Back, keyboard avoiding the action button, accidental closing with unsaved edits, selecting a different photo, quick double taps, stale AI callbacks, denied camera, invalid price, upload retries, no connectivity, duplicate dialog, and over-budget warning. Keep draft intact after save failure. Do not add billable scans to merely open/close or change wizard steps.

**Success:** existing Add & scan next semantics (save once, show compact confirmation, clear only on success, remain in Add with camera/gallery ready). When duplicate, offer increase quantity or add separately in the shared dialog; when price differs, require a separate item.

### Acceptance criteria

- On a typical Android viewport, Camera, Gallery, Manual and Cart are visible without mandatory scroll.
- For photo-based Add, once a photo is picked, the user gets prefilled review in the same modal as soon as recognition finishes. From review, one tap can submit valid details; return to Add launchpad automatically.
- The standard flow does not surface service/provider names; essential data-processing disclosure is discoverable, and billable Retry is explicit.
- Existing purchase, photo, security, budget, and saved-product QA scenarios remain green.

## Phase B — UI components, dialogs, visual polish

- Build a reusable accessible `AppDialog` or `ActionSheet` component. It must support confirmation with 2–3 explicit actions, cancellation, destructive treatment, disabled/loading states, and keyboard/back accessibility. Replace native decision alerts in Add, Checkout, delete/remove, replace draft and last-price confirmation. Non-decision permission/system errors may use a lightweight toast or system-level notice when appropriate.
- Use one vetted Expo-SDK-58-compatible vector icon family across tabs, navigation and actions. Replace ad hoc `⌂`, `▣`, `◷`, `▥`, `◐`, `📷` and other glyphs. Icons need consistent size, stroke and accessible labels; use normal text labels for clarity, never icon-only ambiguity.
- Tighten default card margins, headline heights, line wrapping and spacing across Home, Cart, History, Settings and Add. Keep ≥44 dp hit areas and respect Dynamic Type; do **not** make content tiny to avoid scrolling.
- Consolidate recurring shopping status into a reusable compact component and expose extra details by tap.
- Check dark/light contrast and user-visible messages. Keep data/privacy/API transparency in appropriate Settings/Help rather than scattering developer copy across shopping screens.

## Phase C — Interactive Insights dashboard

The current total-and-category-bars screen should become a compact, genuinely explorable dashboard driven by **completed purchases only**.

1. **Period selector:** 7 days / 30 days / 90 days / All. Defaults to 30 days with a clear selected period and total.
2. **At-a-glance tiles:** period spending, number of shopping trips, category leader, and delta vs previous comparable period when there are enough purchases. Say "No comparison yet" rather than inventing trends.
3. **Spending trend chart:** grouped daily or weekly totals depending on selected period, with selectable bars/points to show amounts and visits.
4. **Category share:** chart or sorted bars. Selecting a category narrows the related purchases/products shown below.
5. **Drill-down:** tap a category or time bucket to see filtered purchase rows, product names, dates, quantities and amounts; navigate to History if appropriate. Clear filter restores the overview.
6. **Product insights:** most frequently bought product and highest spend from completed purchase snapshots; don't mix identical names with different pack sizes. All values are computed using integer centavos.
7. **Empty states:** when history is absent or thin, show truthful summaries and a pathway to History/Add without a sparse wall of zero graphs.

Prefer computing from the existing owner-scoped `purchases` snapshots initially; decide whether server-side aggregation/pagination is needed only after profiling larger histories. No unnecessary scan/image/API calls.

## Delivery sequence and test gates

- **PR A:** Compact Add launchpad + photo/manual/Buy again wizard, built on stable `dev`; Android acceptance before merge.
- **PR B:** Shared app dialogs, icon set and cross-screen compact layouts; Android dark/light and regression acceptance before merge.
- **PR C:** Interactive Insights dashboard with filters/charts/drill-down and calculation tests; verify against real purchase history before merge.
- **PR D if needed:** Fine-tuning based on observed device feedback, including tablet and accessibility. Release readiness happens **after** these.
- Keep `main` unchanged until a separate reviewed release decision.

## Suggested measurements

- Minimize mandatory vertical scroll for everyday Add tasks on a normal Android device; when content cannot fit (larger text or small phone), keep the primary save action accessible via a sticky footer.
- Track user actions (not personal data) conceptually: tap count from Add → confirmed cart entry, time waiting for image analysis (network-dependent), repeated scrolling, and number of unnecessary modal dismissals. No analytics service is required just to validate with manual device QA.
- In reviews, prioritize one-thumb reach, labels, and clarity above maximum information density.
