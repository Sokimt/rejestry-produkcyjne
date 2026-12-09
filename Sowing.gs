// Pobieranie listy z wybranej kolumny Helpera
function sowing_getHelperList(column, token) {
    login_requireSession(token);
    const ss = getConfiguredSpreadsheet('WYSIEW');
    const helper = ss.getSheetByName('Helper');

    if (!helper) {
        throw new Error('Nie znaleziono arkusza Helper.');
    }

    const lastRow = helper.getLastRow();
    if (lastRow < 2) return [];

    return [...new Set(
        helper.getRange(2, column, lastRow - 1, 1)
            .getDisplayValues()
            .flat()
            .map(value => value.trim())
            .filter(Boolean)
    )];
}

// Rodzaje i pracownicy
function sowing_getFormOptions(token) {
    login_requireSession(token);

    return {
        assortments: [
            ...new Set([
                ...sowing_getHelperList(4, token),
                ...sowing_getHelperList(5, token)
            ])
        ]
    };
}

function sowing_getAssortmentInfo(assortment, token) {
    login_requireSession(token);

    assortment = String(assortment || '').trim();

    if (!assortment) {
        throw new Error('Wybierz asortyment.');
    }

    const fineAssortments = sowing_getHelperList(4, token);
    const soakingAssortments = sowing_getHelperList(5, token);

    let type = '';

    if (fineAssortments.includes(assortment)) {
        type = 'Drobny';
    } else if (soakingAssortments.includes(assortment)) {
        type = 'Moczenie';
    } else {
        throw new Error('Nieprawidłowy asortyment.');
    }

    const seedBatch = sowing_getSeedBatch(assortment, token);

    return {
        type: type,
        seedBatch: seedBatch
    };
}

// Asortymenty zależne od rodzaju
function sowing_getAssortments(type, token) {
    login_requireSession(token);
    if (!type) return [];

    const ss = getConfiguredSpreadsheet('WYSIEW');
    const helper = ss.getSheetByName('Helper');

    if (!helper) {
        throw new Error('Nie znaleziono arkusza Helper.');
    }

    const types = sowing_getHelperList(3, token);

    if (!types.includes(type)) {
        throw new Error('Nieprawidłowy rodzaj.');
    }

    let column;

    if (type === 'Drobny') {
        column = 4; // D
    } else if (type === 'Moczenie') {
        column = 5; // E
    } else {
        throw new Error('Nieobsługiwany rodzaj.');
    }

    return sowing_getHelperList(column, token);
}

// Pobieranie domyślnej partii nasion dla asortymentu
function sowing_getSeedBatch(assortment, token) {
    login_requireSession(token);
    if (!assortment) return '';

    const ss = getConfiguredSpreadsheet('WYSIEW');
    const helper = ss.getSheetByName('Helper');

    if (!helper) {
        throw new Error('Nie znaleziono arkusza Helper.');
    }

    const lastRow = helper.getLastRow();
    if (lastRow < 2) return '';

    const values = helper.getRange(2, 7, lastRow - 1, 2)
        .getDisplayValues();

    for (const row of values) {
        const helperAssortment = String(row[0] || '').trim();
        const seedBatch = String(row[1] || '').trim();

        if (
            helperAssortment === assortment.trim() &&
            seedBatch
        ) {
            return seedBatch;
        }
    }

    return '';
}

// Parsowanie daty z formularza
function sowing_parseFormDate(dateText) {
    if (!dateText) {
        throw new Error('Wybierz datę wysiewu.');
    }

    const parts = dateText.split('-').map(Number);

    if (parts.length !== 3 || parts.some(n => !Number.isInteger(n))) {
        throw new Error('Nieprawidłowa data wysiewu.');
    }

    const [year, month, day] = parts;
    const date = new Date(year, month - 1, day, 12, 0, 0);

    if (
        date.getFullYear() !== year ||
        date.getMonth() !== month - 1 ||
        date.getDate() !== day
    ) {
        throw new Error('Nieprawidłowa data wysiewu.');
    }

    return date;
}

