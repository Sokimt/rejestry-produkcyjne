<!DOCTYPE html >
    <html>
    <head>
    <base target="_top" >

        <?!= include('SharedStyles'); ?>

            <style>
    .batch - row {
    display: flex;
    align - items: center;
    gap: 12px;
}

    .batch - row select {
    flex: 1;
    min - width: 0;
}

    .slash {
    font - size: 30px;
    font - weight: bold;
}

    .back - link {
    display: inline - block;
    margin - bottom: 18px;
    color: #16834a;
    font - size: 15px;
    font - weight: bold;
    text - decoration: none;
}

    .back - link:hover {
    text - decoration: underline;
}

    .conditional - field {
    display: none;
}

@media(max - width: 480px) {
      .header {
        transform: translateX(-25px);
    }
}
</style>
    </head>

    < body >
    <div class="container" >
        <a href="<?= appUrl ?>" class="back-arrow" title = "Wróć do wyboru" >🠈</a>

            <?!= renderHeader('REJESTR UTYLIZACJI', 'Wprowadzanie danych utylizacji'); ?>

                <form id="entryForm" >

                    <label for= "date" > <span class= "field-number" > </span> Data utylizacji</label >
                        <input type= "date" id = "date" required >

                            <label for= "assortment" > <span class= "field-number" > </span> Asortyment</label >
                                <select id= "assortment" required disabled >
                                    <option value="" > Ładowanie asortymentów...</option>
                                        </select>

                                        < label > <span class="field-number" > </span> Partia produkcyjna</label >
                                            <div class="batch-row" >
                                                <select id="batchWeek" required >
                                                    <option value="" > Tydzień </option>
                                                        </select>

                                                        < span class="slash" > /</span >

                                                            <select id="batchDay" required >
                                                                <option value="" > Dzień </option>
                                                                    </select>
                                                                    </div>

                                                                    < div class="hint" >
                                                                        Wybierz numer tygodnia i dzień tygodnia, np. 01 / 1.
                                                                            </div>

                                                                            < label for= "location" > <span class= "field-number" > </span> Miejsce utylizacji</label >
                                                                                <select id= "location" required disabled >
                                                                                    <option value="" > Ładowanie miejsc...</option>
                                                                                        </select>

                                                                                        < div id = "palletFields" class="conditional-field" >
                                                                                            <label for= "palletCount" > <span class= "field-number" > </span> Ilość paletek</label >
                                                                                                <input
          type= "number"
          id = "palletCount"
min = "1"
step = "1"
placeholder = "Wpisz ilość paletek"
    >
    </div>

    < div id = "massFields" class="conditional-field" >
        <label for= "massKg" > <span class= "field-number" > </span> Masa utylizowanego towaru (kg)</label >
            <input
          type= "number"
          id = "massKg"
min = "0.01"
step = "any"
inputmode = "decimal"
placeholder = "Wpisz masę w kg"
    >
    </div>

    < div id = "packageFields" class="conditional-field" >
        <label for= "gramature" > <span class= "field-number" > </span> Gramatura opakowania</label >
            <select id= "gramature" >
            <option value= "" > Wybierz gramaturę </option>
                </select>

                < div id = "customGramatureField" class="conditional-field" >
                    <label for= "customGramature" > Własna gramatura(g) </label>
                        < input
            type = "text"
            id = "customGramature"
placeholder = "Wpisz gramaturę"
    >
    </div>

    < label for= "packageCount" > <span class= "field-number" > </span> Liczba utylizowanych opakowań</label >
        <input
          type= "number"
          id = "packageCount"
min = "1"
step = "1"
placeholder = "Wpisz liczbę opakowań"
    >
    </div>

    < label for= "reason" > <span class= "field-number" > </span> Powód utylizacji</label >
        <select id= "reason" required disabled >
            <option value="" > Ładowanie powodów...</option>
                </select>

                < div id = "customReasonField" class="conditional-field" >
                    <label for= "customReason" > Własny powód utylizacji </label>
                        < input
          type = "text"
id = "customReason"
placeholder = "Wpisz powód utylizacji"
    >
    </div>

    < button type = "submit" id = "saveButton" >
        ZAPISZ DANE
            </button>

            </form>

            < div id = "status" role = "status" aria - live="polite" > </div>
                </div>

                <script>
const form = document.getElementById('entryForm');
const button = document.getElementById('saveButton');
const status = document.getElementById('status');

const dateInput = document.getElementById('date');
const assortment = document.getElementById('assortment');
const locationSelect = document.getElementById('location');
const reason = document.getElementById('reason');

const batchWeek = document.getElementById('batchWeek');
const batchDay = document.getElementById('batchDay');

const palletFields = document.getElementById('palletFields');
const massFields = document.getElementById('massFields');
const packageFields = document.getElementById('packageFields');

const palletCount = document.getElementById('palletCount');
const massKg = document.getElementById('massKg');
const gramature = document.getElementById('gramature');
const packageCount = document.getElementById('packageCount');

const customGramatureField = document.getElementById('customGramatureField');
const customGramature = document.getElementById('customGramature');

const customReasonField = document.getElementById('customReasonField');
const customReason = document.getElementById('customReason');

const CUSTOM_VALUE = '__CUSTOM__';

function updateFieldNumbers() {
    let number = 0;

    document.querySelectorAll(
        '#entryForm label .field-number'
    ).forEach(function (span) {
        const field = span.closest('.conditional-field');

        if (field && getComputedStyle(field).display === 'none') {
            span.textContent = '';
            return;
        }

        number++;
        span.textContent = number + '.';
    });
}

updateFieldNumbers();

const today = new Date();
const localToday = new Date(
    today.getTime() - today.getTimezoneOffset() * 60000
).toISOString().slice(0, 10);

