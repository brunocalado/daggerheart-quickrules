/*!
 * Daggerheart: Quick Rules
 * Copyright (c) 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

import { PAGE_TEMPLATE } from "./constants.js";

/**
 * What a Quick Rules page shows between its title and its image. Every part is optional.
 * @typedef {object} PageContent
 * @property {{label?: string, value: string|number}[][]} [rows] - Rows of short facts.
 * @property {string} [description] - Raw HTML, enriched when the page is opened.
 * @property {{label: string, html: string}[]} [sections] - Titled blocks after the description.
 * @property {{name: string, form: string, html: string}[]} [features]
 */

const PLACEHOLDER_IMAGE = "icons/svg/mystery-man.svg";

/** Types that need more than their description, which is all the other types get. */
const CONTENT_BY_TYPE = { adversary, environment, beastform, character, domainCard, npc, transformation };

/**
 * Render the HTML of a Quick Rules page, for the bundled reference and for custom content alike.
 * Links, rolls and other enrichers stay as text in it.
 * @param {Item|Actor} doc
 * @returns {Promise<string>}
 */
export async function renderDocumentPage(doc) {
    const content = await CONTENT_BY_TYPE[doc.type]?.(doc) ?? { description: doc.system.description };
    const img = doc.img && doc.img !== PLACEHOLDER_IMAGE ? doc.img : null;
    if (!Object.values(content).some(part => part?.length)) content.description = "No description available.";
    return foundry.applications.handlebars.renderTemplate(PAGE_TEMPLATE, {
        name: doc.name,
        uuid: doc.uuid,
        img,
        ...content
    });
}

/* ------------------------------------------------------------------ */
/*  Content by document type                                           */
/* ------------------------------------------------------------------ */

function adversary(doc) {
    const { tier, type, difficulty, resources, description, motivesAndTactics } = doc.system;
    return {
        rows: [
            [{ label: "Tier", value: tier }, { label: "Type", value: capitalize(type) }, { label: "Difficulty", value: difficulty }],
            [{ label: "HP", value: resources.hitPoints.max }, { label: "Stress", value: resources.stress.max }]
        ],
        description,
        sections: sections({ label: "Motives & Tactics", html: motivesAndTactics }),
        features: features(embeddedFeatures(doc))
    };
}

function environment(doc) {
    const { tier, type, difficulty, description, impulses } = doc.system;
    return {
        rows: [[{ label: "Tier", value: tier }, { label: "Type", value: capitalize(type) }, { label: "Difficulty", value: difficulty }]],
        description,
        sections: sections({ label: "Impulses", html: impulses }),
        features: features(embeddedFeatures(doc))
    };
}

function beastform(doc) {
    const { tier, mainTrait, examples, advantageOn, description } = doc.system;
    const advantages = Object.values(advantageOn).map(a => a.value).join(", ");
    return {
        rows: [
            [{ label: "Tier", value: tier }, { label: "Trait", value: capitalize(mainTrait) }],
            examples ? [{ label: "Examples", value: examples }] : null,
            advantages ? [{ label: "Advantage On", value: advantages }] : null
        ].filter(Boolean),
        description
    };
}

function character(doc) {
    const { levelData, biography } = doc.system;
    // On a character `system.class` is a getter that finds the class and subclass items.
    const { value: characterClass, subclass } = doc.system.class;
    return {
        rows: [[
            { label: "Level", value: levelData.level.current },
            { label: "Class", value: [characterClass?.name, subclass?.name].filter(Boolean).join(" / ") || "-" }
        ]],
        description: biography.background,
        sections: sections({ label: "Connections", html: biography.connections })
    };
}

function domainCard(doc) {
    const { type, domain, level, recallCost, description } = doc.system;
    return {
        rows: [
            [{ value: capitalize(type) }, { value: capitalize(domain) }, { label: "Level", value: level }],
            [{ label: "Recall Cost", value: recallCost }]
        ],
        description
    };
}

function npc(doc) {
    return {
        description: doc.system.description,
        sections: sections({ label: "Motives", html: doc.system.motives }),
        features: features(embeddedFeatures(doc))
    };
}

async function transformation(doc) {
    return {
        description: doc.system.description,
        features: features(await linkedFeatures(doc)),
        sections: sections({ label: "Questions", html: doc.system.questions })
    };
}

/* ------------------------------------------------------------------ */
/*  Helpers                                                            */
/* ------------------------------------------------------------------ */

function capitalize(text) {
    return text ? text.charAt(0).toUpperCase() + text.slice(1) : "-";
}

function sections(...blocks) {
    return blocks.filter(block => block.html);
}

function embeddedFeatures(actor) {
    return actor.items.filter(item => item.type === "feature");
}

function features(items) {
    return items.map(({ name, system }) => ({
        name,
        form: capitalize(system.featureForm),
        html: system.description.replace(/<\/?p[^>]*>/g, " ")
    }));
}

/**
 * Load the features a document links by uuid. They are read from `_source`, because the initialized
 * field drops every uuid it cannot resolve at once, and compendium items are not loaded yet.
 * @param {Item} doc
 * @returns {Promise<Item[]>}
 */
export async function linkedFeatures(doc) {
    const items = await Promise.all(doc._source.system.features.map(uuid => foundry.utils.fromUuid(uuid)));
    return items.filter(Boolean);
}
