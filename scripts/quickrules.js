/*!
 * Daggerheart: Quick Rules
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID, CUSTOM_PACK_ID } from "./constants.js";
import { buildSRD } from "./quickrules-builder.js";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/** What a user has before changing anything. Each entry is a flag on the user. */
const DEFAULT_PREFERENCES = {
    favorites: [],
    filters: { rules: true, compendiums: true, custom: true },
    fontSize: 14,
    theme: "light",
    deepSearch: false
};

/**
 * The bundled journal, kept for the whole session: loading its pages takes a few seconds.
 * @type {Promise<JournalEntry|null>|null}
 */
let journalPromise = null;

/** @param {keyof DEFAULT_PREFERENCES} name */
function preference(name) {
    return game.user.getFlag(MODULE_ID, name) ?? DEFAULT_PREFERENCES[name];
}

/** The Quick Rules window: a list of pages on the left and the open page on the right. */
export class DaggerheartQuickRules extends HandlebarsApplicationMixin(ApplicationV2) {
    /** @override */
    static DEFAULT_OPTIONS = {
        id: MODULE_ID,
        tag: "form",
        classes: ["daggerheart-quickrules-window"],
        window: {
            title: "Daggerheart: Quick Rules",
            icon: "fas fa-book-open",
            resizable: true,
            contentClasses: ["dh-quickrules-container"]
        },
        position: {
            width: 1050,
            height: 750
        },
        actions: {
            viewPage: DaggerheartQuickRules._onViewPage,
            sharePage: DaggerheartQuickRules._onSharePage,
            toggleFavorite: DaggerheartQuickRules._onToggleFavorite,
            toggleViewMode: DaggerheartQuickRules._onToggleViewMode,
            changeFontSize: DaggerheartQuickRules._onChangeFontSize,
            toggleFilter: DaggerheartQuickRules._onToggleFilter,
            toggleTheme: DaggerheartQuickRules._onToggleTheme,
            forceOpen: DaggerheartQuickRules._onForceOpen,
            clearSearch: DaggerheartQuickRules._onClearSearch,
            toggleDeepSearch: DaggerheartQuickRules._onToggleDeepSearch
        }
    };

    /** @override */
    static PARTS = {
        sidebar: {
            template: `modules/${MODULE_ID}/templates/sidebar.hbs`,
            scrollable: [".dh-page-list"]
        },
        content: {
            template: `modules/${MODULE_ID}/templates/content.hbs`
        }
    };

    selectedPageId = null;
    searchQuery = "";
    viewMode = "all";

    /** Pages in the list, sorted by name. Null until they are loaded. */
    _pages = null;

    /** Every page by id, listed or not, so a page the GM shows opens even when the list leaves it out. */
    _pageMap = new Map();

    /** Page ids by their place in the rules. */
    _ruleOrder = new Map();

    _enrichCache = new Map();
    _searchTexts = new Map();

    /* ------------------------------------------------------------------ */
    /*  Public API                                                         */
    /* ------------------------------------------------------------------ */

    /** @returns {DaggerheartQuickRules|undefined} The window, when it is open. */
    static get current() {
        return foundry.applications.instances.get(MODULE_ID);
    }

    static Open() {
        const app = this.current ?? new this();
        return app.render({ force: true });
    }

    static Toggle() {
        return this.current ? this.current.close() : this.Open();
    }

    /**
     * Open the window, or reuse it, on a given page.
     * @param {string} pageId
     */
    static async showPage(pageId) {
        const app = this.current ?? new this();
        app.viewMode = "all";
        app.selectedPageId = pageId;
        await app.render({ force: true });
    }

    static async Build(mode = "All") {
        await buildSRD(mode);
        await this.refresh();
    }

    static async Reset() {
        for (const name of Object.keys(DEFAULT_PREFERENCES)) await game.user.unsetFlag(MODULE_ID, name);
        await this.current?.close();
        ui.notifications.info("Daggerheart Quick Rules | User settings reset.");
    }

    /** Drop everything read from the compendiums, and draw the window again when it is open. */
    static async refresh() {
        journalPromise = null;
        const app = this.current;
        if (!app) return;
        app._pages = null;
        await app.render();
    }

