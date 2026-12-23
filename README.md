# 📜 Daggerheart: Quick Rules 📜

**Instant Rule Reference for Foundry VTT**

<p align="center"><img width="900" src="docs/preview-w.webp" alt="White Mode"></p>

<p align="center"><img width="900" src="docs/preview-d.webp" alt="Dark Mode"></p>

Access the Daggerheart rules and your own custom notes instantly without cluttering your screen.

[![Buy Me a Coffee](https://img.shields.io/badge/Buy_Me_a_Coffee-Donate-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/mestredigital) [![More Modules](https://img.shields.io/badge/Foundry%20VTT-More%20Modules-red?style=for-the-badge&logo=gamepad)](https://mestredigital.online/pages/projetos-en)

## 🌟 Overview & Features

### ⚡ Instant Access

* **Floating Button:** A draggable `?` button stays on your canvas for one-click access.

* **Keyboard Shortcut:** Press `Shift + D` to toggle the window instantly.

* **Sidebar Integration:** Adds a convenient "Open Quick Rules" button to the Daggerheart System Menu.

<p align="center"><img width="400" src="docs/buttons.webp" alt="Buttons"></p>

### 📖 Enhanced Reading Experience

* **🔍 Search & Filter:** Instantly find rules, terms, or mechanics by typing.

* **⭐ Favorites:** Pin your most-referenced rules to a dedicated tab for quick lookup.

* **👁️ Adjustable Text:** Increase or decrease font size on the fly for better readability.

* **Light and Dark:** Switch between the light and the dark theme inside the window. Your choice is saved.

Every class, weapon, armor, adversary and item in the Daggerheart compendiums has its own page with its numbers and features. The pages *Weapons by Tier* and *Armor by Tier* put all the equipment side by side.

### 🛠️ Customization

* **Floating Button settings:** Each user can hide the `?` button, change its size or turn on a pulse, with **Show Floating Button**, **Floating Button Size** and **Pulse Floating Button** in the module settings.

* **Manage Content (GM only):** open **Module Settings → Manage Content** to bring your own content into Quick Rules. Pick compendium folders, whole compendiums, or world folders (Items, Actors, Journals) from the tree, or drag them into the drop zone, then press **Add to Quick Rules**. Journals import one page per source page.

* **Smart Permissions:** world content keeps each entity's own permissions; compendium content is visible to players unless you flip a whole compendium to **GM-only** with the eye toggle (compendium folders and individual items are always visible — restrict at the compendium level).

* **Custom content survives updates:** your entries are stored in a world compendium created automatically, so they are not lost when the module updates.

* **Rebuild the SRD:** the same screen has a **SRD Build** tab to rebuild the bundled reference (*All* or *Rules only*).

You can learn more at [How to Add Your Content
](https://github.com/brunocalado/daggerheart-quickrules/wiki/How-to-Add-Your-Content)

## ⚙️ Usage

### Opening the Rules

1. Press **Shift + D** on your keyboard. Press it again to close the window.

2. Click the **Floating `?` Button** on your screen.

3. Or go to the **Daggerheart Menu** (Sidebar) and click **Open Quick Rules**.

4. You can also use a macro `QuickRules.Open();`. 

<p align="center"><img width="400" src="docs/buttons.webp" alt="Buttons"></p>

### Reading & Navigation

* **Search:** Type in the top bar to filter the list.

* **Deep Search:** Toggle to search within titles or throughout the entire text.

* **Filter:** The buttons above the search bar show or hide the rules, the compendium pages and your custom content.

* **Favorite:** Click the star icon (☆) next to any page to add it to your Favorites tab.

* **Share:** Click the "Send to Chat" button inside an entry to post it to the Chat.

* **Show Players (GM):** Click the "Show Players" button inside an entry to open it on every player's screen.

### Adding Your Own Content (GM)

* Open **Module Settings → Manage Content**, choose sources from the tree or drop zone, set compendium visibility if needed, then click **Add to Quick Rules**. See [How to Add Your Content](https://github.com/brunocalado/daggerheart-quickrules/wiki/How-to-Add-Your-Content).

## 🚀 Installation

It needs Foundry VTT v14 and version 2.14.1 or later of the Daggerheart system.

Install via the Foundry VTT Module browser or use this manifest link:

```js
https://github.com/brunocalado/daggerheart-quickrules/releases/latest/download/module.json
```

## ⚖️ Credits

* **Code License:** GNU GPLv3.

**Disclaimer:** This module is an independent creation and is not affiliated with Darrington Press. This product includes materials from the Daggerheart System Reference Document 2.0, Critical Role, LLC. under the terms of the Darrington Press Community Gaming (DPCGL) License. More information can be found at [https://www.daggerheart.com](https://www.daggerheart.com).

# 🧰 My Daggerheart Modules

| Module | Description |
| :--- | :--- |
| 💀 [**Adversary Manager**](https://github.com/brunocalado/daggerheart-advmanager) | Scale adversaries instantly and build balanced encounters. |
| 🖼️ [**Art Mapper**](https://github.com/brunocalado/dh-assets) | Automatically assigns artwork to system compendiums, actors, tokens, and custom module content — keeping your visuals organized and up to date. |
| 💥 [**Critical**](https://github.com/brunocalado/daggerheart-critical) | Animated criticals. |
| 💠 [**Custom Stat Tracker**](https://github.com/brunocalado/dh-new-stat-tracker) | Add custom trackers to actors. |
| ☠️ [**Death Moves**](https://github.com/brunocalado/daggerheart-death-moves) | Enhances the Death Move moment with a dramatic interface and full automation. |
| 📏 [**Distances**](https://github.com/brunocalado/daggerheart-distances) | Visualizes combat ranges with customizable rings and hover calculations. |
| 📦 [**Extra Content**](https://github.com/brunocalado/daggerheart-extra-content) | Homebrew content pack. |
| 😱 [**Fear Tracker**](https://github.com/brunocalado/daggerheart-fear-tracker) | Adds an animated slider bar with configurable fear tokens to the UI. |
| 🧟 [**Horde**](https://github.com/brunocalado/dh-horde) | Explode single horde tokens into dozens of individual tokens and manage their movement and stats automatically. |
| 🎁 [**Mystery Box**](https://github.com/brunocalado/dh-mystery-box) | Introduces mystery box mechanics for random loot and surprises. |
| 📝 [**Nice Sheets**](https://github.com/brunocalado/dh-nice-sheets) | An alternative character sheet with a resource sidebar, ranked trait plaques, and the character's art filling the background. |
| ⚡ [**Quick Actions**](https://github.com/brunocalado/daggerheart-quickactions) | Quick access to common mechanics like Falling Damage, Downtime, etc. |
| 📜 [**Quick Rules**](https://github.com/brunocalado/daggerheart-quickrules) | Fast and accessible reference guide for the core rules. |
| 🤖 [**Resource Macros**](https://github.com/brunocalado/daggerheart-fear-macros) | Automatically executes macros when the Fear, Hope, Stress, HP, or Armor resources change. |
| 🎲 [**Stats**](https://github.com/brunocalado/daggerheart-stats) | Tracks dice rolls from GM and Players. |
| 🧠 [**Stats Toolbox**](https://github.com/brunocalado/dh-statblock-importer) | Import actors using a statblock. |
| 🛒 [**Store**](https://github.com/brunocalado/daggerheart-store) | A dynamic, interactive, and fully configurable in-game store. |
| 🔍 [**Unidentified**](https://github.com/brunocalado/dh-unidentified) | Obfuscates item names and descriptions until they are identified by the players. |
| 🌌 [**Void**](https://github.com/brunocalado/the-void-unofficial) | Unofficial module that brings The Void playtesting content — experimental classes, subclasses, ancestries, communities, adversaries, loot, weapons, and more. |

# 🗺️ Adventures

| Adventure | Description |
| :--- | :--- |
| ✨ [**I Wish**](https://github.com/brunocalado/i-wish-daggerheart-adventure) | A wealthy merchant is cursed; one final expedition may be the only hope. |
| 💣 [**Suicide Squad**](https://github.com/brunocalado/suicide-squad-daggerheart-adventure) | Criminals forced to serve a ruthless master in a land on the brink of war. |
