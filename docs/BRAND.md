# Smart Shop — visual identity v1

## Personality

Calm, considered, approachable, a little editorial. A shopping companion that makes personal finance feel empowering rather than intimidating. Product-first branding, not an unnamed UI kit.

**Brand line:** Better budgets, better buys.

**Signature interaction:** The "budget headroom" hero, with a warm dotted ledger divider, high-contrast large monetary amount, a lime progress indicator, and a small "on track" / "over limit" status. This differentiates estimated cart spend from actual spending.

## Signature mark

The asymmetric rounded-square **S** brand mark with its bottom-right dot is original code in `BrandMark`. It appears in the app header and Settings. It is a provisional brand mark, not final trademark or app-store icon artwork.

## Palette
| Token | Light | Dark | Use |
|---|---|---|---|
| `background` | `#F5F7F1` | `#0D1713` | App canvas |
| `surface` | `#FFFFFF` | `#192720` | Cards, input surfaces |
| `ink` | `#14271D` | `#EFF8ED` | Main text |
| `muted` | `#68796C` | `#ADC1AF` | Secondary text |
| `primary` | `#187951` | `#9ADCB3` | Links, actions |
| `hero` | `#143828` | `#254632` | Headroom hero |
| `accent` | `#D6EF80` | `#DCF48C` | Signature lime highlight |

## Design tokens and implementation

- Design decisions go in `src/theme.ts`, not individual screen files.
- `AppThemeProvider` resolves System, Light, and Dark appearance; user setting persists in AsyncStorage.
- Android and iOS `userInterfaceStyle` is `automatic` and `expo-system-ui` is included.
- Every screen should use `useAppTheme()` and the `useUI()` shared typography/input styles.
- New components must be tested in both palettes, including contrast, disabled states, cart warnings and form placeholder readability.
- Use custom brand elements sparingly and keep prices easier to scan than decorations.

## Future design refinements

- Final app icon and refined brand mark (after choosing app naming/branding)
- Illustrated empty states, personalized spending milestones, gentle motion
- Real receipt-inspired category dividers and data visualization
- Typographic system with consistent monetary tabular numbers, accessible scaling, and minimum touch targets
