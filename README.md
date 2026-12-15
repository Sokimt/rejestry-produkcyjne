# Rejestry produkcyjne

Aplikacja Google Apps Script do prowadzenia rejestrów:
- Wysiewu
- Cięcia
- Utylizacji

## 1. Arkusz konfiguracyjny

Projekt Apps Script musi być przypisany do głównego arkusza Google Sheets (arkusza konfiguracyjnego).

Arkusz musi zawierać następujące zakładki:

### Konfiguracja

Zakładka zawiera linki do zewnętrznych arkuszy wykorzystywanych przez aplikację.

| Kolumna A | Kolumna B |
|---|---|
| CIECIE | Link do arkusza Cięcia |
| WYSIEW | Link do arkusza Wysiew – bieżący rok |
| WYSIEW_POPRZEDNI | Link do arkusza Wysiew – poprzedni rok |
| UTYLIZACJA | Link do arkusza Utylizacji |

Wpisy należy umieścić w wierszach 1–4, zgodnie z powyższą kolejnością. W kolumnie B należy podać pełny link do arkusza Google Sheets lub jego ID.

### Pracownicy

Dane pracowników i ich uprawnienia.

| Kolumna | Zawartość |
|---|---|
| A | ID pracownika |
| B | Imię |
| C | Nazwisko |
| D | PIN |
| E | Uprawnienie – Cięcie (TAK/NIE) |
| F | Uprawnienie – Wysiew (TAK/NIE) |
| G | Uprawnienie – Utylizacja (TAK/NIE) |
| H | Administrator (TAK/NIE) |

Dane pracowników rozpoczynają się od wiersza 2. Administrator posiada dostęp do wszystkich modułów.

### Asortymenty

Konfiguracja asortymentów wykorzystywana przez moduły Cięcia i Wysiewu.

| Kolumna | Zawartość |
|---|---|
| A | Nazwa asortymentu |
| B | Rodzaj (Drobny/Moczenie) |
| C | Domyślna partia nasion |

Dane rozpoczynają się od wiersza 2.

### Utylizacja

Konfiguracja list wykorzystywanych w formularzu utylizacji.

| Kolumna | Zawartość |
|---|---|
| A | Asortyment |
| B | Miejsce utylizacji |
| C | Powód utylizacji |
| D | Gramatura opakowania |

Dane rozpoczynają się od wiersza 2. Każdy wiersz może zawierać odpowiednie wartości list konfiguracyjnych.

## 2. Zewnętrzne arkusze danych

Aplikacja zapisuje dane w osobnych plikach Google Sheets wskazanych w zakładce `Konfiguracja`.

Każdy z poniższych plików musi zawierać zakładkę o nazwie `Dane`.

| Plik | Zakładka | Zawartość |
|---|---|---|
| Cięcie | Dane | Data, asortyment, partia, waga, data dodania, pracownik |
| Wysiew bieżący | Dane | Rejestr wysiewów z bieżącego roku |
| Wysiew poprzedni | Dane | Rejestr wysiewów z poprzedniego roku |
| Utylizacja | Dane | Rejestr zgłoszeń utylizacji |

### Struktura zakładki Dane – Wysiew

| Kolumna | Zawartość |
|---|---|
| A | Data wysiewu |
| B | Rodzaj |
| C | Asortyment |
| D | Partia nasion |
| E | Partia produkcyjna |
| F | Ilość nasion (kg) |
| G | Ilość paletek |
| H | Data dodania |
| I | Pracownik |

W plikach Wysiew kolumny A, C i E są wykorzystywane przez moduł Cięcia do wyszukiwania partii produkcyjnych.

### Ważne

- Wszystkie zewnętrzne arkusze muszą być dostępne dla konta uruchamiającego skrypt.
- Nazwy zakładek muszą być zgodne z dokumentacją.
- Pierwszy wiersz zakładki `Dane` przeznaczony jest na nagłówki.
- Dane zapisywane są automatycznie od drugiego wiersza.
- Nie należy zmieniać kolejności kolumn w arkuszach danych.

## 3. Uprawnienia i logowanie

Logowanie odbywa się za pomocą indywidualnego PIN-u pracownika.

Sesja trwa maksymalnie 6 godzin. Dostęp do poszczególnych modułów zależy od uprawnień zapisanych w zakładce `Pracownicy`.

Administrator ma automatyczny dostęp do wszystkich modułów.
