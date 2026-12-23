# Unreleased

- [Changed] Releases are now published as GitHub releases (`module.zip` + `module.json`) and registered on foundryvtt.com automatically; the manifest URL moved from the `main` branch to the latest GitHub release
- [Fixed] Shift+D closes the window when it is open, as its hint says
- [Fixed] Opening Quick Rules again brings the open window forward and keeps your search and page
- [Fixed] The open window updates after *Add to Quick Rules* and after an SRD rebuild
- [Fixed] *Show Players* works when a player's filters hide the page, and on adversary and environment pages
- [Fixed] Custom pages made from characters, NPCs and journal images show their content
- [Added] Weapon and armor pages show tier, trait, range, damage, burden, thresholds, score and features
- [Added] Class, subclass, ancestry, community and beastform pages list their features
- [Added] Adversary and environment pages use the system's stat block, with attack, thresholds and experiences
- [Added] *Weapons by Tier* and *Armor by Tier* pages
- [Added] Loot and consumable tables show what each item does, and every page names its source book
- [Fixed] Adversary pages show names and damage where they showed `@Lookup[...]`
- [Fixed] The system's white adversary and environment icons are visible on the light theme
- [Fixed] Deep search no longer matches link codes
- [Fixed] Favorites survive a rebuild of the SRD and of the custom content
- [Fixed] Players no longer see the *Adversaries by Type* page, and the list follows the permissions of each compendium
- [Fixed] *Send to Chat* works on image pages
- [Breaking][Changed] Daggerheart 2.14.1 or later is required
- [Changed] The bundled rules, classes, adversaries and items are those of Daggerheart 2.14.1
- [Removed] The *Add My Content* macro, which no longer worked. Use **Module Settings → Manage Content**

# 0.2.6

Support for the **Hope & Fear** content the Daggerheart system ships from 2.9.x. The SRD journal
itself was not updated by the system, so *Rebuild SRD - Rules* is unchanged — everything below
comes from the compendiums and needs *Rebuild SRD - All*.

- [Added] **Transformations** (`daggerheart.transformations`): a page per transformation, tagged
  `Transformation`, with its Features and its Questions block, plus a page per feature tagged
  `Transformation Feature`. Their features are linked by UUID instead of embedded, so they are
  resolved before rendering. Also exported by *Generate JSON*, and a "Transformations" summary
  page lists all six
- [Added] **Dread** domain summary — the domain list is now derived from the cards themselves, so
  a domain added by a future release gets its "*X* - All Cards" page without a code change
- [Fixed] **Roll tables produced no pages at all.** The build matched the table names
  `Consumables` and `Loot`, which 2.9.x renamed to `Core Set Consumables` and `Core Set Items`.
  Every table in the pack is now rendered, which also picks up the new `Additional Consumables`,
  `Additional Items` and `Random Objectives`
- [Fixed] Text results in a roll table (`Random Objectives`) rendered as blank rows — their text
  lives in `description`, not `name`. Tables with no real icons also drop the icon column instead
  of repeating the same placeholder die on every row
- [Changed] `daggerheart.transformations` added to the packs the Quick Rules screen treats as
  compendium content, so the new pages answer to the "compendiums" filter
- [Changed] README attribution now cites the **Daggerheart System Reference Document 2.0**, the
  version the Hope & Fear material is published under

The new classes, subclasses, ancestries and communities needed no change — the build already walks
whatever the packs contain.

# 0.2.5

- [Removed] AI-generated `avatar.webp` and its use as the empty-state illustration (no longer permitted); the empty-state panel now shows title/subtitle/text only
- [Changed] `banner.webp` and `thumbnail.webp` replaced with plain black placeholder images (same dimensions as before)


# 0.2.4

- [Fixed] Content toolbar (Prev/Next, font size, theme, Show Players, Send to Chat) no longer wraps buttons to a second line when the window is narrow — the row now scrolls horizontally instead

# 0.2.3

- [Added] **Manage Content** — a single GM-only screen (Module Settings → *Manage Content*) that replaces the old console-driven `QuickRules.AddMyContent()` / `QuickRules.Build()` workflow
  - **My Custom Content tab:** pick compendium folders, whole compendiums, or world folders (Items, Actors, Journals) from a tree, or drag folders/documents into a drop zone; a persistent selection list (survives closing/reopening) with per-entry removal; one destructive *Add to Quick Rules* commit rebuilds your custom content
  - Journals import one page per source page (raw HTML); Items/Actors get the same rich pages as before
  - Compendiums show their **origin module** so duplicate pack labels can be told apart, and added compendiums/folders are marked; adding a whole compendium marks all its folders
  - **SRD Build tab:** *Rebuild SRD - All* and *Rebuild SRD - Rules* with explanations of each
- [Added] **Visibility control:** world content keeps each entity's own permissions; compendium content is visible to players unless you flip a whole compendium to GM-only with the eye toggle (compendium folders and individual items are always visible — restrict at the compendium level)
- [Changed] **Storage moved to a world compendium** (created at runtime, `world.quickrules-custom`) instead of the `📜 Custom Quick Rules` world folder — the custom content now survives module updates and is not declared in `module.json`
- [Removed] The `📜 Custom Quick Rules` world-folder mechanism, the `DaggerheartAddMyContent` window, and the `QuickRules.AddMyContent()` console shortcut (`QuickRules.Open()` / `QuickRules.Build()` still work)

# 0.2.2

- [Performance] Journal cache is now pre-warmed on the `ready` hook — the expensive `pack.getDocuments()` call runs in the background at world load, making the first open near-instant
- [Performance] Added a static session-level journal cache (`_staticJournalCache`) that survives window close/open cycles — no more network round-trips on repeated opens
- [Fixed] Floating button click now calls `DaggerheartQuickRules.Open()` instead of always creating a new instance, consistent with all other entry points

# 0.2.1

- [Removed] AI Rules Assistant (Gemini integration) — the button, `Gemini API Key`/`Gemini Model` settings, and the bundled SRD data file have all been removed

# 0.2.0

- v14 only
- [Fixed] Memory leak: drag event listeners on floating button no longer accumulate on toggle (AbortController)
- [Fixed] render() calls now use ApplicationV2 v14 API (`render({ force: true })` instead of v1 `render(true)`)
- [Fixed] Floating button now respects viewport boundaries with 10px safety margin—cannot be dragged off-screen
- [Changed] MODULE_ID centralized in `scripts/constants.js` — single source of truth for module ID across all files
- [Changed] CSS selectors for body-injected elements (floating button, journal sidebar button) now prefixed with `body` selector and documented

# 0.1.8
- Gemini Integration
**WARNING! - READ THIS:** <https://github.com/brunocalado/daggerheart-quickrules/wiki/How-to-Configure-the-AI-Rules-Assistant-(Free-Tier)>

# 0.1.7
- removed warning
- Refactor

# 0.1.6
- Cache

# 0.1.5
- It will remember the last floating button position.

# 0.1.4
- shift + d warning removed

# 0.1.3
- shift + d works again

# 0.1.2
- You can disable the pulsing effect

# 0.1.1
- fixed: You can show players now
- improved style

# 0.1.0
- You can drag the floating button without open it

# 0.0.9
- CSS will not affect anything else but the module.

# 0.0.5
- deep search