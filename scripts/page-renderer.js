/*!
 * Daggerheart: Quick Rules
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { PAGE_TEMPLATE, TABLE_PAGE_TEMPLATE } from "./constants.js";

/**
 * What a Quick Rules page shows between its title and its image. Every part is optional.
 * @typedef {object} PageContent
 * @property {string} [statBlock] - The block the system renders, printed as it is.
 * @property {{label: string, value: string|number}[][]} [rows] - Rows of short facts.
 * @property {string} [description] - Raw HTML, enriched when the page is opened.
 * @property {{label: string, features: PageFeature[]}[]} [featureGroups]
 * @property {{label: string, html: string}[]} [sections] - Titled blocks after the features.
 * @property {string} [source] - The book the document comes from.
 */

/** @typedef {{name: string, form?: string, html: string}} PageFeature */

const PLACEHOLDER_IMAGE = "icons/svg/mystery-man.svg";

/**
 * The system's own tags need the document they are in, so they are resolved before the page is stored.
 * Links and rolls stay as text and are enriched each time the page is opened.
 */
const STORED_ENRICHMENT = { documents: false, links: false, embeds: false, rolls: false };

/** Types that need more than their description, which is all the other types get. */
const CONTENT_BY_TYPE = {
    adversary: statBlock,
    ancestry: linkedFeaturesOnly,
    armor,
    beastform,
    character,
    class: characterClass,
    community: linkedFeaturesOnly,
    domainCard,
    environment: statBlock,
    npc,
    subclass,
    transformation,
    weapon
};

/**
 * Render the HTML of a Quick Rules page, for the bundled reference and for custom content alike.
 * @param {Item|Actor} doc
 * @returns {Promise<string>}
 */
export async function renderDocumentPage(doc) {
    const content = {
        description: doc.system.description,
        source: doc.system.attributionLabel,
        ...await CONTENT_BY_TYPE[doc.type]?.(doc)
    };
    const { source, ...body } = content;
    if (!Object.values(body).some(part => part?.length)) content.description = "No description available.";
    return foundry.applications.handlebars.renderTemplate(PAGE_TEMPLATE, {
        ...content,
        name: doc.name,
        uuid: doc.uuid,
        img: doc.img === PLACEHOLDER_IMAGE ? null : doc.img
    });
}

/**
 * Render a page made of tables.
 * @param {object} page
 * @param {string} page.name
 * @param {string} [page.uuid] - The document the page was made from, when there is one.
 * @param {string} [page.description] - Raw HTML.
 * @param {{label?: string, columns: string[], rows: string[][]}[]} page.tables - Cells hold HTML.
 * @returns {Promise<string>}
 */
export function renderTablePage(page) {
    return foundry.applications.handlebars.renderTemplate(TABLE_PAGE_TEMPLATE, page);
}

/* ------------------------------------------------------------------ */
/*  Content by document type                                           */
/* ------------------------------------------------------------------ */

/**
 * The block the system renders, stored as HTML. An `@Embed` would never go stale, but players have no access
 * to the adversary and environment compendiums, so it would show them nothing, and deep search could not read it.
 */
async function statBlock(doc) {
    const [element] = await doc.system.toEmbed({ includeAttribution: true }, STORED_ENRICHMENT);
    // The wrapper is added again when the page is opened. Stored, it would break once a player's client
    // removes the secret inside it.
    for (const block of element.querySelectorAll("secret-block")) block.replaceWith(...block.childNodes);
    return { statBlock: element.outerHTML, description: null, source: null };
}

async function weapon(doc) {
    const { trait, range, burden, damage } = weaponFacts(doc);
    return {
        rows: [
            [
                { label: _loc("DAGGERHEART.GENERAL.Tiers.singular"), value: doc.system.tier },
                { label: _loc("DAGGERHEART.GENERAL.Trait.single"), value: trait },
                { label: _loc("DAGGERHEART.GENERAL.range"), value: range },
                { label: _loc("DAGGERHEART.GENERAL.burden"), value: burden }
            ],
            [{ label: _loc("DAGGERHEART.GENERAL.damage"), value: damage }]
        ],
        featureGroups: featureGroups(await configuredFeatures(doc))
    };
}

async function armor(doc) {
    const { thresholds, score } = armorFacts(doc);
    return {
        rows: [[
            { label: _loc("DAGGERHEART.GENERAL.Tiers.singular"), value: doc.system.tier },
            { label: _loc("DAGGERHEART.ITEMS.Armor.baseThresholds.base"), value: thresholds },
            { label: _loc("DAGGERHEART.ITEMS.Armor.baseScore"), value: score }
        ]],
        featureGroups: featureGroups(await configuredFeatures(doc))
    };
}

