/**
 * Wspólne funkcje dla formularzy Cięcia i Wysiewu.
 */

/**
 * Zabezpiecza tekst przed potraktowaniem go jako formuły w arkuszu.
 */
const safeText = value =>
    /^[=+\-@]/.test(value) ? "'" + value : value;

const MONTH_NAMES = [
    'Styczeń', 'Luty', 'Marzec', 'Kwiecień',
    'Maj', 'Czerwiec', 'Lipiec', 'Sierpień',
    'Wrzesień', 'Październik', 'Listopad', 'Grudzień'
];

function getAssortmentConfig() {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName('Asortymenty');

    if (!sheet) {
        throw new Error('Nie znaleziono zakładki Asortymenty w konfiguracji.');
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) return [];

    const values = sheet.getRange(2, 1, lastRow - 1, 3)
        .getDisplayValues();

    return values
        .map(row => ({
            assortment: String(row[0] || '').trim(),
            type: String(row[1] || '').trim(),
            seedBatch: String(row[2] || '').trim()
        }))
        .filter(row => row.assortment);
}