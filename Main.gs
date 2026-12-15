/**
 * GŁÓWNY PLIK APLIKACJI
 * Projekt Apps Script powinien być przypisany do arkusza konfiguracji.
 * W zakładce "Konfiguracja" zakres A1:B4:
 * A1 = CIECIE,            B1 = link do arkusza Cięcia
 * A2 = WYSIEW,            B2 = link do arkusza bieżącego roku
 * A3 = WYSIEW_POPRZEDNI,  B3 = link do arkusza poprzedniego roku
 * A4 = UTYLIZACJA,        B4 = link do arkusza Utylizacji
 */

function doGet(e) {
    const page = (e && e.parameter && e.parameter.page)
        ? String(e.parameter.page).toLowerCase()
        : 'home';

    const pages = {
        home: { file: 'Home', title: 'Rejestry produkcyjne' },
        cutting: { file: 'Cutting_', title: 'Rejestr cięcia' },
        sowing: { file: 'Sowing_', title: 'Rejestr wysiewu' },
        disposal: { file: 'Disposal_', title: 'Rejestr utylizacji' }
    };

    const selected = pages[page] || pages.home;

    const template = HtmlService.createTemplateFromFile(selected.file);
    template.appUrl = ScriptApp.getService().getUrl();

    return template.evaluate()
        .setTitle(selected.title)
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getConfigurationValue(key) {
    const configSpreadsheet = SpreadsheetApp.getActiveSpreadsheet();
    if (!configSpreadsheet) {
        throw new Error('Projekt musi być przypisany do arkusza konfiguracji.');
    }

    const configSheet = configSpreadsheet.getSheetByName('Konfiguracja');
    if (!configSheet) {
        throw new Error('Nie znaleziono zakładki "Konfiguracja".');
    }

    const rows = configSheet.getRange('A1:B4').getDisplayValues();
    const row = rows.find(r => String(r[0] || '').trim() === key);

    if (!row || !String(row[1] || '').trim()) {
        throw new Error('Brak linku dla pozycji ' + key + ' w zakładce Konfiguracja (A1:B4).');
    }

    return String(row[1]).trim();
}

function getSpreadsheetIdFromLink(value) {
    const text = String(value || '').trim();
    const match = text.match(/\/d\/([a-zA-Z0-9_-]+)/);
    const id = match ? match[1] : text;

    if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) {
        throw new Error('Nieprawidłowy link lub ID arkusza w konfiguracji: ' + value);
    }

    return id;
}

function getConfiguredSpreadsheet(key) {
    const link = getConfigurationValue(key);
    const id = getSpreadsheetIdFromLink(link);

    try {
        return SpreadsheetApp.openById(id);
    } catch (error) {
        throw new Error('Nie udało się otworzyć arkusza ' + key + '. Sprawdź link i uprawnienia dostępu.');
    }
}

function include(filename) {
    return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function renderHeader(title, subtitle) {
    const template = HtmlService.createTemplateFromFile('Header');
    template.title = title;
    template.subtitle = subtitle;
    return template.evaluate().getContent();
}

/**
 * Sprawdza uprawnienia pracownika do otwarcia modułu.
 */
function checkPagePermission(page, token) {
    const permissions = {
        cutting: 'cutting',
        sowing: 'sowing',
        disposal: 'disposal'
    };

    if (page === 'home') {
        return {
            allowed: true
        };
    }

    const permission = permissions[page];

    if (!permission) {
        throw new Error('Nieznany moduł.');
    }

    const employee = login_requirePermission(token, permission);

    return {
        allowed: true,
        employee: employee
    };
}