async function characterClass(doc) {
    const { domains, evasion, hitPoints, backgroundQuestions, connections } = doc.system;
    const { inventory } = doc._source.system;
    const linked = await linkedFeatures(doc);
    const ofType = type => linked.filter(f => f.type === type).map(f => f.item);
    const inventoryRow = (label, uuids) => uuids.length ? `<p>${label}${uuids.map(uuid => `@UUID[${uuid}]`).join(", ")}</p>` : "";
    return {
        rows: [
            [{ label: _loc("DAGGERHEART.GENERAL.Domain.plural"), value: domains.map(domainLabel).join(", ") }],
            [
                { label: _loc("DAGGERHEART.ITEMS.Class.startingEvasionScore"), value: evasion },
                { label: _loc("DAGGERHEART.ITEMS.Class.startingHitPoints"), value: hitPoints }
            ]
        ],
        featureGroups: [
            ...featureGroups(ofType("hope").map(itemFeature), _loc("DAGGERHEART.ITEMS.Class.hopeFeatures")),
            ...featureGroups(ofType("class").map(itemFeature), _loc("DAGGERHEART.ITEMS.Class.classFeatures"))
        ],
        sections: sections(
            {
                label: _loc("DAGGERHEART.ITEMS.Class.classItems"),
                html: inventoryRow("", inventory.take)
                    + inventoryRow(`${_loc("DAGGERHEART.ITEMS.Class.guide.inventory.thenChoose")}: `, inventory.choiceA)
                    + inventoryRow(`${_loc("DAGGERHEART.ITEMS.Class.guide.inventory.andEither")}: `, inventory.choiceB)
            },
            { label: "Background Questions", html: list(backgroundQuestions) },
            { label: _loc("DAGGERHEART.ACTORS.Character.connections"), html: list(connections) }
        )
    };
}

async function subclass(doc) {
    const { spellcastingTrait } = doc.system;
    const linked = await linkedFeatures(doc);
    const group = (type, label) => featureGroups(linked.filter(f => f.type === type).map(f => itemFeature(f.item)), _loc(label));
    return {
        rows: spellcastingTrait
            ? [[{ label: _loc("DAGGERHEART.ITEMS.Subclass.spellcastTrait"), value: traitLabel(spellcastingTrait) }]]
            : [],
        featureGroups: [
            ...group("foundation", "DAGGERHEART.ITEMS.Subclass.foundationFeatures"),
            ...group("specialization", "DAGGERHEART.ITEMS.Subclass.specializationFeature"),
            ...group("mastery", "DAGGERHEART.ITEMS.Subclass.masteryFeature")
        ]
    };
}

async function linkedFeaturesOnly(doc) {
    const linked = await linkedFeatures(doc);
    return { featureGroups: featureGroups(linked.map(f => itemFeature(f.item))) };
}

async function transformation(doc) {
    return {
        ...await linkedFeaturesOnly(doc),
        sections: sections({ label: "Questions", html: doc.system.questions })
    };
}

async function beastform(doc) {
    const { tier, mainTrait, examples, advantageOn } = doc.system;
    const advantages = Object.values(advantageOn).map(a => a.value).filter(Boolean).join(", ");
    const row = (field, value) => value ? [[{ label: _loc(`DAGGERHEART.ITEMS.Beastform.FIELDS.${field}.label`), value }]] : [];
    return {
        rows: [
            [
                { label: _loc("DAGGERHEART.GENERAL.Tiers.singular"), value: tier },
                { label: _loc("DAGGERHEART.ITEMS.Beastform.FIELDS.mainTrait.label"), value: traitLabel(mainTrait) }
            ],
            ...row("examples", examples),
            ...row("advantageOn", advantages)
        ],
        ...await linkedFeaturesOnly(doc)
    };
}

function domainCard(doc) {
    const { type, domain, level, recallCost } = doc.system;
    return {
        rows: [
            [
                { label: _loc("DAGGERHEART.ITEMS.DomainCard.type"), value: _loc(CONFIG.DH.DOMAIN.cardTypes[type].label) },
                { label: _loc("DAGGERHEART.GENERAL.Domain.single"), value: domainLabel(domain) },
                { label: _loc("DAGGERHEART.GENERAL.level"), value: level }
            ],
            [{ label: _loc("DAGGERHEART.ITEMS.DomainCard.recallCost"), value: recallCost }]
        ]
    };
}

function character(doc) {
    const { levelData, biography } = doc.system;
    // On a character `system.class` is a getter that finds the class and subclass items.
    const { value: classItem, subclass: subclassItem } = doc.system.class;
    return {
        rows: [[
            { label: _loc("DAGGERHEART.GENERAL.level"), value: levelData.level.current },
            { label: _loc("TYPES.Item.class"), value: [classItem?.name, subclassItem?.name].filter(Boolean).join(" / ") || "-" }
        ]],
        description: biography.background,
        sections: sections({ label: _loc("DAGGERHEART.ACTORS.Character.connections"), html: biography.connections })
    };
}

