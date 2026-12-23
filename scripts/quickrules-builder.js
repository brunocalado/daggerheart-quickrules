/*!
 * Daggerheart: Quick Rules
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Daggerheart Quick Rules - SRD Builder
 * Parses source journals and compendiums to construct the Quick Rules data.
 */

import { MODULE_ID } from "./constants.js";
import { replaceKeyedPages } from "./helpers.js";
import {
    armorFacts, domainLabel, itemFeatureConfigs, linkedFeatures, renderDocumentPage, renderTablePage, weaponFacts
} from "./page-renderer.js";

const PROTECTED_ACRONYMS = ["NPC", "NPCS", "GM", "GMS", "HP", "AP", "DC"];
const MINOR_WORDS = ["is", "your", "a", "the", "on", "in", "to", "of", "an", "and", "with"];

/** The compendiums that become pages, each with the tag its main documents get in the list. */
const PACK_LABELS = {
    "daggerheart.classes": "Class",
    "daggerheart.subclasses": "Subclass",
    "daggerheart.domains": "Domain Card",
    "daggerheart.ancestries": "Ancestry",
    "daggerheart.communities": "Community",
    "daggerheart.armors": "Armor",
    "daggerheart.weapons": "Weapon",
    "daggerheart.consumables": "Consumable",
    "daggerheart.loot": "Loot",
    "daggerheart.adversaries": "Adversary",
    "daggerheart.environments": "Environment",
    "daggerheart.beastforms": "Beastform",
    "daggerheart.transformations": "Transformation"
};

function formatTitle(str) {
    if (!str) return "Untitled";
    let workingStr = str.trim();
    const linkMatch = workingStr.match(/\{([^}]+)\}/);
    if (linkMatch) workingStr = linkMatch[1];
    workingStr = workingStr.replace(/\s+/g, ' ').trim();

    return workingStr.split(' ').map((word, index) => {
        const cleanWord = word.replace(/[^\w\s]/gi, '');
        const lowerWord = cleanWord.toLowerCase();
        if (PROTECTED_ACRONYMS.includes(cleanWord.toUpperCase())) {
            if (word.length > cleanWord.length) return cleanWord.toUpperCase() + word.slice(cleanWord.length);
            return word.toUpperCase();
        }
        if (index > 0 && MINOR_WORDS.includes(lowerWord)) return word.toLowerCase();
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    }).join(' ');
}

function getHeaderLevel(node) {
    if (!node.tagName) return 0;
    const match = node.tagName.match(/^H([1-6])$/);
    return match ? parseInt(match[1]) : 0;
}

/**
 * Converts HTML content to plain text
 */
function htmlToPlainText(html) {
    if (!html) return "";
    const parser = new DOMParser();
    try {
        const doc = parser.parseFromString(html, "text/html");
        // Remove script and style tags
        doc.querySelectorAll('script, style').forEach(el => el.remove());
        // Remove context details containers
        doc.querySelectorAll('details.dh-context-details').forEach(el => el.remove());
        // Get text content
        let text = doc.body.innerText;
        // Clean up multiple spaces while preserving line breaks conceptually
        text = text.replace(/\s+/g, ' ').trim();
        return text;
    } catch (err) {
        return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    }
}

/** @param {Document} doc */
function linkTo(doc) {
    return `@UUID[${doc.uuid}]{${foundry.utils.escapeHTML(doc.name)}}`;
}

/**
 * The page of a roll table, with what each result does next to its name.
 * @param {RollTable} table
 * @returns {Promise<object>}
 */
async function rollTablePage(table) {
    const baseName = formatTitle(table.name);
    const name = /table$/i.test(baseName) ? baseName : `${baseName} Table`;
    const results = table.results.contents.sort((a, b) => a.range[0] - b.range[0]);
    const range = ({ range: [low, high] }) => `<strong>${low === high ? low : `${low}-${high}`}</strong>`;

    let content;
    if (results.some(r => r.documentUuid)) {
        const items = await Promise.all(results.map(r => r.documentUuid ? foundry.utils.fromUuid(r.documentUuid) : null));
        content = {
            columns: ["", "Range", "Item", "Description"],
            rows: results.map((result, i) => [
                `<img src="${items[i]?.img ?? result.img}" alt="">`,
                range(result),
                items[i] ? linkTo(items[i]) : foundry.utils.escapeHTML(result.name),
                items[i]?.system.description ?? result.description
            ])
        };
    } else {
        // Text results carry the entry in their description and share one generic die icon.
        content = { columns: ["Range", "Result"], rows: results.map(r => [range(r), r.description || foundry.utils.escapeHTML(r.name)]) };
    }

    return summaryPage({ name, uuid: table.uuid, description: table.description, tables: [content] }, table.pack);
}