dateInput.value = localToday;

const loginToken = sessionStorage.getItem('loginToken');

if (!loginToken) {
    window.location.href = '<?= appUrl ?>';
}

// Lista tygodni 01–53
for (let i = 1; i <= 53; i++) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = String(i).padStart(2, '0');
    batchWeek.appendChild(option);
}

// Lista dni 1–7
for (let i = 1; i <= 7; i++) {
    const option = document.createElement('option');
    option.value = i;
    option.textContent = i;
    batchDay.appendChild(option);
}

function fillSelect(select, items, placeholder) {
    select.innerHTML = '';

    const first = document.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    select.appendChild(first);

    (items || []).forEach(function (item) {
        const option = document.createElement('option');
        option.value = item;
        option.textContent = item;
        select.appendChild(option);
    });
}

function showError(error) {
    let message = 'Wystąpił błąd.';

    if (typeof error === 'string') {
        message = error;
    } else if (error && error.message) {
        message = error.message;
    }

    status.textContent = message;
    status.className = 'error';
}

// Pobieranie list z konfiguracji
google.script.run
    .withSuccessHandler(function (result) {
        fillSelect(
            assortment,
            result.assortments,
            'Wybierz asortyment'
        );

        fillSelect(
            locationSelect,
            result.locations,
            'Wybierz miejsce utylizacji'
        );

        fillSelect(
            reason,
            result.reasons,
            'Wybierz powód utylizacji'
        );

        fillSelect(
            gramature,
            result.gramatures,
            'Wybierz gramaturę'
        );

        const customOption = document.createElement('option');
        customOption.value = CUSTOM_VALUE;
        customOption.textContent = 'Inna gramatura – wpisz własną';
        gramature.appendChild(customOption);

        assortment.disabled = false;
        locationSelect.disabled = false;
        reason.disabled = false;
    })
    .withFailureHandler(showError)
    .disposal_getFormOptions(loginToken);

// Pola zależne od miejsca utylizacji
locationSelect.addEventListener('change', function () {
    palletFields.style.display = 'none';
    massFields.style.display = 'none';
    packageFields.style.display = 'none';

    palletCount.required = false;
    massKg.required = false;
    gramature.required = false;
    packageCount.required = false;
    customGramature.required = false;

    if (locationSelect.value === 'Produkcja (utylizacja paletek)') {
        palletFields.style.display = 'block';
        palletCount.required = true;
    }

    if (locationSelect.value === 'Chłodnia (utylizacja ściętych liści)') {
        massFields.style.display = 'block';
        massKg.required = true;
    }

    if (locationSelect.value === 'Chłodnia (utylizacja gotowych opakowań)') {
        packageFields.style.display = 'block';
        gramature.required = true;
        packageCount.required = true;
    }

    gramature.value = '';
    customGramature.value = '';
    customGramatureField.style.display = 'none';

    updateFieldNumbers();
});

// Własna gramatura
gramature.addEventListener('change', function () {
    const isCustom = gramature.value === CUSTOM_VALUE;

    customGramatureField.style.display = isCustom ? 'block' : 'none';
    customGramature.required = isCustom;

    if (!isCustom) {
        customGramature.value = '';
    }

    updateFieldNumbers();
});

// Własny powód
reason.addEventListener('change', function () {
    const isCustom = reason.value === 'Inny';

    customReasonField.style.display = isCustom ? 'block' : 'none';
    customReason.required = isCustom;

    if (!isCustom) {
        customReason.value = '';
    }
});

// Zapis formularza
form.addEventListener('submit', function (e) {
    e.preventDefault();

    const data = {
        date: dateInput.value,
        assortment: assortment.value,
        week: batchWeek.value,
        day: batchDay.value,
        location: locationSelect.value,
        reason: reason.value,
        customReason: customReason.value.trim(),

        palletCount: palletCount.value,
        massKg: massKg.value,

        gramature: gramature.value,
        customGramature: customGramature.value.trim(),

        packageCount: packageCount.value
    };

    if (!data.date) {
        showError('Wybierz datę utylizacji.');
        dateInput.focus();
        return;
    }

    if (!data.assortment) {
        showError('Wybierz asortyment.');
        assortment.focus();
        return;
    }

    if (!data.week) {
        showError('Wybierz tydzień partii produkcyjnej.');
        batchWeek.focus();
        return;
    }

    if (!data.day) {
        showError('Wybierz dzień partii produkcyjnej.');
        batchDay.focus();
        return;
    }

    if (!data.location) {
        showError('Wybierz miejsce utylizacji.');
        locationSelect.focus();
        return;
    }

    if (!data.reason) {
        showError('Wybierz powód utylizacji.');
        reason.focus();
        return;
    }

    if (data.reason === 'Inny' && !data.customReason) {
        showError('Wpisz własny powód utylizacji.');
        customReason.focus();
        return;
    }

    button.disabled = true;
    button.textContent = 'ZAPISYWANIE...';

    status.textContent = '';
    status.className = '';

    google.script.run
        .withSuccessHandler(function (result) {
            status.textContent = result.message;
            status.className = 'success';

            form.reset();
            dateInput.value = localToday;

            palletFields.style.display = 'none';
            massFields.style.display = 'none';
            packageFields.style.display = 'none';

            customReasonField.style.display = 'none';
            customGramatureField.style.display = 'none';

            window.scrollTo({
                top: 0,
                behavior: 'smooth'
            });

            button.disabled = false;
            button.textContent = 'ZAPISZ DANE';
        })
        .withFailureHandler(function (error) {
            showError(error);

            button.disabled = false;
            button.textContent = 'ZAPISZ DANE';
        })
        .disposal_submitEntry(data, loginToken);
});
</script>
    </body>
    </html>
