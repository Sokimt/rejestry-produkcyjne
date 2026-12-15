
/**
 * Logowanie pracownika kodem PIN.
 * Dane pracowników pobierane są z zakładki "Pracownicy".
 */

const LOGIN_SHEET_NAME = 'Pracownicy';
const LOGIN_SESSION_SECONDS = 21600; // 6 godzin

/**
 * Odczytuje uprawnienia pracownika z kolumn E-H.
 */
function login_getPermissions(row) {
    const hasPermission = value =>
        String(value || '').trim().toUpperCase() === 'TAK';

    const isAdmin = hasPermission(row[7]);

    return {
        cutting: isAdmin || hasPermission(row[4]),
        sowing: isAdmin || hasPermission(row[5]),
        disposal: isAdmin || hasPermission(row[6]),
        admin: isAdmin
    };
}


/**
 * Sprawdza PIN i tworzy sesję pracownika.
 */
function login_verifyPin(pin) {
    pin = String(pin || '').trim();

    if (!pin) {
        throw new Error('Wpisz PIN.');
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(LOGIN_SHEET_NAME);

    if (!sheet) {
        throw new Error('Nie znaleziono zakładki Pracownicy.');
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
        throw new Error('Brak pracowników w konfiguracji.');
    }

    // Pobieramy dane pracowników wraz z uprawnieniami.
    const employees = sheet
        .getRange(2, 1, lastRow - 1, 8)
        .getDisplayValues();

    for (const row of employees) {
        const id = row[0].trim();
        const firstName = row[1].trim();
        const lastName = row[2].trim();
        const employeePin = row[3].trim();

        if (employeePin === pin && id && firstName && lastName) {
            const token = Utilities.getUuid();

            CacheService.getScriptCache().put(
                'login_' + token,
                id,
                LOGIN_SESSION_SECONDS
            );

            return {
                success: true,
                token: token,
                employee: {
                    id: id,
                    firstName: firstName,
                    lastName: lastName,
                    fullName: firstName + ' ' + lastName,
                    permissions: login_getPermissions(row)
                }
            };
        }
    }

    throw new Error('Nieprawidłowy PIN.');
}


/**
 * Sprawdza, czy token sesji jest nadal ważny
 * i pobiera aktualne uprawnienia pracownika.
 */
function login_getSession(token) {
    token = String(token || '').trim();

    if (!token) {
        return null;
    }

    const id = CacheService
        .getScriptCache()
        .get('login_' + token);

    if (!id) {
        return null;
    }

    const sheet = SpreadsheetApp
        .getActiveSpreadsheet()
        .getSheetByName(LOGIN_SHEET_NAME);

    if (!sheet) {
        return null;
    }

    const lastRow = sheet.getLastRow();

    if (lastRow < 2) {
        return null;
    }

    const employees = sheet
        .getRange(2, 1, lastRow - 1, 8)
        .getDisplayValues();

    for (const row of employees) {
        if (row[0].trim() === id) {
            return {
                id: id,
                firstName: row[1].trim(),
                lastName: row[2].trim(),
                fullName: row[1].trim() + ' ' + row[2].trim(),
                permissions: login_getPermissions(row)
            };
        }
    }

    return null;
}


/**
 * Wylogowuje pracownika.
 */
function login_logout(token) {
    token = String(token || '').trim();

    if (token) {
        CacheService
            .getScriptCache()
            .remove('login_' + token);
    }

    return true;
}


/**
 * Wymaga aktywnej sesji pracownika.
 */
function login_requireSession(token) {
    const employee = login_getSession(token);

    if (!employee) {
        throw new Error(
            'Sesja wygasła lub użytkownik nie jest zalogowany. Zaloguj się ponownie.'
        );
    }

    return employee;
}


/**
 * Wymaga określonego uprawnienia.
 * Administrator ma automatycznie dostęp do wszystkich modułów.
 */
function login_requirePermission(token, permission) {
    const employee = login_requireSession(token);

    const allowedPermissions = [
        'cutting',
        'sowing',
        'disposal'
    ];

    if (!allowedPermissions.includes(permission)) {
        throw new Error('Nieprawidłowe uprawnienie.');
    }

    if (
        !employee.permissions.admin &&
        !employee.permissions[permission]
    ) {
        throw new Error('Nie masz uprawnień do korzystania z tego modułu.');
    }

    return employee;
}