function npc(doc) {
    return {
        featureGroups: featureGroups(doc.items.filter(item => item.type === "feature").map(itemFeature)),
        sections: sections({
            label: _loc("DAGGERHEART.ACTORS.NPC.FIELDS.motives.label"),
            html: foundry.utils.escapeHTML(doc.system.motives ?? "")
        })
    };
}

/* ------------------------------------------------------------------ */
/*  Labels and facts                                                   */
/* ------------------------------------------------------------------ */

/**
 * The columns of a weapon, as the book prints them.
 * @param {Item} doc
 * @returns {{trait: string, range: string, burden: string, damage: string}}
 */
export function weaponFacts({ system }) {
    const { roll, range, damage } = system.attack;
    return {
        trait: traitLabel(roll.trait),
        range: _loc(CONFIG.DH.GENERAL.range[range]?.label ?? "-"),
        burden: _loc(CONFIG.DH.GENERAL.burden[system.burden]?.label ?? "-"),
        damage: weaponDamage(damage.main)
    };
}

/**
 * @param {Item} doc
 * @returns {{thresholds: string, score: number}}
 */
export function armorFacts({ system }) {
    return { thresholds: `${system.baseThresholds.major} / ${system.baseThresholds.severe}`, score: system.armor.max };
}

/** The dice alone: the system's formula adds the wielder's proficiency, which a page does not know. */
function weaponDamage({ value, type }) {
    const { custom, dice, bonus } = value;
    const formula = custom.enabled ? custom.formula : `${dice}${bonus ? ` ${bonus < 0 ? "-" : "+"} ${Math.abs(bonus)}` : ""}`;
    const types = Array.from(type, t => _loc(CONFIG.DH.GENERAL.damageTypes[t].abbreviation)).join(" | ");
    return types ? `${formula} (${types})` : formula;
}

/** @param {string} trait */
function traitLabel(trait) {
    return _loc(CONFIG.DH.ACTOR.abilities[trait]?.label ?? "-");
}

/** @param {string} domain */
export function domainLabel(domain) {
    return _loc(CONFIG.DH.DOMAIN.allDomains()[domain]?.label ?? domain);
}

/* ------------------------------------------------------------------ */
/*  Features                                                           */
/* ------------------------------------------------------------------ */

/** @returns {PageContent["featureGroups"]} One group, or none when there is nothing to list. */
function featureGroups(features, label = _loc("DAGGERHEART.GENERAL.features")) {
    return features.length ? [{ label, features }] : [];
}

/** @returns {PageFeature} */
function itemFeature({ name, system }) {
    return { name, form: _loc(CONFIG.DH.ITEM.featureForm[system.featureForm]), html: system.description };
}

/**
 * The features of a weapon or armor, which are entries of a config list and not documents.
 * @param {Item} doc
 * @returns {{label: string, description: string}[]}
 */
export function itemFeatureConfigs(doc) {
    const config = doc.type === "weapon" ? CONFIG.DH.ITEM.allWeaponFeatures() : CONFIG.DH.ITEM.allArmorFeatures();
    return Object.keys(doc.system.itemFeatures).map(key => config[key]).filter(Boolean);
}

async function configuredFeatures(doc) {
    const { TextEditor } = foundry.applications.ux;
    return Promise.all(itemFeatureConfigs(doc).map(async ({ label, description }) => ({
        name: _loc(label),
        html: await TextEditor.implementation.enrichHTML(_loc(description), {
            ...STORED_ENRICHMENT,
            relativeTo: doc,
            rollData: doc.getRollData()
        })
    })));
}

/**
 * Load the features a document links. Some types store uuids and others `{type, item}`. Both are read from
 * `_source`, because the initialized field drops every uuid it cannot resolve at once, and compendium items
 * are not loaded yet.
 * @param {Item} doc
 * @returns {Promise<{type: string|null, item: Item}[]>}
 */
export async function linkedFeatures(doc) {
    const entries = doc._source.system.features.map(f => typeof f === "string" ? { type: null, item: f } : f);
    const items = await Promise.all(entries.map(entry => foundry.utils.fromUuid(entry.item)));
    return entries.map((entry, i) => ({ type: entry.type, item: items[i] })).filter(entry => entry.item);
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function sections(...blocks) {
    return blocks.filter(block => block.html);
}

function list(questions) {
    const items = questions.filter(Boolean).map(question => `<li>${foundry.utils.escapeHTML(question)}</li>`);
    return items.length ? `<ul>${items.join("")}</ul>` : "";
}
