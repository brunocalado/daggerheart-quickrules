/*!
 * Daggerheart: Quick Rules
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { MODULE_ID } from "./constants.js";

const PAGE_BATCH_SIZE = 50;

/**
 * Replace all pages of a journal. Every page carries a `key` flag that says what it was made from, and one whose
 * key is already in the journal keeps its id, because users' favorites hold page ids.
 *
 * The pages are created again and not updated: an update merges, so it would keep flags that a page no longer has.
 * @param {JournalEntry} journal
 * @param {object[]} pages - Page data, each with a different `key` flag.
 */
export async function replaceKeyedPages(journal, pages) {
    const ids = new Map(journal.pages.map(page => [page.getFlag(MODULE_ID, "key"), page.id]));
    const data = pages.map(page => ({
        ...page,
        _id: ids.get(page.flags[MODULE_ID].key) ?? foundry.utils.randomID()
    }));
    await journal.deleteEmbeddedDocuments("JournalEntryPage", [], { deleteAll: true });
    for (let i = 0; i < data.length; i += PAGE_BATCH_SIZE) {
        await journal.createEmbeddedDocuments("JournalEntryPage", data.slice(i, i + PAGE_BATCH_SIZE), { keepId: true });
    }
}
