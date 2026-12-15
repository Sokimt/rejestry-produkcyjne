function cutting_getAssortments(token) {
    login_requirePermission(token, 'cutting');

    return [...new Set(
        getAssortmentConfig()
            .map(row => row.assortment)
    )];
}

function cutting_getWysiewSheet(configKey) {
    const ss = getConfiguredSpreadsheet(configKey);
    const sheet = ss.getSheetByName('Dane');

    if (!sheet) {
        throw new Error('W pliku ' + configKey + ' nie znaleziono zakładki Dane.');
    }

    return sheet;
}

function cutting_parseSowingDate(value) {
    if (value instanceof Date && !isNaN(value.getTime())) {
        return new Date(
            value.getFullYear(),
            value.getMonth(),
            value.getDate()
        );
    }

    if (typeof value === 'string') {
        const text = value.trim();

        let match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);

        if (match) {
            return new Date(
                Number(match[1]),
                Number(match[2]) - 1,
                Number(match[3])
            );
        }

        match = text.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);

        if (match) {
            return new Date(
                Number(match[3]),
                Number(match[2]) - 1,
                Number(match[1])
            );
        }
    }

    return null;
}

function cutting_subtractMonths(date, months) {
    const result = new Date(
        date.getFullYear(),
        date.getMonth(),
        1
    );

    const targetMonth = result.getMonth() - months;
    const year = result.getFullYear() +
        Math.floor(targetMonth / 12);
    const month = ((targetMonth % 12) + 12) % 12;

    const lastDay = new Date(year, month + 1, 0).getDate();

    return new Date(
        year,
        month,
        Math.min(date.getDate(), lastDay)
    );
}

function cutting_getBatches(assortment, cutDateText, token) {
    login_requirePermission(token, 'cutting');
    if (!assortment || !cutDateText) return [];

    const parts = cutDateText.split('-').map(Number);

    if (parts.length !== 3 || parts.some(n => !Number.isInteger(n))) {
        throw new Error('Nieprawidłowa data cięcia.');
    }

    const cutDate = new Date(parts[0], parts[1] - 1, parts[2]);

    if (
        cutDate.getFullYear() !== parts[0] ||
        cutDate.getMonth() !== parts[1] - 1 ||
        cutDate.getDate() !== parts[2]
    ) {
        throw new Error('Nieprawidłowa data cięcia.');
    }

    const fromDate = cutting_subtractMonths(cutDate, 2);
    const batches = new Set();

    // Partie wysiewu pobieramy z pliku bieżącego roku i poprzedniego roku.
    ['WYSIEW', 'WYSIEW_POPRZEDNI'].forEach(configKey => {
        const sheet = cutting_getWysiewSheet(configKey);
        const lastRow = sheet.getLastRow();

        if (lastRow < 2) return;

        const values = sheet.getRange(2, 1, lastRow - 1, 5).getValues();

        values.forEach(row => {
            const sowingDate = cutting_parseSowingDate(row[0]);
            const rowAssortment = String(row[2] || '').trim();
            const batch = String(row[4] || '').trim();

            if (!sowingDate || !batch) return;
            if (rowAssortment !== assortment.trim()) return;
            if (sowingDate < fromDate || sowingDate > cutDate) return;

            batches.add(batch);
        });
    });

    return [...batches].sort((a, b) =>
        a.localeCompare(b, 'pl', { numeric: true })
    );
}

function cutting_submitEntry(data, token) {
    const employee = login_requirePermission(token, 'cutting');
    const lock = LockService.getScriptLock();
    try {
        lock.waitLock(20000);
    } catch (error) {
        throw new Error(
            'Inny użytkownik zapisuje dane. Poczekaj chwilę i spróbuj ponownie.'
        );
    }

    try {
        const ss = getConfiguredSpreadsheet('CIECIE');

        if (!data.date || !data.assortment ||
            !data.batch || !data.weight) {
            throw new Error('Uzupełnij wszystkie pola.');
        }

        const parts = data.date.split('-').map(Number);

        if (parts.length !== 3) {
            throw new Error('Nieprawidłowa data.');
        }

        const [year, month, day] = parts;
        const date = new Date(year, month - 1, day, 12, 0, 0);

        if (
            date.getFullYear() !== year ||
            date.getMonth() !== month - 1 ||
            date.getDate() !== day
        ) {
            throw new Error('Nieprawidłowa data.');
        }

        const sheet = ss.getSheetByName('Dane');

        if (!sheet) {
            throw new Error('Nie znaleziono zakładki: Dane');
        }

        const assortments = cutting_getAssortments(token);

        if (!assortments.includes(data.assortment)) {
            throw new Error('Nieprawidłowy asortyment.');
        }

        const batches = cutting_getBatches(data.assortment, data.date, token);

        if (!batches.includes(data.batch)) {
            throw new Error(
                'Wybrana partia nie znajduje się wśród wysiewów z ostatnich dwóch miesięcy. Wybierz partię ponownie.'
            );
        }

        const weight = Number(String(data.weight).replace(',', '.'));

        if (!Number.isFinite(weight) || weight <= 0) {
            throw new Error('Waga musi być liczbą większą od zera.');
        }

        const addedAt = new Date();

        const row = [
            date,
            safeText(data.assortment),
            "'" + data.batch,
            weight,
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
            Number(savedRow[3]) === weight &&
            savedRow[4] instanceof Date &&
            savedRow[4].getTime() === addedAt.getTime() &&
            normalize(savedRow[5]) === normalize(row[5]);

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
