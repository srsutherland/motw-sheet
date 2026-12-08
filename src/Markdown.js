// The small markdown subset used in playbook text (DESIGN.md: "Display text is markdown"):
// paragraphs (a string, or an array of paragraph strings), **bold**, *italics*,
// [[wikilinks]] / [[target|text]], and <span class='name'>.
// Wikilinks to basic moves and "+Rating" carry their rating and its value, for its color;
// "+Rating" also shows the value: "+Weird (3)".
//
// Everything is escaped first and only those constructs are turned back into HTML:
// imported hunter files carry their own copy of the playbook, so its text isn't trusted.
import { ratingData } from '@/Format';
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
 * @param {object} [ratings] - the hunter's ratings, { charm: -1, cool: 1, ... }
 * @returns {string} HTML
 */
const termHtml = (target, shown, ratings) => {
    const rating = basicMoveNamed(target)?.rating;
    const attributes = rating
        ? `class="term rated"${ratingData(rating, ratings?.[rating])}`
        : 'class="term"';
    return `<span ${attributes} data-term="${target}">${shown ?? target}</span>`;
};

/**
 * A rating rolled ("+Weird") as HTML, with the hunter's value if known: "+Weird (3)".
 * @param {string} match - the text matched, e.g. "+Weird"
 * @param {string} name - the rating, as written, e.g. "Weird"
 * @param {object} [ratings] - the hunter's ratings, { charm: -1, cool: 1, ... }
 * @returns {string} HTML
 */
const rollRatingHtml = (match, name, ratings) => {
    const rating = name.toLowerCase();
    const value = ratings?.[rating];
    // kept on one line with its rating
    const shown = value === undefined ? match : `${match}&nbsp;(${value})`;
    return `<span class="rated"${ratingData(rating, value)}>${shown}</span>`;
};

/**
 * Text as inline HTML (paragraphs joined by spaces).
 * @param {string|string[]} text - paragraphs
 * @param {object} [ratings] - the hunter's ratings, for the values of rated text
 * @returns {string} HTML
 */
const renderInline = (text, ratings) => escape(paragraphs(text, ' ') ?? '')
    .replace(re_rollRating, (match, name) => rollRatingHtml(match, name, ratings))
    .replace(re_escapedSpan, '<span class="$1">$2</span>')
    .replace(re_wikilink, (match, target, shown) => termHtml(target, shown, ratings))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');

/**
 * Text as HTML paragraphs.
 * @param {string|string[]} text - paragraphs
 * @param {object} [ratings] - the hunter's ratings, for the values of rated text
 * @returns {string} HTML
 */
const render = (text, ratings) => (paragraphs(text, '\n\n') ?? '')
    .split(/\n{2,}/)
    .map((paragraph) => `<p>${renderInline(paragraph, ratings).replace(/\n/g, '<br>')}</p>`)
    .join('');

export { renderInline, render };
