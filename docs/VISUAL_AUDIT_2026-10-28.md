# Smart Shop — 15-screenshot UI craft audit

**Date:** 2026-10-28  
**Source:** Fifteen Android screenshots supplied as private Google Drive links, filenames `Screenshot_20261028_162746.jpg` through `Screenshot_20261028_162908.jpg`, plus the earlier reported clipped purchase-detail screenshot `Screenshot_20261028_162151.jpg`.

**Purpose:** Mobile-specific craft pass before physical Android acceptance of Phase C. This is a **visual audit** and code follow-up, not a claim that store review has accepted the application.

## Design position

**Smart Shop is a grocery shopping companion, not a generic finance/AI dashboard.** Its distinctive design should emerge from the actual behavior: photographing shelves, using familiar past products, checking prices, building a cart, and seeing how shopping affects a budget.

**Visual identity:** A calm paper-and-ink *market ledger*. Retain deep market green, pear/lime accent, warm pale background, product photography, a strong peso-number hierarchy, and deliberately small receipt-like dividers. Use branded typography/spacing consistently, not random shadows, gradients, abstract AI patterns or hero stock photos. Keep dark mode equally deliberate.

**Functional identity:** The most important action on each screen should be immediately visible and labeled for what the user is doing. A photo is always the user's actual photo, not generated illustration. Click-first interactions take precedence over long scrolling. The user should never need to decipher provider names, generic motivational slogans, confidence diagnostics or system-debug copy.

**Quality rules:** 
- One dominant surface per screen. Avoid every element becoming an equally tall, equally rounded white card.
- On receipt rows, a long product name can use as many lines as needed. Its amount belongs on a separate line/price row that cannot collide with the title.
- Price labels use Philippine peso formatting and should not be vertically clipped, cropped or confused with cart projections. Keep actual and planned totals clearly separate.
- Text must be useful or omitted. Prefer `Continue shopping`, `Add a product` or `Check today's price` over generic hype or technical narration.
- Use consistent Lucide icons with labels and ≥44dp targets; minimize interface noise and avoid animated/indeterminate percentages that imply unavailable data.
- Interactive data must be explainable. Category shares represent item-level completed spending, chart bars represent selected completed checkouts; never silently include cart drafts.
- Modals preserve stable headings, scrollable content and accessible close action; actions should be distinguishable without relying solely on color.
- User privacy and actual data processing remain clear through discoverable About/Scan information.

## Screens audited and findings

| Screenshot (time) | Surface | Observation | Decision |
|---|---|---|---|
| 16:27:46 | Home top | Dark budget hero is the strongest visual identity, but copy is verbose and status says `actual on track`; planned warning occupies another whole card | Use compact warning with icon, shorter headroom language and purpose-built shopping CTA |
| 16:27:51 | Home lower | Several near-identical horizontal white cards and promotional language add scrolling before useful history | Replace slogan with functional Add action and remove redundant explanatory footer |
| 16:27:56 | Budget | Clear simple budget form, not a blocker | Keep existing; preserve readable amount validation |
| 16:28:03 | Cart top | Totals are readable, but spending + products create vertical repetition | Preserve actual-vs-planned separation, simplify list rows |
| 16:28:07 | Cart bottom | Item prices compete with product names on narrow rows; unnecessary text on repeat | Put the line total in the metadata line below the full product name |
| 16:28:12 | Add hub | Compact Camera / Gallery / Manual controls and product imagery are appropriate | Preserve as core experience; no provider diagnostics |
| 16:28:18 | Empty/manual Add wizard | Optional photo placeholder dominates the form; name field is one line | Make name a wrapped multi-line editor; keep fixed primary button |
| 16:28:23 | Buy again sheet | Product photos and previous prices are a strong differentiated experience | Preserve; keep last price as reference only, explicit price verification |
| 16:28:31 | Buy again review | Long recognized names in one-line field can begin offscreen; actual photo is visible | Wrap the name so users can inspect beginning and full packaging text |
| 16:28:37 | Discard dialog | Dialog styling is consistent but destructive button insufficiently distinct | Give destructive action a deliberate outlined treatment |
| 16:28:45 | History collapsed | Tappable summaries reduce scrolling | Preserve receipt-like compact rows |
| 16:28:51 | History expanded | Multi-line names and prices are visually cramped and have no consistent hierarchy with Insights | Place receipt amount after the product name in its own meta row |
| 16:28:58 | Insights top/trend/categories | Generic three-card dashboard; bar labels can be clipped (leftmost Oct label) | Dark receipt-inspired spending hero, enough chart-label space and compact category captions |
| 16:29:03 | Insights lower | Repeated rows/categories/products, but `See all` drilldown is valuable | Keep top-three previews and separate detail sheets, avoid dumping full lists by default |
| 16:29:08 | Most bought sheet | Sheet is legible but long names require responsive wrapping | Maintain responsive layout and real measured product variants |
| 16:21:51 (earlier) | Completed purchases sheet | Large amount is clipped vertically against subtitle; receipt amounts crowd names | Already fixed in Phase C and to be revalidated on Android |

**Not attributed to Smart Shop:** The bright blue/grey floating gear consistently sits over unrelated pages. This may come from the Android device environment or assistive/overlay tooling; there is no matching gear control on Insights in the app source. Verify whether it persists with the overlay service disabled before changing Smart Shop code for it.

## Work implemented on Phase C feature branch

- Receipt-style dark Insights overview with a clear completed-spending hierarchy, real receipt icon, and balanced white supporting data sections.
- Increased chart-label width/padding; clear tap target and selected bar details.
- Compact category language and less repeated progress-bar explanation.
- Fixed completed-purchase sheet header clipping; fixed full product-name and amount hierarchy for both Insights and History.
- Wrapped Add wizard product name input; no horizontal scrolling obscuring the start of long product names.
- Cart product amounts moved into a structured meta row below the title.
- Shortened Home budget language and transformed lengthy near-limit/over-limit warning cards into compact actionable status rows.
- Distinctive destructive actions in AppDialog; preservation of accessibility and cancel semantics.

## Android revalidation gates

1. **Insights**: ensure 7D/30D/90D/All, readable bar labels including the first, real amounts, combined category/date selection, all-time grouping and product drilldowns.
2. **Price readability**: verify full sheet total `₱2,118.50` (and longer prices) is not clipped; price below a long `Safeguard … 115g ×6` name across Insights, History and Cart.
3. **Input correctness**: verify Add's multiline name field can edit name prefixes/suffixes, scan still prepopulates, price still requires explicit current-day confirmation, Save still works with keyboard open, and historical thumbnail reuse remains intact.
4. **Visual rhythm**: compare Home/Insights deep hero, paper surfaces, lime actions, themed modal buttons and icons in light and dark modes. No clipped content at large Android font scale or narrow viewport.
5. **Behavior**: ensure budget status thresholds, duplicate choices, checkout once-only, user account isolation and non-billable Buy again behavior remain unchanged.

## Store review context

Apple's official App Review Guidelines emphasize utility, differentiated functionality, good design and adequate app-likeness (sections 4.1–4.3). Google Play's Functionality, Content and User Experience rules emphasize stability, adequate utility, responsiveness and an engaging mobile experience. Neither store describes a blanket rule that an app with a generic look is *automatically* rejected. Smart Shop should exceed the underlying quality bar and stand on genuinely useful shopping behavior; polished UI alone is insufficient.

**Release gate:** The Phase C PR is **draft** until the user confirms the refreshed Android presentation and normal functionality. `dev` and `main` remain stable.