/**
 * @param {Item[]} weapons
 * @returns {Promise<object>}
 */
function weaponSummaryPage(weapons) {
    const tables = [];
    for (const tier of tiersOf(weapons)) {
        for (const slot of ["primaryWeapon", "secondaryWeapon"]) {
            const rows = weapons
                .filter(w => w.system.tier === tier && w.system.secondary === (slot === "secondaryWeapon"))
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(weapon => {
                    const { trait, range, damage, burden } = weaponFacts(weapon);
                    return [linkTo(weapon), trait, range, damage, burden, featureNames(weapon)];
                });
            if (!rows.length) continue;
            tables.push({
                label: `${_loc(`DAGGERHEART.GENERAL.Tiers.${tier}`)} - ${_loc(`DAGGERHEART.ITEMS.Weapon.${slot}.full`)}`,
                columns: ["Name", "Trait", "Range", "Damage", "Burden", "Features"],
                rows
            });
        }
    }
    return summaryPage({ name: "Weapons by Tier", tables }, "daggerheart.weapons");
}

/**
 * @param {Item[]} armors
 * @returns {Promise<object>}
 */
function armorSummaryPage(armors) {
    const tables = tiersOf(armors).map(tier => ({
        label: _loc(`DAGGERHEART.GENERAL.Tiers.${tier}`),
        columns: ["Name", "Base Thresholds", "Base Score", "Features"],
        rows: armors
            .filter(a => a.system.tier === tier)
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(armor => {
                const { thresholds, score } = armorFacts(armor);
                return [linkTo(armor), thresholds, score, featureNames(armor)];
            })
    }));
    return summaryPage({ name: "Armor by Tier", tables }, "daggerheart.armors");
}

function tiersOf(items) {
    return [...new Set(items.map(i => i.system.tier))].sort((a, b) => a - b);
}

function featureNames(item) {
    return itemFeatureConfigs(item).map(({ label }) => foundry.utils.escapeHTML(_loc(label))).join(", ") || "-";
}

/**
 * @param {object} page - See `renderTablePage`.
 * @param {string} sourcePack - The compendium the page tells about. Only users who can see it get the page.
 */
async function summaryPage(page, sourcePack) {
    return {
        name: page.name,
        text: { content: await renderTablePage(page), format: 1 },
        title: { show: false, level: 1 },
        flags: { [MODULE_ID]: { type: "rule", sourcePack } }
    };
}

/**
 * Builds the JSON export from source journals and compendiums
 */