    /** Load the bundled journal ahead of the first open. */
    static async prewarmCache() {
        try {
            await this.#getJournal();
        } catch (err) {
            console.warn("Daggerheart Quick Rules | Could not load the journal ahead of time:", err);
        }
    }

    static #getJournal() {
        journalPromise ??= this.#loadJournal().catch(err => {
            journalPromise = null;
            throw err;
        });
        return journalPromise;
    }

    static async #loadJournal() {
        const pack = game.packs.get(`${MODULE_ID}.quickrules`);
        // The second one exists instead of the first after a rebuild with the rules alone.
        for (const name of ["Daggerheart SRD - All", "Daggerheart SRD - Rules"]) {
            const [journal] = await pack?.getDocuments({ name }) ?? [];
            if (journal) return journal;
        }
        return null;
    }

    /* ------------------------------------------------------------------ */
    /*  Pages                                                              */
    /* ------------------------------------------------------------------ */

    async _loadPages() {
        const filters = preference("filters");
        const pages = [];
        this._pageMap.clear();
        this._ruleOrder.clear();
        this._enrichCache.clear();
        this._searchTexts.clear();

        const journal = await DaggerheartQuickRules.#getJournal();
        for (const page of journal?.pages ?? []) {
            const { type, sourcePack, order } = page.flags[MODULE_ID] ?? {};
            this._pageMap.set(page.id, page);
            if (Number.isInteger(order)) this._ruleOrder.set(order, page.id);
            const listed = (type === "rule" ? filters.rules : filters.compendiums)
                && (!sourcePack || game.packs.get(sourcePack)?.visible);
            if (listed) pages.push(page);
        }

        // Custom content is in a world compendium that the Manage Content window creates.
        const customJournals = await game.packs.get(CUSTOM_PACK_ID)?.getDocuments() ?? [];
        for (const page of customJournals.flatMap(j => j.pages.contents)) {
            // Ownership decides whether the page is known at all, the filter only whether it is listed.
            if (!page.testUserPermission(game.user, "OBSERVER")) continue;
            this._pageMap.set(page.id, page);
            if (filters.custom) pages.push(page);
        }

        this._pages = pages.sort((a, b) => a.name.localeCompare(b.name));
    }

    async _enrichPage(page) {
        let html = this._enrichCache.get(page.id);
        if (html === undefined) {
            html = await foundry.applications.ux.TextEditor.implementation.enrichHTML(page.text.content, {
                secrets: game.user.isGM,
                relativeTo: page
            });
            this._enrichCache.set(page.id, html);
        }
        return html;
    }

    /**
     * The words a reader sees on a page, in lower case. Links count by their label, and rolls not at all.
     * @param {JournalEntryPage} page
     * @returns {string}
     */
    _getSearchText(page) {
        let text = this._searchTexts.get(page.id);
        if (text === undefined) {
            const html = (page.text?.content ?? "")
                .replace(/<details class="dh-context-details">[\s\S]*?<\/details>/gi, " ")
                .replace(/<span class="dh-open-link">.*?<\/span>/g, " ")
                .replace(/<[^>]*>/g, " ");
            text = foundry.utils.unescapeHTML(html)
                .replace(/(?:@\w+\[[^\]]*\]|\[\[.*?\]\])(?:\{([^}]*)\})?/g, (_match, label) => label ?? " ")
                .toLowerCase();
            this._searchTexts.set(page.id, text);
        }
        return text;
    }

    /* ------------------------------------------------------------------ */
    /*  Rendering                                                          */
    /* ------------------------------------------------------------------ */

    /** @override */
    async _prepareContext(options) {
        const context = await super._prepareContext(options);
        if (!this._pages) await this._loadPages();
        return Object.assign(context, { theme: preference("theme"), isGM: game.user.isGM });
    }

    /** @override */
    async _preparePartContext(partId, context, options) {
        const shared = await super._preparePartContext(partId, context, options);
        const own = partId === "sidebar" ? this._prepareSidebar() : await this._prepareContent();
        return { ...shared, ...own };
    }

    _prepareSidebar() {
        const favorites = new Set(preference("favorites"));
        const pages = this.viewMode === "favorites" ? this._pages.filter(p => favorites.has(p.id)) : this._pages;
        const pagesByLetter = {};
        for (const page of pages) {
            const { type, sourcePack, category } = page.flags[MODULE_ID] ?? {};
            const letter = page.name.charAt(0).toUpperCase();
            pagesByLetter[letter] ??= [];
            pagesByLetter[letter].push({
                id: page.id,
                name: page.name,
                category,
                isFavorite: favorites.has(page.id),
                isCompendium: !!sourcePack && type !== "rule",
                isCustom: page.pack === CUSTOM_PACK_ID
            });
        }
        return {
            pagesByLetter,
            hasPages: pages.length > 0,
            viewMode: this.viewMode,
            filters: preference("filters"),
            searchQuery: this.searchQuery,
            deepSearch: preference("deepSearch")
        };
    }

    async _prepareContent() {
        const page = this._pageMap.get(this.selectedPageId);
        if (!page) return {};
        const context = { hasPage: true, name: page.name, fontSize: preference("fontSize") };

        const { order } = page.flags[MODULE_ID] ?? {};
        if (Number.isInteger(order)) {
            context.neighbors = { previous: this._ruleOrder.get(order - 1), next: this._ruleOrder.get(order + 1) };
        }

        if (page.type === "image") return { ...context, image: page.src };
        const html = await this._enrichPage(page);
        return {
            ...context,
            html: preference("deepSearch") && this.searchQuery ? this._highlightText(html, this.searchQuery) : html
        };
    }

    /** @override */
    _syncPartState(partId, newElement, priorElement, state) {
        // The search hides rows, so it has to run before the scroll position is restored.
        if (partId === "sidebar") this._filterList(newElement);
        super._syncPartState(partId, newElement, priorElement, state);
    }

    /** @override */
    _attachPartListeners(partId, htmlElement, options) {
        super._attachPartListeners(partId, htmlElement, options);
        if (partId !== "sidebar") return;
        htmlElement.querySelector(".dh-search-input").addEventListener("input", foundry.utils.debounce(event => {
            this.searchQuery = event.target.value;
            this._filterList();
        }, 300));
    }

    /** @override */
    async _onRender(context, options) {
        await super._onRender(context, options);
        this.element.querySelector(".window-content").classList.toggle("light", context.theme === "light");
        // The list is not drawn again when only the page changes.
        for (const button of this.element.querySelectorAll(".dh-page-btn")) {
            button.classList.toggle("active", button.dataset.pageId === this.selectedPageId);
        }
    }

    /**
     * Mark every match of the search in the text of a page.
     * @param {string} html
     * @param {string} query
     * @returns {string}
     */
    _highlightText(html, query) {
        const term = query.trim();
        if (!term) return html;
        const regex = new RegExp(`(${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "i");
        const container = document.createElement("div");
        container.innerHTML = html;
        const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
        const nodes = [];
        while (walker.nextNode()) nodes.push(walker.currentNode);
        for (const node of nodes) {
            if (!regex.test(node.nodeValue) || node.parentElement.closest("style, .dh-context-details")) continue;
            // Splitting by a captured group puts the matches at the odd places.
            node.replaceWith(...node.nodeValue.split(regex).map((part, i) => {
                if (i % 2 === 0) return part;
                const mark = document.createElement("mark");
                mark.className = "dh-highlight";
                mark.textContent = part;
                return mark;
            }));
        }
        return container.innerHTML;
    }

    /**
     * Hide the pages that do not match the search.
     * @param {HTMLElement} [root] - The sidebar.
     */
    _filterList(root = this.parts.sidebar) {
        const term = this.searchQuery.toLowerCase().trim();
        const deepSearch = preference("deepSearch");
        const matches = page => !term
            || page.name.toLowerCase().includes(term)
            || (deepSearch && this._getSearchText(page).includes(term));
        const visible = new Set(this._pages.filter(matches).map(page => page.id));
        for (const group of root.querySelectorAll(".dh-letter-group")) {
            let isEmpty = true;
            for (const item of group.querySelectorAll(".dh-page-item")) {
                const isVisible = visible.has(item.dataset.pageId);
                item.classList.toggle("hidden", !isVisible);
                if (isVisible) isEmpty = false;
            }
            group.classList.toggle("hidden", isEmpty);
        }
    }

    _scrollListToTop() {
        this.parts.sidebar.querySelector(".dh-page-list").scrollTop = 0;
    }

    /* ------------------------------------------------------------------ */
    /*  Actions                                                            */
    /* ------------------------------------------------------------------ */

    static async _onViewPage(_event, target) {
        this.selectedPageId = target.dataset.pageId;
        await this.render({ parts: ["content"] });
    }

    static async _onToggleViewMode(_event, target) {
        if (this.viewMode === target.dataset.mode) return;
        this.viewMode = target.dataset.mode;
        this._scrollListToTop();
        await this.render({ parts: ["sidebar"] });
    }

    static async _onToggleFilter(_event, target) {
        const filters = { ...preference("filters") };
        filters[target.dataset.filter] = !filters[target.dataset.filter];
        await game.user.setFlag(MODULE_ID, "filters", filters);
        this._pages = null;
        this._scrollListToTop();
        await this.render({ parts: ["sidebar"] });
    }

    static async _onToggleFavorite(_event, target) {
        const { pageId } = target.dataset;
        const favorites = preference("favorites");
        const wasFavorite = favorites.includes(pageId);
        await game.user.setFlag(MODULE_ID, "favorites", wasFavorite
            ? favorites.filter(id => id !== pageId)
            : [...favorites, pageId]);
        if (this.viewMode === "favorites") {
            await this.render({ parts: ["sidebar"] });
            return;
        }
        // Drawing the whole list again, some 2000 rows, would delay the star.
        target.classList.toggle("is-fav", !wasFavorite);
        target.querySelector("i").classList.replace(wasFavorite ? "fas" : "far", wasFavorite ? "far" : "fas");
        target.dataset.tooltip = wasFavorite ? "Add to Favorites" : "Remove from Favorites";
    }

    static async _onToggleDeepSearch() {
        await game.user.setFlag(MODULE_ID, "deepSearch", !preference("deepSearch"));
        await this.render();
    }

    static _onClearSearch() {
        this.searchQuery = "";
        const input = this.parts.sidebar.querySelector(".dh-search-input");
        input.value = "";
        input.focus();
        this._filterList();
    }

    static async _onToggleTheme() {
        await game.user.setFlag(MODULE_ID, "theme", preference("theme") === "dark" ? "light" : "dark");
        await this.render({ parts: ["content"] });
    }

    static async _onChangeFontSize(_event, target) {
        const step = { up: 2, down: -2 }[target.dataset.direction];
        const size = step ? Math.clamp(preference("fontSize") + step, 10, 32) : DEFAULT_PREFERENCES.fontSize;
        await game.user.setFlag(MODULE_ID, "fontSize", size);
        // Drawing the page again would lose the reader's place.
        this.parts.content.style.fontSize = `${size}px`;
    }

    static async _onForceOpen() {
        const page = this._pageMap.get(this.selectedPageId);
        // Only custom pages: the bundled pack is closed to players, yet this window reads it on their clients.
        const reachesPlayers = page.pack !== CUSTOM_PACK_ID
            || game.users.some(u => !u.isGM && page.testUserPermission(u, "OBSERVER"));
        if (!reachesPlayers) {
            ui.notifications.warn("Players do not have permission to see this custom page.");
            return;
        }
        await game.settings.set(MODULE_ID, "forceOpenRequest", { pageId: page.id, time: Date.now() });
        ui.notifications.info("Daggerheart Quick Rules | Showing page to all players.");
    }

    static async _onSharePage() {
        const page = this._pageMap.get(this.selectedPageId);
        // Everyone reads the chat, so secrets are left out, also for the GM.
        const body = page.type === "image"
            ? `<img src="${foundry.utils.escapeHTML(page.src)}" alt="">`
            : await foundry.applications.ux.TextEditor.implementation.enrichHTML(page.text.content, { relativeTo: page });
        await ChatMessage.implementation.create({
            content: `
                <div class="chat-card dh-quickrules-card">
                    <header class="card-header"><h3>${foundry.utils.escapeHTML(page.name)}</h3></header>
                    <div class="card-content themed theme-dark">${body}</div>
                </div>`,
            speaker: ChatMessage.implementation.getSpeaker({ alias: "Quick Rules" })
        });
    }
}
