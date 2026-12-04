// The small markdown subset used in playbook text (DESIGN.md: "Display text is markdown"):
// paragraphs (a string, or an array of paragraph strings), **bold**, *italics*,
// [[wikilinks]] / [[target|text]], and <span class='name'>.
// Wikilinks to basic moves and "+Rating" carry their rating (data-rating), for its color.
//
// Everything is escaped first and only those constructs are turned back into HTML:
// imported hunter files carry their own copy of the playbook, so its text isn't trusted.
import { basicMoveNamed } from '@/PlaybookData';

// <span class='roll'>+Weird</span>, as escaped
const re_escapedSpan = /&lt;span class=(?:'|&quot;)([a-z-]+)(?:'|&quot;)&gt;(.*?)&lt;\/span&gt;/g;
// [[target]] or [[target|shown text]]
const re_wikilink = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/g;
// "+Tough" (a rating rolled), not "+1 Tough"
const re_rollRating = /\+(Charm|Cool|Sharp|Tough|Weird)\b/gi;

const escape = (text) => text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const paragraphs = (text, separator) => (Array.isArray(text) ? text.join(separator) : text);

/**
 * A wikilink as HTML: a term, with the rating of the basic move it names (if any).
 * @param {string} target - what the link names, e.g. "kick some ass"
 * @param {string} [shown] - the text shown instead of the target
 * @returns {string} HTML
 */
const termHtml = (target, shown) => {
    const rating = basicMoveNamed(target)?.rating;
    const rated = rating ? ` rated" data-rating="${rating}` : '';
    return `<span class="term${rated}" data-term="${target}">${shown ?? target}</span>`;
};

const renderInline = (text) => escape(paragraphs(text, ' ') ?? '')
    .replace(re_rollRating, (match, rating) => (
        `<span class="rated" data-rating="${rating.toLowerCase()}">${match}</span>`
    ))
    .replace(re_escapedSpan, '<span class="$1">$2</span>')
    .replace(re_wikilink, (match, target, shown) => termHtml(target, shown))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

const render = (text) => (paragraphs(text, '\n\n') ?? '')
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${renderInline(paragraph).replace(/\n/g, '<br>')}</p>`)
    .join('');

export { renderInline, render };