async function buildJSONExport() {
    const sourceCompendiumName = "daggerheart.journals";
    const sourceJournalId = "uNs7ne9VCbbu5dcG";

    const sourcePack = game.packs.get(sourceCompendiumName);
    if (!sourcePack) throw new Error(`Source Compendium '${sourceCompendiumName}' not found.`);

    const sourceJournal = await sourcePack.getDocument(sourceJournalId);
    if (!sourceJournal) throw new Error("Source Journal not found.");

    const jsonData = {
        metadata: {
            title: "Daggerheart Quick Rules - Complete SRD"
        },
        rules: [],
        items: {
            classes: [],
            subclasses: [],
            domains: [],
            ancestries: [],
            communities: [],
            weapons: [],
            armors: [],
            consumables: [],
            loot: [],
            beastforms: [],
            transformations: [],
            adversaries: [],
            environments: []
        }
    };

    // RULES PROCESSING
    const pages = sourceJournal.pages.contents.sort((a, b) => a.sort - b.sort);

    for (const page of pages) {
        if (page.type !== "text") continue;
        const content = page.text.content;
        if (!content) continue;

        const plainText = htmlToPlainText(content);
        jsonData.rules.push({
            name: formatTitle(page.name),
            content: plainText
        });
    }

    // COMPENDIUM ITEMS PROCESSING
    for (const packName of Object.keys(PACK_LABELS)) {
        const pack = game.packs.get(packName);
        if (!pack) continue;

        try {
            const documents = await pack.getDocuments();
            for (const item of documents) {
                const rawDesc = item.system?.description?.value || item.system?.description || "";
                const desc = htmlToPlainText(rawDesc);

                const itemData = {
                    name: item.name,
                    type: item.type
                };
                if (desc) itemData.description = desc;

                // Add type-specific fields
                if (packName === "daggerheart.domains" && item.type === "domainCard") {
                    itemData.domainType = item.system?.type || "-";
                    itemData.domain = item.system?.domain || "-";
                    itemData.level = item.system?.level ?? "-";
                    itemData.recallCost = item.system?.recallCost ?? "-";
                    jsonData.items.domains.push(itemData);
                } else if (packName === "daggerheart.adversaries" && item.type === "adversary") {
                    itemData.tier = item.system?.tier ?? "-";
                    itemData.adversaryType = item.system?.type ? String(item.system.type).charAt(0).toUpperCase() + String(item.system.type).slice(1) : "-";
                    itemData.difficulty = item.system?.difficulty ?? "-";
                    itemData.hitPoints = item.system?.resources?.hitPoints?.max ?? "-";
                    itemData.stress = item.system?.resources?.stress?.max ?? "-";
                    itemData.motivesAndTactics = htmlToPlainText(item.system?.motivesAndTactics || "");

                    if (item.items && item.items.size > 0) {
                        const features = item.items.filter(i => i.type === "feature");
                        itemData.features = features.map(feat => ({
                            name: feat.name,
                            form: feat.system?.featureForm || "passive",
                            description: htmlToPlainText(feat.system?.description || "")
                        }));
                    }
                    jsonData.items.adversaries.push(itemData);
                } else if (packName === "daggerheart.environments" && item.type === "environment") {
                    itemData.tier = item.system?.tier ?? "-";
                    itemData.environmentType = item.system?.type ? String(item.system.type).charAt(0).toUpperCase() + String(item.system.type).slice(1) : "-";
                    itemData.difficulty = item.system?.difficulty ?? "-";
                    itemData.impulses = htmlToPlainText(item.system?.impulses || "");

                    if (item.items && item.items.size > 0) {
                        const features = item.items.filter(i => i.type === "feature");
                        itemData.features = features.map(feat => ({
                            name: feat.name,
                            form: feat.system?.featureForm || "passive",
                            description: htmlToPlainText(feat.system?.description || "")
                        }));
                    }
                    jsonData.items.environments.push(itemData);
                } else if (packName === "daggerheart.beastforms" && item.type === "beastform") {
                    const sys = item.system;
                    if (sys?.tier) itemData.tier = sys.tier;
                    if (sys?.mainTrait) itemData.trait = String(sys.mainTrait).charAt(0).toUpperCase() + String(sys.mainTrait).slice(1);
                    if (sys?.examples) itemData.examples = sys.examples;

                    if (sys?.advantageOn && typeof sys.advantageOn === 'object') {
                        try {
                            const advValues = Object.values(sys.advantageOn).map(o => o.value).filter(Boolean);
                            if (advValues.length > 0) itemData.advantageOn = advValues;
                        } catch (e) {
                            // skip empty advantageOn
                        }
                    }
                    jsonData.items.beastforms.push(itemData);
                } else if (packName === "daggerheart.transformations" && item.type === "transformation") {
                    const questions = htmlToPlainText(item.system?.questions || "");
                    if (questions) itemData.questions = questions;

                    const features = (await linkedFeatures(item)).map(f => f.item);
                    if (features.length > 0) {
                        itemData.features = features.map(feat => ({
                            name: feat.name,
                            form: feat.system?.featureForm || "passive",
                            description: htmlToPlainText(feat.system?.description || "")
                        }));
                    }
                    jsonData.items.transformations.push(itemData);
                } else if (packName === "daggerheart.classes" && item.type === "class") {
                    jsonData.items.classes.push(itemData);
                } else if (packName === "daggerheart.classes" && item.type === "feature") {
                    itemData.featureType = "Class Feature";
                    jsonData.items.classes.push(itemData);
                } else if (packName === "daggerheart.subclasses" && item.type === "subclass") {
                    jsonData.items.subclasses.push(itemData);
                } else if (packName === "daggerheart.subclasses" && item.type === "feature") {
                    itemData.featureType = "Subclass Feature";
                    jsonData.items.subclasses.push(itemData);
                } else if (packName === "daggerheart.ancestries" && item.type === "ancestry") {
                    jsonData.items.ancestries.push(itemData);
                } else if (packName === "daggerheart.ancestries" && item.type === "feature") {
                    itemData.featureType = "Ancestry Feature";
                    jsonData.items.ancestries.push(itemData);
                } else if (packName === "daggerheart.communities" && item.type === "community") {
                    jsonData.items.communities.push(itemData);
                } else if (packName === "daggerheart.communities" && item.type === "feature") {
                    itemData.featureType = "Community Feature";
                    jsonData.items.communities.push(itemData);
                } else if (packName === "daggerheart.weapons" && item.type === "weapon") {
                    jsonData.items.weapons.push(itemData);
                } else if (packName === "daggerheart.armors" && item.type === "armor") {
                    jsonData.items.armors.push(itemData);
                } else if (packName === "daggerheart.consumables" && item.type === "consumable") {
                    jsonData.items.consumables.push(itemData);
                } else if (packName === "daggerheart.loot" && item.type === "loot") {
                    jsonData.items.loot.push(itemData);
                }
            }
        } catch (err) {
            console.warn(`Daggerheart QuickRules | Error processing pack ${packName}:`, err);
        }
    }

    // Remove empty item categories
    Object.keys(jsonData.items).forEach(category => {
        if (Array.isArray(jsonData.items[category]) && jsonData.items[category].length === 0) {
            delete jsonData.items[category];
        }
    });

    // Clean all items: remove fields with empty/falsy/placeholder values
    function cleanObject(obj) {
        if (Array.isArray(obj)) {
            const cleaned = obj.map(cleanObject).filter(item => {
                if (item === null || item === undefined || item === "" || item === "-") return false;
                if (typeof item === 'object' && !Array.isArray(item) && Object.keys(item).length === 0) return false;
                return true;
            });
            return cleaned.length > 0 ? cleaned : undefined;
        }
        if (obj && typeof obj === 'object') {
            const cleaned = {};
            for (const [key, value] of Object.entries(obj)) {
                const cleanedValue = cleanObject(value);
                if (cleanedValue === "" || cleanedValue === null || cleanedValue === undefined || cleanedValue === "-") continue;
                if (Array.isArray(cleanedValue) && cleanedValue.length === 0) continue;
                if (typeof cleanedValue === 'object' && !Array.isArray(cleanedValue) && Object.keys(cleanedValue).length === 0) continue;
                cleaned[key] = cleanedValue;
            }
            return cleaned;
        }
        return obj;
    }

    const optimizedData = cleanObject(jsonData);

    // Download the JSON file
    downloadJSON(optimizedData, `daggerheart-quickrules-${new Date().toISOString().split('T')[0]}.json`);
}

