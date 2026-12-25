# Historia zmian

## 1.2.2

- W EXE po wpisaniu obu wymiarów domyślny tryb zachowuje zadany rozmiar płótna i uzupełnia wolne miejsce kolorem ramki. Powiększanie jest domyślnie dozwolone.
- Komunikaty przy wynikach wyjaśniają wpływ dopasowania i blokady powiększania. Tryb wielu rozmiarów blokuje pola zastępowane przez presety.
- Testy sprawdzają wymiary zapisanych plików po zmianie zdjęcia 1080×1350 na 1080×1920.

## 1.2.1

- W wersji Windows przycisk **Konwertuj** uruchamia obróbkę z bieżącymi ustawieniami. Import zdjęć i edycja parametrów nie rozpoczynają konwersji.
- W trybie zapisu na bieżąco kliknięcie **Konwertuj** otwiera okno wyboru folderu.
- Przy nowych zadaniach eksport zbiorczy czeka na zakończenie konwersji. PWA nadal działa automatycznie.

## 1.2.0

- Ochrona istniejących archiwów ZIP przy kolizji, awarii i anulowaniu, obsługa krótkich zapisów i sprawdzanie podfolderów docelowych.
- Zachowanie głębi RGB 16-bit w PNG i TIFF, poprawione wymiary presetów i przeliczenia przez procenty, ograniczenia WebP, obsługa skrajnych proporcji.
- Kontrola wyników, raport CSV, filtr błędów, ponawianie wybranego pliku lub wszystkich błędnych.
- Ręczne kadrowanie, jednoczesny eksport do wielu rozmiarów i oddzielnych podfolderów.
- EXE obsługuje zapis na bieżąco i wybór pól EXIF bez GPS.
- Zwalnianie poprzednich wyników, przyrostowa aktualizacja postępu, kontrola importu, izolacja pamięci podręcznej PWA i poprawki podglądu.
- Rozszerzenie testów silnika, ZIP, Electron i PWA.

## 1.1.0 — 2026-11-27

Poprawki błędów:
- PNG jest naprawdę bezstratny. Wcześniej suwak jakości włączał paletę 256 kolorów, nawet przy zmianie samego DPI.
- Metadane EXIF, w tym lokalizacja GPS i autor, są domyślnie usuwane; zostaje DPI i profil sRGB. Opcja „Zachowaj metadane EXIF” przywraca dawne zachowanie.
- Niedostępny podkatalog (np. „System Volume Information”) nie przerywa importu, tylko jest pomijany. Import ma limit 10 000 plików.
- Sortowanie plików jest numeryczne (`img2` przed `img10`).
- Błędy biblioteki Sharp mają czytelne, tłumaczone komunikaty.
- Ustawienia są zablokowane podczas zapisu do folderu i tworzenia ZIP.
- BMP jest rozpoznawany po zawartości, nie po rozszerzeniu.
- Wersja przeglądarkowa zwalnia bitmapy po przetworzeniu (mniejsze zużycie RAM).
- Service Worker nie zapisuje w pamięci podręcznej błędnych odpowiedzi i odświeża pliki w tle.

Wydajność:
- Pliki z katalogu są czytane w procesie głównym, bez przesyłania bajtów do interfejsu i z powrotem.
- Dwa obrazy przetwarzane jednocześnie w EXE.
- Lista wyników aktualizuje tylko zmienione wiersze; miniatury mają 112 px zamiast pełnego obrazu.
- ZIP w EXE jest zapisywany strumieniowo prosto na dysk.

Nowe funkcje:
- Pasek postępu z szacowanym czasem, przyciski „Zatrzymaj”, „Wznów” i „Anuluj” (zapis).
- Maksymalny rozmiar pliku w KB: jakość JPG/WebP/AVIF jest dobierana automatycznie.
- Szablon nazw plików (`{name}`, `{w}`, `{h}`, `{dpi}`, `{n}`, `{fmt}`) i zachowanie struktury podkatalogów przy zapisie i w ZIP.
- Własne presety zapisywane w aplikacji oraz presety odbitek (9×13 … A4) z dopasowaniem orientacji pola do zdjęcia.
- Punkt kadrowania: środek, góra, dół, boki albo automatyczny wybór najciekawszego fragmentu.
- Podgląd przed/po po kliknięciu miniatury.
- Ramka w milimetrach (mieści się w docelowym rozmiarze) i tekstowy znak wodny.
- Wyjście AVIF i TIFF (EXE).
- Otwieranie plików i folderów z argumentów oraz przycisk „Dodaj do menu »Wyślij do«”.
- Instalator Windows (NSIS, PL/EN): instalacja dla bieżącego użytkownika, wybór katalogu, skróty, deinstalator.

## 1.0.0 — 2026-11-27

- Przenośna aplikacja Windows x64 z dotychczasowej PWA.
- Wymiary w calach i centymetrach oraz zapis DPI dla JPG, PNG i WebP.
- Import całego katalogu, opcjonalne podkatalogi i eksport do wybranego folderu.
- Ochrona istniejących plików, walidacja wymiarów i kolejka przetwarzania.
- Testy obróbki obrazów i zapisu plików.
- Przełącznik jasnego, ciemnego i systemowego motywu oraz polskiego i angielskiego języka z zapamiętywaniem preferencji.