// Numer tygodnia ISO i dzień tygodnia ISO
function sowing_getISOWeekParts(date) {
    const utcDate = new Date(Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate()
    ));

    const day = utcDate.getUTCDay() || 7;

    utcDate.setUTCDate(utcDate.getUTCDate() + 4 - day);

    const yearStart = new Date(Date.UTC(
        utcDate.getUTCFullYear(), 0, 1
    ));

    const week = Math.ceil(
        (((utcDate - yearStart) / 86400000) + 1) / 7
    );

    return {
        week: week,
        day: day
    };
}

// Zamiana wpisanej liczby na wartość liczbową
function sowing_parseNumber(value) {
    const text = String(value || '')
        .trim()
        .replace(/\s/g, '')
        .replace(',', '.');

    if (!text) return NaN;

    return Number(text);
}

// Zapis danych
function sowing_submitEntry(data, token) {
    const employee = login_requireSession(token);
    const lock = LockService.getScriptLock();
    try {
        lock.waitLock(20000);
    } catch (error) {
        throw new Error(
            'Inny użytkownik zapisuje dane. Poczekaj chwilę i spróbuj ponownie.'
        );
    }

    try {
        const ss = getConfiguredSpreadsheet('WYSIEW');

        const date = sowing_parseFormDate(data.date);

        if (!data.assortment) {
            throw new Error('Wybierz asortyment.');
        }

        if (!data.seedBatch || !data.seedBatch.trim()) {
            throw new Error('Wpisz partię nasion.');
        }

        // Automatyczne rozpoznanie rodzaju na podstawie asortymentu
        const fineAssortments = sowing_getHelperList(4, token);
        const soakingAssortments = sowing_getHelperList(5, token);

        let type = '';

        if (fineAssortments.includes(data.assortment)) {
            type = 'Drobny';
        } else if (soakingAssortments.includes(data.assortment)) {
            type = 'Moczenie';
        } else {
            throw new Error('Nieprawidłowy asortyment.');
        }

        // Partia produkcyjna
        let productionBatch = '';

        if (type === 'Drobny') {
            const iso = sowing_getISOWeekParts(date);

            productionBatch =
                String(iso.week).padStart(2, '0') + '/' + iso.day;

        } else if (type === 'Moczenie') {
            const week = Number(data.batchWeek);
            const day = Number(data.batchDay);

            if (
                !Number.isInteger(week) ||
                week < 1 ||
                week > 53
            ) {
                throw new Error('Wybierz prawidłowy tydzień partii.');
            }

            if (
                !Number.isInteger(day) ||
                day < 1 ||
                day > 7
            ) {
                throw new Error('Wybierz prawidłowy dzień partii.');
            }

            productionBatch =
                String(week).padStart(2, '0') + '/' + day;
        }

        const seedBatch = String(data.seedBatch).trim();

        const seedQuantity = sowing_parseNumber(data.seedQuantity);
        const trays = sowing_parseNumber(data.trays);

        if (!Number.isFinite(seedQuantity) || seedQuantity <= 0) {
            throw new Error('Ilość nasion musi być większa od zera.');
        }

        if (
            !Number.isInteger(trays) ||
            trays <= 0
        ) {
            throw new Error('Ilość paletek musi być dodatnią liczbą całkowitą.');
        }

        const monthName = MONTH_NAMES[date.getMonth()];
        const sheet = ss.getSheetByName(monthName);

        if (!sheet) {
            throw new Error('Nie znaleziono zakładki: ' + monthName);
        }

        const nextRow = Math.max(2, sheet.getLastRow() + 1);

        sheet.getRange(nextRow, 1, 1, 8).setValues([[
            date,
            safeText(type),
            safeText(data.assortment),
            safeText(seedBatch),
            safeText(productionBatch),
            seedQuantity,
            trays,
            safeText(employee.fullName)
        ]]);

        return {
            success: true,
            message: 'Dane zapisane pomyślnie!'
        };

    } finally {
        lock.releaseLock();
    }
}