/**
 * Triggers a JSON file download
 */
function downloadJSON(data, filename = "daggerheart-quickrules.json") {
    const jsonString = JSON.stringify(data, null, 2);
    const blob = new Blob([jsonString], { type: "application/octet-stream" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.style.display = "none";
    link.href = url;
    link.download = filename;
    link.setAttribute("download", filename);
    document.body.appendChild(link);

    // Force download with a small delay to ensure browser processes it
    setTimeout(() => {
        link.click();
        setTimeout(() => {
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        }, 100);
    }, 50);
}

/**
 * Builds the Quick Rules SRD compendium from source data.
 * @param {string} mode - 'All' for full build (rules + compendiums), 'Rules' for rules only, or 'json' for JSON export.
 */
export async function buildSRD(mode = 'All') {
    // Handle JSON export mode
    if (mode === 'json') {
        console.log("Daggerheart QuickRules | JSON Export Started.");
        ui.notifications.info("Daggerheart QuickRules | Generating JSON export. Please wait...");

        try {
            await buildJSONExport();
            ui.notifications.info("Daggerheart QuickRules | JSON export complete! File downloaded.");
        } catch (err) {
            console.error("Daggerheart QuickRules | Error during JSON export:", err);
            ui.notifications.error("Daggerheart QuickRules | Error during JSON export. Check console.");
        }
        return;
    }

    const sourceCompendiumName = "daggerheart.journals";
    const sourceJournalId = "uNs7ne9VCbbu5dcG";
    const targetPackName = `${MODULE_ID}.quickrules`;
    const targetJournalName = (mode === 'All') ? "Daggerheart SRD - All" : "Daggerheart SRD - Rules";

    console.log(`Daggerheart QuickRules | Build Started (${mode}).`);
    ui.notifications.info(`Daggerheart QuickRules | Build Started (${mode}). Please wait...`);

    const sourcePack = game.packs.get(sourceCompendiumName);
    if (!sourcePack) {
        ui.notifications.error(`Source Compendium '${sourceCompendiumName}' not found.`);
        return;
    }

    const sourceJournal = await sourcePack.getDocument(sourceJournalId);
    if (!sourceJournal) {
        ui.notifications.error(`Source Journal not found.`);
        return;
    }

    const targetPack = game.packs.get(targetPackName);
    if (!targetPack) {
        ui.notifications.error(`Target Compendium '${targetPackName}' not found.`);
        return;
    }

    if (targetPack.locked) {
        await targetPack.configure({locked: false});
    }

    let targetJournal = (await targetPack.getDocuments({name: targetJournalName}))[0];

    if (!targetJournal) {
        targetJournal = await JournalEntry.create({
            name: targetJournalName,
            ownership: { default: 2 }
        }, {pack: targetPackName});
    }

    const newPagesData = [];

    const pages = sourceJournal.pages.contents.sort((a, b) => a.sort - b.sort);

    let ruleIndex = 1;

    for (const page of pages) {
        if (page.type !== "text") continue;
        const content = page.text.content;
        if (!content) continue;

        const parser = new DOMParser();
        const doc = parser.parseFromString(content, "text/html");
        const body = doc.body;
        const children = Array.from(body.children);

        let h2Buffer = "";
        let h3Buffer = "";
        let lastH2Content = "";

        newPagesData.push({
            name: formatTitle(page.name),
            text: { content: content, format: 1 },
            title: { show: true, level: 1 },
            flags: { [MODULE_ID]: { type: "rule", order: ruleIndex++ } }
        });

        if (children.length === 0) continue;

        let firstNodeLevel = getHeaderLevel(children[0]);
        if (firstNodeLevel === 0) {
            let introBuffer = "";
            for (let i = 0; i < children.length; i++) {
                if (getHeaderLevel(children[i]) > 0) break;
                introBuffer += children[i].outerHTML;
            }
            if (introBuffer) {
                newPagesData.push({
                    name: formatTitle(page.name) + " (Intro)",
                    text: { content: introBuffer, format: 1 },
                    title: { show: false, level: 1 },
                    flags: { [MODULE_ID]: { type: "rule", order: ruleIndex++ } }
                });
            }
        }

        for (let i = 0; i < children.length; i++) {
            const currentNode = children[i];
            const currentLevel = getHeaderLevel(currentNode);

            let contextToInject = "";

            if (currentLevel === 2) {
                if (lastH2Content) {
                    contextToInject = `<div class="dh-context-group">${lastH2Content}</div>`;
                }
                if (h2Buffer) lastH2Content = h2Buffer;
                h2Buffer = "";
                h3Buffer = "";
            }
            else if (currentLevel === 3) {
                if (h2Buffer) {
                    contextToInject = `<div class="dh-context-group">${h2Buffer}</div>`;
                }
                h3Buffer = "";
            }
            else if (currentLevel === 4) {
                if (h3Buffer) {
                    contextToInject = `<div class="dh-context-group">${h3Buffer}</div>`;
                }
            }

            h2Buffer += currentNode.outerHTML;
            if (currentLevel !== 2) {
                 h3Buffer += currentNode.outerHTML;
            }

            if (currentNode.tagName === "BLOCKQUOTE") {
                if (currentNode.innerText.includes("Optional Rule")) {
                    const contentHtml = currentNode.outerHTML;
                    let title = "Optional Rule";
                    const boldEl = currentNode.querySelector('strong, b');
                    if (boldEl) {
                        title = formatTitle(boldEl.innerText);
                    } else {
                        const cleanText = currentNode.innerText.replace(/Optional Rule:?/i, "").trim();
                        if (cleanText.length > 0) {
                            title = "Optional Rule: " + formatTitle(cleanText.split(' ').slice(0, 4).join(' '));
                        }
                    }

                    newPagesData.push({
                        name: title,
                        text: { content: contentHtml, format: 1 },
                        title: { show: false, level: 1 },
                        flags: { [MODULE_ID]: { type: "rule", order: ruleIndex++ } }
                    });
                }
            }

            if (currentNode.tagName === "UL" || currentNode.tagName === "OL") {
                const listItems = Array.from(currentNode.children);
                const fullListHtml = currentNode.outerHTML;

                let listContext = "";
                if (h2Buffer && h2Buffer.trim().length > 0) {
                    listContext = `
                    <details class="dh-context-details">
                        <summary>Show Context</summary>
                        <div class="dh-context-group">${h2Buffer}</div>
                    </details>
                    `;
                }

                for (const li of listItems) {
                    if (li.tagName !== "LI") continue;
                    const text = li.innerText.trim();
                    const match = text.match(/^([^\.\:]+)([:\.])\s+(.+)$/);

                    if (match) {
                        const term = match[1].trim();

                        // Regex to handle standard and smart quotes
                        if (/^["'"\u201C]/.test(term)) continue;

                        const wordCount = term.split(/\s+/).length;
                        if (wordCount > 8) continue;
                        if (term.includes("@UUID") || term.includes("@Compendium")) continue;

                        newPagesData.push({
                            name: formatTitle(term),
                            text: { content: listContext + fullListHtml, format: 1 },
                            title: { show: false, level: 1 },
                            flags: { [MODULE_ID]: { type: "rule", order: ruleIndex++ } }
                        });
                    }
                }
            }

            if (currentLevel > 0) {
                let sectionBuffer = "";
                const rawTitle = currentNode.innerText || "Section";
                const sectionTitle = formatTitle(rawTitle);

                for (let j = i; j < children.length; j++) {
                    const subNode = children[j];
                    const subLevel = getHeaderLevel(subNode);
                    if (j > i && subLevel > 0 && subLevel <= currentLevel) break;
                    sectionBuffer += subNode.outerHTML;
                }

                if (contextToInject) {
                    const contextHtml = `
                    <details class="dh-context-details">
                        <summary>Show Context</summary>
                        ${contextToInject}
                    </details>
                    `;
                    sectionBuffer = contextHtml + sectionBuffer;
                }

                newPagesData.push({
                    name: sectionTitle,
                    text: { content: sectionBuffer, format: 1 },
                    title: { show: false, level: 1 },
                    flags: { [MODULE_ID]: { type: "rule", order: ruleIndex++ } }
                });
            }
        }
    }

    if (mode === 'All') {
        // --- EXISTING ITEM PROCESSING ---
        for (const packName of Object.keys(PACK_LABELS)) {
            const pack = game.packs.get(packName);
            if (!pack) continue;
            try {
                const documents = await pack.getDocuments();
                for (const item of documents) {
                    const label = PACK_LABELS[packName];
                    // Starting equipment ships in the class compendium.
                    const category = item.type === "feature" ? `${label} Feature`
                        : (packName === "daggerheart.classes" && item.type === "loot") ? "Class Item"
                        : label;

                    // --- BOOK OF... DOMAINS LOGIC ---
                    if (packName === "daggerheart.domains" && item.name.includes("Book of")) {
                        try {
                            const parser = new DOMParser();
                            const doc = parser.parseFromString(item.system.description, "text/html");
                            // Iterate over paragraphs to find "Name: Text" patterns
                            const paragraphs = doc.querySelectorAll('p');

                            for (const p of paragraphs) {
                                // Get plain text to check pattern
                                const text = p.textContent.trim();
                                const match = text.match(/^([^:]+):\s+(.*)$/);

                                if (match) {
                                    const subName = match[1].trim();
                                    // Avoid creating pages for extremely long "names" (likely paragraphs with colons later)
                                    if (subName.length > 50) continue;

                                    const pageTitle = formatTitle(subName);

                                    // Construct content with link to original
                                    let pageHtml = p.outerHTML;

                                    pageHtml += `
                                        <div style="margin-top: 20px; text-align: center; border-top: 1px solid #4b0000; padding-top: 10px;">
                                            <p>Source: @UUID[${item.uuid}]{${item.name}}</p>
                                        </div>
                                    `;

                                    newPagesData.push({
                                        name: pageTitle,
                                        text: { content: pageHtml, format: 1 },
                                        title: { show: false, level: 1 },
                                        flags: { [MODULE_ID]: { sourcePack: packName, category: "Spell", key: `spell:${item.uuid}:${pageTitle}` } }
                                    });
                                }
                            }
                        } catch (err) {
                            console.warn(`Error parsing Book of content for ${item.name}`, err);
                        }
                    }

                    newPagesData.push({
                        name: formatTitle(item.name),
                        text: { content: await renderDocumentPage(item), format: 1 },
                        title: { show: false, level: 1 },
                        flags: { [MODULE_ID]: { sourcePack: packName, category, key: `doc:${item.uuid}` } }
                    });
                }
            } catch (err) {
                console.error(`Daggerheart QuickRules | Error processing pack ${packName}:`, err);
            }
        }

        // --- LOOT TABLES PROCESSING ---
        try {
            const lootTablePackName = "daggerheart.rolltables";
            const lootPack = game.packs.get(lootTablePackName);

            if (lootPack) {
                console.log(`Daggerheart QuickRules | Processing Loot Tables from ${lootTablePackName}...`);
                const tables = await lootPack.getDocuments();

                for (const table of tables) {
                    newPagesData.push(await rollTablePage(table));
                }
            } else {
                console.warn(`Daggerheart QuickRules | Loot Table Pack '${lootTablePackName}' not found.`);
            }

        } catch (err) {
             console.error("Daggerheart QuickRules | Error building Loot Tables:", err);
        }


        // --- EQUIPMENT SUMMARY PAGES ---
        try {
            const weapons = await game.packs.get("daggerheart.weapons")?.getDocuments();
            if (weapons) newPagesData.push(await weaponSummaryPage(weapons.filter(i => i.type === "weapon")));
            const armors = await game.packs.get("daggerheart.armors")?.getDocuments();
            if (armors) newPagesData.push(await armorSummaryPage(armors.filter(i => i.type === "armor")));
        } catch (err) {
            console.error("Daggerheart QuickRules | Error building equipment summaries:", err);
        }

        // --- GENERATE SUMMARY PAGE: ADVERSARIES BY TYPE ---
        try {
            const advPack = game.packs.get("daggerheart.adversaries");
            if (advPack) {
                const docs = await advPack.getDocuments();
                const grouped = {};

                docs.forEach(d => {
                    const t = _loc(CONFIG.DH.ACTOR.allAdversaryTypes()[d.system.type]?.label ?? "Other");
                    if (!grouped[t]) grouped[t] = [];
                    grouped[t].push(d);
                });

                const sortedKeys = Object.keys(grouped).sort();

                let summaryHtml = `<h1>Adversaries by Type</h1>`;

                sortedKeys.forEach(type => {
                    summaryHtml += `<h2>${type}</h2><ul>`;
                    grouped[type].sort((a, b) => {
                        const tierA = Number(a.system.tier) || 0;
                        const tierB = Number(b.system.tier) || 0;
                        if (tierA !== tierB) return tierA - tierB;
                        return a.name.localeCompare(b.name);
                    });

                    grouped[type].forEach(adv => {
                        const tier = adv.system.tier ?? "?";
                        summaryHtml += `<li>@Compendium[daggerheart.adversaries.${adv.id}]{${adv.name}} - Tier ${tier}</li>`;
                    });
                    summaryHtml += `</ul>`;
                });

                newPagesData.push({
                    name: "Adversaries by Type",
                    text: { content: summaryHtml, format: 1 },
                    title: { show: false, level: 1 },
                    flags: { [MODULE_ID]: { type: "rule", sourcePack: "daggerheart.adversaries" } }
                });
            }
        } catch (e) {
            console.error("Daggerheart QuickRules | Error building Adversary List:", e);
        }

        // --- DOMAIN SUMMARY PAGES ---
        try {
            const domainPack = game.packs.get("daggerheart.domains");
            if (domainPack) {
                console.log("Daggerheart QuickRules | Building Domain Summaries...");
                const allCards = await domainPack.getDocuments();
                // Derived from the cards themselves so a domain introduced by a later release
                // (Dread, from Hope & Fear) gets its summary page without a code change.
                const domainCards = allCards.filter(i => i.type === "domainCard" && i.system?.domain);
                const domains = [...new Set(domainCards.map(i => i.system.domain))]
                    .map(id => ({ id, name: domainLabel(id) }))
                    .sort((a, b) => a.name.localeCompare(b.name));

                for (const { id, name: domainName } of domains) {
                    const cards = domainCards.filter(i => i.system.domain === id);

                    let summaryHtml = `<h1>${domainName} - All Cards</h1>`;

                    const maxLevel = Math.max(10, ...cards.map(c => Number(c.system.level) || 0));

                    for (let lvl = 1; lvl <= maxLevel; lvl++) {
                        const levelCards = cards.filter(c => Number(c.system.level) === lvl);

                        if (levelCards.length > 0) {
                            summaryHtml += `<h2>Level ${lvl}</h2>`;
                            summaryHtml += `<ul class="dh-sub-list">`;

                            levelCards.sort((a, b) => a.name.localeCompare(b.name));

                            for (const card of levelCards) {
                                let cleanDesc = (card.system.description?.value || card.system.description || "").replace(/<[^>]+>/g, ' ').trim();

                                summaryHtml += `
                                    <li style="margin-bottom: 8px;">
                                        <strong>${card.name}:</strong> ${cleanDesc}
                                        <span style="white-space: nowrap;">@UUID[${card.uuid}]{Open}</span>
                                    </li>`;
                            }
                            summaryHtml += `</ul>`;
                        }
                    }

                    newPagesData.push({
                        name: `${domainName} - All Cards`,
                        text: { content: summaryHtml, format: 1 },
                        title: { show: false, level: 1 },
                        flags: { [MODULE_ID]: { type: "rule", sourcePack: "daggerheart.domains" } }
                    });
                }
            }
        } catch (err) {
            console.error("Daggerheart QuickRules | Error building Domain Summaries:", err);
        }

        // --- TRANSFORMATION SUMMARY PAGE ---
        try {
            const transformationPack = game.packs.get("daggerheart.transformations");
            if (transformationPack) {
                console.log("Daggerheart QuickRules | Building Transformation Summary...");
                const docs = await transformationPack.getDocuments();
                const transformations = docs
                    .filter(d => d.type === "transformation")
                    .sort((a, b) => a.name.localeCompare(b.name));

                if (transformations.length > 0) {
                    let summaryHtml = `<h1>Transformations</h1><ul class="dh-sub-list">`;

                    for (const transformation of transformations) {
                        const cleanDesc = htmlToPlainText(transformation.system?.description || "");
                        summaryHtml += `
                            <li style="margin-bottom: 8px;">
                                <strong>${transformation.name}:</strong> ${cleanDesc}
                                <span style="white-space: nowrap;">@UUID[${transformation.uuid}]{Open}</span>
                            </li>`;
                    }
                    summaryHtml += `</ul>`;

                    newPagesData.push({
                        name: "Transformations",
                        text: { content: summaryHtml, format: 1 },
                        title: { show: false, level: 1 },
                        flags: { [MODULE_ID]: { type: "rule", sourcePack: "daggerheart.transformations" } }
                    });
                }
            }
        } catch (err) {
            console.error("Daggerheart QuickRules | Error building Transformation Summary:", err);
        }
    }

    if (newPagesData.length > 0) {
        // Rules, tables and summaries have no document of their own, so they are told apart by name and by
        // their place among the pages of that name.
        const seen = new Map();
        for (const page of newPagesData) {
            const flags = page.flags[MODULE_ID];
            if (flags.key) continue;
            const count = (seen.get(page.name) ?? 0) + 1;
            seen.set(page.name, count);
            flags.key = `rule:${page.name}:${count}`;
        }
        await replaceKeyedPages(targetJournal, newPagesData);
        console.log(`Daggerheart QuickRules | Build Complete!`);
        targetJournal.sheet.render(true);
    } else {
        console.warn("Daggerheart QuickRules | No content generated.");
    }
}