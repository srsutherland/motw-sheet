// Text formatting for the sheet.

const signed = (value) => (value > 0 ? `+${value}` : value === 0 ? '=0' : `${value}`);

// Rating values with their own color (res/styles.css: --color-rating-N); others are clamped
const RATING_COLOR_MIN = -2;
const RATING_COLOR_MAX = 4;

/**
 * The color variable for a rating value, e.g. 1 -> "var(--color-rating-1)".
 * @param {number} value - the rating value
 * @param {string} [kind] - "background" for the background color
 * @returns {string} a CSS color
 */
const ratingColor = (value, kind) => {
    const clamped = Math.min(RATING_COLOR_MAX, Math.max(RATING_COLOR_MIN, value));
    return `var(--color-rating-${kind ? `${kind}-` : ''}${clamped})`;
};

/**
 * The --color-<rating> variables for a hunter's ratings, which color basic move names and
 * "+Rating" in playbook text (res/styles.css: .rated).
 * @param {object} [ratings] - { charm: -1, cool: 1, ... }
 * @returns {object} a style object, e.g. { '--color-charm': 'var(--color-rating--1)', ... }
 */
const ratingColorVars = (ratings) => Object.fromEntries(Object.entries(ratings ?? {})
    .map(([rating, value]) => [`--color-${rating}`, ratingColor(value)]));

/**
 * A ratings line as HTML, each number colored by value:
 * { charm: -1, cool: 1, sharp: 1, tough: 0, weird: 2 }
 *   -> "Charm-1, Cool+1, Sharp+1, Tough=0, Weird+2"
 * @param {object} rating - rating -> value
 * @returns {string} HTML
 */
const ratingLineHtml = (rating) => Object.entries(rating)
    .map(([key, value]) => `${key[0].toUpperCase()}${key.slice(1)}`
        + `<span style="color: ${ratingColor(value)}">${signed(value)}</span>`)
    .join(', ');

export { ratingColor, ratingColorVars, ratingLineHtml };
