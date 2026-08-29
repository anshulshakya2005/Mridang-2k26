/*
 * Minimal CSV builder for the admin exports.
 *
 * Hand-rolled rather than pulling in a dependency: the whole job is
 * quoting and joining, and the one subtlety that matters (formula
 * injection) is not handled by most CSV libraries anyway.
 */

/*
 * Excel, LibreOffice and Google Sheets treat a leading =, +, -, @, tab
 * or CR as the start of a formula. A registration `message` reading
 * "=HYPERLINK(...)" would then execute when an organiser opens the
 * export. Prefixing a single quote makes the cell literal text.
 *
 * This matters here specifically because `message` and `performanceLink`
 * are free text supplied by the public.
 */
const FORMULA_TRIGGERS = ["=", "+", "-", "@", "\t", "\r"];

const escapeCell = (value) => {
    if (value === null || value === undefined) {
        return "";
    }

    let text = String(value);

    if (FORMULA_TRIGGERS.includes(text.charAt(0))) {
        text = `'${text}`;
    }

    // Double up any quote, then wrap - the standard CSV escape. Applied
    // unconditionally so a value containing a comma, a quote or a
    // newline cannot break the column alignment.
    return `"${text.replace(/"/g, '""')}"`;
};

/**
 * Builds a CSV document.
 *
 * @param {Array<{ key: string, header: string, map?: Function }>} columns
 * @param {Array<object>} rows
 */
const toCsv = (columns, rows) => {
    const head = columns.map((c) => escapeCell(c.header)).join(",");

    const body = rows.map((row) =>
        columns
            .map((c) => escapeCell(c.map ? c.map(row) : row[c.key]))
            .join(",")
    );

    /* CRLF and a UTF-8 BOM: without the BOM, Excel on Windows opens the
       file as the local ANSI codepage and mangles any non-ASCII
       character - college names and student names here are full of
       them. */
    return `\uFEFF${[head, ...body].join("\r\n")}\r\n`;
};

/**
 * Sets the headers that make a browser download the payload as a file
 * rather than render it.
 */
const sendCsv = (res, filename, csv) => {
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader(
        "Content-Disposition",
        `attachment; filename="${filename}"`
    );

    // Lets the dashboard read the filename back when it saves the blob,
    // which it cannot do by default on a cross-origin response.
    res.setHeader(
        "Access-Control-Expose-Headers",
        "Content-Disposition"
    );

    return res.status(200).send(csv);
};

const timestampedName = (prefix) => {
    const stamp = new Date()
        .toISOString()
        .slice(0, 16)
        .replace(/[:T]/g, "-");

    return `${prefix}-${stamp}.csv`;
};

export { toCsv, sendCsv, timestampedName, escapeCell };
