/**
 * BACKEND – REJESTR UTYLIZACJI
 * Listy pobierane z zakładki "Utylizacja"
 * w głównym arkuszu konfiguracji.
 *
 * Dane zapisywane do zakładki "Dane"
 * w osobnym pliku wskazanym w Konfiguracja!B4.
 */

const DISPOSAL_CONFIG_SHEET = 'Utylizacja';
const DISPOSAL_DATA_SHEET = 'Dane';
const DISPOSAL_CUSTOM_VALUE = '__CUSTOM__';


/**
 * Pobiera listy do formularza.
 */
function disposal_getFormOptions(token) {
    login_requireSession(token);

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(DISPOSAL_CONFIG_SHEET);

    if (!sheet) {
        throw new Error('Nie znaleziono zakładki "Utylizacja" w pliku konfiguracji.');
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
        throw new Error('Brak danych w zakładce "Utylizacja".');
    }

    const values = sheet.getRange(2, 1, lastRow - 1, 4)
        .getDisplayValues();

    const getColumn = index => [...new Set(
        values
            .map(row => String(row[index] || '').trim())
            .filter(Boolean)
    )];

    const reasons = getColumn(2);

    if (!reasons.includes('Inny')) {
        reasons.push('Inny');
    }

    return {
        assortments: getColumn(0),
        locations: getColumn(1),
        reasons: reasons,
        gramatures: getColumn(3)
    };
}


/**
 * Zapisuje zgłoszenie utylizacji.
 */
function disposal_submitEntry(data, token) {
    const employee = login_requireSession(token);

    if (!data || typeof data !== 'object') {
        throw new Error('Nie otrzymano danych formularza.');
    }

    const options = disposal_getFormOptions(token);

    const dateText = String(data.date || '').trim();
    const assortment = String(data.assortment || '').trim();
    const week = Number(data.week);
    const day = Number(data.day);
    const location = String(data.location || '').trim();
    const reason = String(data.reason || '').trim();
    const customReason = String(data.customReason || '').trim();

    // Data
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) {
        throw new Error('Wybierz prawidłową datę utylizacji.');
    }

    const dateParts = dateText.split('-').map(Number);
    const disposalDate = new Date(
        dateParts[0],
        dateParts[1] - 1,
        dateParts[2]
    );

    if (
        disposalDate.getFullYear() !== dateParts[0] ||
        disposalDate.getMonth() !== dateParts[1] - 1 ||
        disposalDate.getDate() !== dateParts[2]
    ) {
        throw new Error('Podana data utylizacji jest nieprawidłowa.');
    }

    // Asortyment
    if (!options.assortments.includes(assortment)) {
        throw new Error('Wybierz asortyment z dostępnej listy.');
    }

    // Partia
    if (!Number.isInteger(week) || week < 1 || week > 53) {
        throw new Error('Wybierz tydzień partii od 01 do 53.');
    }

    if (!Number.isInteger(day) || day < 1 || day > 7) {
        throw new Error('Wybierz dzień partii od 1 do 7.');
    }

    const batch = String(week).padStart(2, '0') + '/' + day;

    // Miejsce utylizacji
    if (!options.locations.includes(location)) {
        throw new Error('Wybierz prawidłowe miejsce utylizacji.');
    }

    // Powód
    if (!options.reasons.includes(reason)) {
        throw new Error('Wybierz powód utylizacji z dostępnej listy.');
    }

    let finalReason = reason;

    if (reason === 'Inny') {
        if (!customReason) {
            throw new Error('Wpisz własny powód utylizacji.');
        }
        finalReason = customReason;
    }

    // Pola zależne od miejsca utylizacji
    let palletCount = '';
    let massKg = '';
    let gramature = '';
    let packageCount = '';

    if (location === 'Produkcja (utylizacja paletek)') {
        palletCount = disposal_positiveInteger(data.palletCount, 'Liczba paletek');
    } else if (location === 'Chłodnia (utylizacja ściętych liści)') {
        massKg = disposal_positiveNumber(data.massKg, 'Masa utylizowanego towaru');
    } else if (location === 'Chłodnia (utylizacja gotowych opakowań)') {
        const selectedGramature = String(data.gramature || '').trim();
        const customGramature = String(data.customGramature || '').trim();

        if (selectedGramature === DISPOSAL_CUSTOM_VALUE) {
            const customNumber = disposal_positiveNumber(
                customGramature,
                'Własna gramatura'
            );

            gramature = customNumber;
        } else {
            if (!options.gramatures.includes(selectedGramature)) {
                throw new Error('Wybierz gramaturę z dostępnej listy lub wpisz własną.');
            }
            gramature = selectedGramature;
        }

        packageCount = disposal_positiveInteger(
            data.packageCount,
            'Liczba utylizowanych opakowań'
        );
    } else {
        throw new Error('Nieobsługiwane miejsce utylizacji.');
    }

    // Pracownik
    const employeeName = String(
        employee && employee.fullName ? employee.fullName : ''
    ).trim();

    if (!employeeName) {
        throw new Error('Nie udało się ustalić zalogowanego pracownika. Zaloguj się ponownie.');
    }

    // Otwieranie docelowego arkusza
    const targetSpreadsheet = getConfiguredSpreadsheet('UTYLIZACJA');
    const targetSheet = targetSpreadsheet.getSheetByName(DISPOSAL_DATA_SHEET);

    if (!targetSheet) {
        throw new Error('W pliku Utylizacji nie znaleziono zakładki "Dane".');
    }

    const row = [
        disposalDate,
        safeText(assortment),
        "'" + batch,
        safeText(location),
        safeText(finalReason),
        palletCount,
        massKg,
        safeText(gramature),
        packageCount,
        new Date(),
        safeText(employeeName)
    ];

    // Zabezpieczenie przed równoczesnym dopisywaniem wpisów
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);

    try {
        const nextRow = Math.max(targetSheet.getLastRow() + 1, 2);
        targetSheet.getRange(nextRow, 1, 1, row.length).setValues([row]);
    } finally {
        lock.releaseLock();
    }

    return {
        success: true,
        message: 'Zapisano zgłoszenie utylizacji.'
    };
}


/**
 * Waliduje dodatnią liczbę całkowitą.
 */
function disposal_positiveInteger(value, fieldName) {
    const number = Number(value);

    if (!Number.isInteger(number) || number <= 0) {
        throw new Error('Pole "' + fieldName + '" musi być dodatnią liczbą całkowitą.');
    }

    return number;
}


/**
 * Waliduje dodatnią liczbę, dopuszcza przecinek dziesiętny.
 */
function disposal_positiveNumber(value, fieldName) {
    const number = Number(String(value || '').replace(',', '.'));

    if (!Number.isFinite(number) || number <= 0) {
        throw new Error('Pole "' + fieldName + '" musi być większe od zera.');
    }

    return number;
}
