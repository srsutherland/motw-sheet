// Text formatting for the sheet.

const signed = (value) => (value > 0 ? `+${value}` : value === 0 ? '=0' : `${value}`);

/**
 * The data attributes of text colored by a rating (res/styles.css: .rated): the rating, and
 * its value if known.
 * @param {string} rating - e.g. "tough"
 * @param {number} [value] - e.g. 1
 * @returns {string} HTML attributes, e.g. ' data-rating-name="tough" data-rating="1"'
 */
const ratingData = (rating, value) => ` data-rating-name="${rating}"`
    + (value === undefined ? '' : ` data-rating="${value}"`);

/**
 * A ratings line as HTML, each number marked with its rating (res/styles.css: .rated):
 * { charm: -1, cool: 1, sharp: 1, tough: 0, weird: 2 }
 *   -> "Charm-1, Cool+1, Sharp+1, Tough=0, Weird+2"
 * @param {object} rating - rating -> value
 * @returns {string} HTML
 */
const ratingLineHtml = (rating) => Object.entries(rating)
    .map(([key, value]) => `${key[0].toUpperCase()}${key.slice(1)}`
        + `<span class="rated"${ratingData(key, value)}>${signed(value)}</span>`)
    .join(', ');

export { ratingData, ratingLineHtml, signed };
