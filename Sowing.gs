// Rodzaje i pracownicy
function sowing_getFormOptions(token) {
    login_requirePermission(token, 'sowing');

    return {
        assortments: [...new Set(
            getAssortmentConfig()
                .map(row => row.assortment)
        )]
    };
}

function sowing_getAssortmentInfo(assortment, token) {
    login_requirePermission(token, 'sowing');

    assortment = String(assortment || '').trim();

    if (!assortment) {
        throw new Error('Wybierz asortyment.');
    }

    const item = getAssortmentConfig()
        .find(row => row.assortment === assortment);

    if (!item) {
        throw new Error('Nieprawidłowy asortyment.');
    }

    if (!['Drobny', 'Moczenie'].includes(item.type)) {
        throw new Error('Nieprawidłowy rodzaj asortymentu.');
    }

    return {
        type: item.type,
        seedBatch: item.seedBatch
    };
}

// Asortymenty zależne od rodzaju
function sowing_getAssortments(type, token) {
    login_requirePermission(token, 'sowing');

    if (!type) return [];

    const config = getAssortmentConfig();

    const types = [...new Set(
        config.map(row => row.type)
    )];

    if (!types.includes(type)) {
        throw new Error('Nieprawidłowy rodzaj.');
    }

    return [...new Set(
        config
            .filter(row => row.type === type)
            .map(row => row.assortment)
    )];
}

// Pobieranie domyślnej partii nasion dla asortymentu
function sowing_getSeedBatch(assortment, token) {
    login_requirePermission(token, 'sowing');

    assortment = String(assortment || '').trim();

    if (!assortment) return '';

    const item = getAssortmentConfig()
        .find(row => row.assortment === assortment);

    return item ? item.seedBatch : '';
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
    const employee = login_requirePermission(token, 'sowing');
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
        // Automatyczne rozpoznanie rodzaju na podstawie konfiguracji asortymentów
        const assortmentConfig = getAssortmentConfig();

        const assortmentItem = assortmentConfig.find(
            row => row.assortment === String(data.assortment || '').trim()
        );

        if (!assortmentItem) {
            throw new Error('Nieprawidłowy asortyment.');
        }

        const type = assortmentItem.type;

        if (!['Drobny', 'Moczenie'].includes(type)) {
            throw new Error('Nieprawidłowy rodzaj asortymentu.');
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

        const sheet = ss.getSheetByName('Dane');

        if (!sheet) {
            throw new Error('Nie znaleziono zakładki: Dane');
        }

        const addedAt = new Date();

        const row = [
            date,
            safeText(type),
            safeText(data.assortment),
            safeText(seedBatch),
            "'" + productionBatch,
            seedQuantity,
            trays,
            addedAt,
            safeText(employee.fullName)
        ];

        const nextRow = Math.max(2, sheet.getLastRow() + 1);

        const savedRange = sheet.getRange(nextRow, 1, 1, row.length);

        // 1. Zapis danych
        savedRange.setValues([row]);

        // 2. Wymuszenie zapisu
        SpreadsheetApp.flush();

        // 3. Ponowny odczyt
        const savedRow = savedRange.getValues()[0];

        // 4. Porównanie danych
        const normalize = value =>
            String(value == null ? '' : value)
                .replace(/^'/, '')
                .trim();

        const dateMatches =
            savedRow[0] instanceof Date &&
            Utilities.formatDate(
                savedRow[0],
                Session.getScriptTimeZone(),
                'yyyy-MM-dd'
            ) === data.date;

        const dataMatches =
            dateMatches &&
            normalize(savedRow[1]) === normalize(row[1]) &&
            normalize(savedRow[2]) === normalize(row[2]) &&
            normalize(savedRow[3]) === normalize(row[3]) &&
            normalize(savedRow[4]) === normalize(row[4]) &&
            Number(savedRow[5]) === seedQuantity &&
            Number(savedRow[6]) === trays &&
            savedRow[7] instanceof Date &&
            savedRow[7].getTime() === addedAt.getTime() &&
            normalize(savedRow[8]) === normalize(row[8]);

        if (!dataMatches) {
            throw new Error(
                'Zapis został wykonany, ale nie udało się potwierdzić poprawności danych. Sprawdź arkusz przed ponowną próbą.'
            );
        }

        return {
            success: true,
            message: 'Dane zapisane pomyślnie!'
        };
    } finally {
        lock.releaseLock();
    }
}
