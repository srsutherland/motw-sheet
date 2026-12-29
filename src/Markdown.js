// The small markdown subset used in playbook text (DESIGN.md: "Display text is markdown"):
// paragraphs (a string, or an array of paragraph strings), **bold**, *italics*,
// [[wikilinks]] / [[target|text]], <span class='name'>, and $___: a blank, filled with what was
// picked for one of the object's choose rules (the nth blank, the nth rule).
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

// $___
const re_blank = /\$___/g;
const EMPTY_BLANK = '___';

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
 * How many blanks ($___) a text has.
 * @param {string|string[]} text - paragraphs
 * @returns {number}
 */
const countBlanks = (text) => (paragraphs(text, ' ') ?? '').match(re_blank)?.length ?? 0;

/**
 * Text with its blanks left empty, for where it's shown without its picks.
 * @param {string|string[]} text - paragraphs
 * @returns {string}
 */
const emptyBlanks = (text) => (paragraphs(text, ' ') ?? '').replace(re_blank, EMPTY_BLANK);

/**
 * A blank as HTML: what fills it, or left empty.
 * @param {string} [filling] - shown as written (not markdown)
 * @returns {string} HTML
 */
const blankHtml = (filling) => (filling
    ? `<strong class="blank">${escape(filling)}</strong>`
    : EMPTY_BLANK);

/**
 * Text as inline HTML (paragraphs joined by spaces).
 * @param {string|string[]} text - paragraphs
 * @param {object} [ratings] - the hunter's ratings, for the values of rated text
 * @param {string[]} [blanks] - what fills each blank, in order, shown as written (not markdown);
 *     without one, a blank stays empty
 * @returns {string} HTML
 */
const renderInline = (text, ratings, blanks = []) => {
    let n = 0;
    return escape(paragraphs(text, ' ') ?? '')
        .replace(re_rollRating, (match, name) => rollRatingHtml(match, name, ratings))
        .replace(re_escapedSpan, '<span class="$1">$2</span>')
        .replace(re_wikilink, (match, target, shown) => termHtml(target, shown, ratings))
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.+?)\*/g, '<em>$1</em>')
        // last, so what fills them isn't read as markdown
        .replace(re_blank, () => blankHtml(blanks[n++]));
};

/**
 * Text as HTML paragraphs.
 * @param {string|string[]} text - paragraphs
 * @param {object} [ratings] - the hunter's ratings, for the values of rated text
 * @param {string[]} [blanks] - what fills each blank (renderInline), counted across paragraphs
 * @returns {string} HTML
 */
const render = (text, ratings, blanks = []) => {
    let filled = 0;
    return (paragraphs(text, '\n\n') ?? '')
        .split(/\n{2,}/)
        .map((paragraph) => {
            const html = renderInline(paragraph, ratings, blanks.slice(filled));
            filled += countBlanks(paragraph);
            return `<p>${html.replace(/\n/g, '<br>')}</p>`;
        })
        .join('');
};

export { countBlanks, emptyBlanks, renderInline, render };
