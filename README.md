# Resize Obrazy 1.2.2

Aplikacja Windows x64 do lokalnego przetwarzania zdjęć. Nie wymaga konta ani dostępu do internetu.

Interfejs jest dostępny po polsku i angielsku. U góry okna wybierz **Język / Language** oraz **Motyw / Theme**: systemowy, jasny albo ciemny. Oba ustawienia są zapamiętywane.

## Pobierz wersję 1.2.2 dla Windows x64

[Instalator EXE](https://github.com/zetmar-collab/resize-obrazy/releases/download/v1.2.2/Resize-Obrazy-1.2.2-Setup-x64.exe) · [Przenośny EXE](https://github.com/zetmar-collab/resize-obrazy/releases/download/v1.2.2/Resize-Obrazy-1.2.2-Windows-x64.exe) · [Sumy SHA-256](https://github.com/zetmar-collab/resize-obrazy/releases/download/v1.2.2/SHA256SUMS-1.2.2.txt)

## Uruchamianie

Po kompilacji katalog `dist` zawiera dwa pliki dla Windows x64.

- **Instalator** `Resize-Obrazy-1.2.2-Setup-x64.exe` — instaluje aplikację dla bieżącego użytkownika (bez uprawnień administratora), pozwala wybrać katalog, tworzy skróty na pulpicie i w menu Start oraz dodaje deinstalator w „Ustawienia → Aplikacje”. Instalator jest po polsku i angielsku.
- **Wersja przenośna** `Resize-Obrazy-1.2.2-Windows-x64.exe` — nie wymaga instalacji; pierwsze uruchomienie rozpakowuje pliki do katalogu tymczasowego, więc startuje wolniej.

Żadna z wersji nie wymaga Node.js. Pliki nie mają podpisu certyfikatem wydawcy, więc Windows SmartScreen może wyświetlić ostrzeżenie. Przed uruchomieniem sprawdź pochodzenie pliku i jego sumę SHA-256.

1. Dodaj pliki, przeciągnij je na okno lub kliknij **Wybierz cały katalog**.
2. Opcjonalnie zaznacz **Uwzględnij podkatalogi** przed wyborem katalogu.
3. Wybierz piksele, centymetry, cale albo procent. Wpisanie jednego wymiaru zachowuje proporcje każdego zdjęcia.
4. Wybierz DPI (1–2400), format i jakość. Przelicznik: `px = cale × DPI = cm / 2,54 × DPI`.
5. W aplikacji Windows kliknij **Konwertuj** pod polem dodawania zdjęć. W zwykłym trybie po zakończeniu wybierz **Zapisz do folderu** albo **Pobierz wszystko (ZIP)**. W trybie **Zapis na bieżąco** przycisk **Konwertuj** otworzy wybór folderu przed obróbką.

Zmiana parametrów obrazu w EXE ponownie ustawia pliki w kolejce. Kliknij **Konwertuj**, aby zastosować nowe ustawienia. Jeśli tylko dodasz następne zdjęcia, przycisk przetworzy wyłącznie oczekujące pozycje. Zmiana szablonu nazw nie wymaga ponownego kodowania. W przeglądarce przetwarzanie nadal uruchamia się automatycznie.

Pasek postępu pokazuje liczbę przetworzonych plików i szacowany czas. **Zatrzymaj** przerywa kolejkę, **Wznów** ją kontynuuje; podczas zapisu przycisk **Anuluj** przerywa eksport.

Zmiana samego DPI: pozostaw szerokość i wysokość puste w trybie pikseli. Liczba pikseli pozostanie taka sama; zmieni się rozmiar wydruku. W EXE PNG i TIFF korzystają z kompresji bezstratnej i zachowują 16-bitową głębię kanałów RGB przy zmianie samego DPI. Przetwarzanie kolorów i konwersje formatów mogą zmienić próbki. W PWA Canvas przetwarza je w 8 bitach. JPG, WebP i AVIF są ponownie kodowane.

## Jak zmienić zdjęcie 1080×1350 na 1080×1920 px

Wybierz **Piksele**, wpisz **1080** jako szerokość i **1920** jako wysokość. Pozostaw wyłączone **Nie powiększaj mniejszych zdjęć** i **Obróć pole do orientacji zdjęcia**. Wybierz sposób dopasowania, kliknij **Konwertuj** i zapisz wynik.

- **Dokładny rozmiar, uzupełnij tłem** to domyślny tryb EXE. Zachowuje całe zdjęcie. W tym przykładzie dodaje po 285 px u góry i u dołu. Kolor tła ustawia się w sekcji **Ramka i znak wodny** jako kolor ramki, także przy zerowej szerokości ramki.
- **Wypełnij pole i przytnij** zapewnia 1080×1920 bez pasów. Zdjęcie zostanie powiększone i przycięte po bokach. Tego trybu używa preset Story / TikTok.
- **Zmieść w polu, bez przycinania** traktuje podane wymiary jako maksymalne. W tym przykładzie zdjęcie pozostanie w rozmiarze 1080×1350.
- **Rozciągnij do wymiarów** wypełnia całe pole, zmieniając proporcje zdjęcia.

Podanie jednego wymiaru zachowuje proporcje zdjęcia. W EXE blokada powiększania jest domyślnie wyłączona. W PWA i wcześniej zapisanych presetach sprawdź stan tej opcji. Zmiana samego DPI w trybie pikseli nie skaluje obrazu.

## Nowości w wersji 1.2.0

- **Sprawdź wyniki** pokazuje nazwę, rozmiar, liczbę pikseli, wymiary wydruku i ostrzeżenia, w tym zmianę orientacji, ograniczenie powiększenia, przekroczenie limitu KB oraz możliwość zachowania GPS. W PWA wymiary wydruku są obliczone dla podanego DPI.
- **Tylko błędy**, **Ponów** oraz **Ponów błędne** pozwalają wrócić do nieudanych zadań. Przy imporcie z katalogu w EXE możesz podmienić uszkodzony plik pod tą samą ścieżką. Jeśli przeglądarka utraciła dostęp do zmienionego pliku, dodaj go ponownie.
- **Zapis na bieżąco** w EXE warto włączyć przed importem dużego zestawu. Ustaw parametry, kliknij **Konwertuj** i wybierz folder. Aplikacja zwalnia pełny wynik po zapisaniu go na dysku. Przy zatrzymaniu pozostają już zapisane pliki. Wznawiając, ponownie wybierz katalog docelowy. Po wyłączeniu tej opcji kliknij **Konwertuj**, aby przygotować podgląd i ZIP.
- **Ręczne kadrowanie** działa dla dwóch wymiarów i trybu wypełnienia z przycięciem, kiedy proporcje obrazu i pola są różne. W zwykłym trybie otwórz miniaturę, przesuń kadr lub suwaki i kliknij **Zastosuj kadr**. Zmiana dotyczy jednego wyniku. Przebudowa zestawu rozmiarów resetuje ręczne kadry.
- **Kilka rozmiarów naraz** pozwala zaznaczyć gotowe presety internetowe i odbitki. Rozmiary zastępują ręczne wymiary. Dla każdej pary zdjęcie–rozmiar powstaje osobny wiersz i odpowiedni podfolder przy eksporcie do folderu lub ZIP. Odbitki używają 300 DPI. Ręcznie włączona blokada powiększania działa także dla presetów.
- **Wybierz pola bez GPS** w EXE pozwala przenieść autora i prawa autorskie oraz markę i model aparatu z EXIF. Widok kontroli pokazuje znalezione pola w wyjściowym EXIF. Jeżeli włączysz pełne EXIF, aplikacja może zapisać również dane lokalizacyjne. Obsługa pól zależy od formatu i kodera.
- **Raport CSV** zapisuje źródło, wynik, bajty, status i błąd. Przed zapisem widoczne są planowane nazwy. Po eksporcie do folderu albo ZIP raport uwzględnia nazwy po rozwiązaniu kolizji. W EXE może zawierać ścieżki lokalne. Pobierz go przed zmianą ustawień lub wyczyszczeniem listy.

## Funkcje dodatkowe

- **Presety**: media społecznościowe, odbitki (9×13 … A4 przy 300 DPI, z przycięciem) i własne presety zapisywane przyciskiem **Zapisz bieżące**. **Obróć pole do orientacji zdjęcia** sprawia, że poziome zdjęcie dostaje poziomą odbitkę 15×10 zamiast przyciętej pionowej 10×15.
- **Maksymalny rozmiar pliku (KB)**: jakość JPG, WebP i AVIF jest obniżana (najniżej do 40), aż plik się zmieści. Jeśli to niemożliwe, wiersz pokazuje ostrzeżenie.
- **Ramka i znak wodny**: ramka w milimetrach druku mieści się w docelowym rozmiarze; tekstowy znak wodny ma wybór rogu, krycia i wielkości.
- **Metadane**: domyślnie usuwane (w tym lokalizacja GPS, aparat i autor); zostają DPI i profil sRGB. Zaznacz **Zachowaj metadane EXIF**, aby je przenieść.
- **Szablon nazwy pliku**: `{name}` nazwa źródła, `{w}` `{h}` wymiary, `{dpi}`, `{n}` numer na liście (001…), `{fmt}` format. Niedozwolone znaki są zamieniane na `_`.
- **Zachowaj strukturę podkatalogów przy zapisie**: przy imporcie z podkatalogami zapis do folderu i ZIP odtwarzają te same podfoldery.
- **Podgląd przed/po**: kliknij miniaturę gotowego pliku.
- **Eksplorator Windows**: przycisk **Dodaj do menu „Wyślij do”** tworzy skrót w `%APPDATA%\Microsoft\Windows\SendTo`. Potem zaznacz zdjęcia lub folder, kliknij prawym przyciskiem i wybierz **Wyślij do → Resize Obrazy**. Pliki i foldery podane jako argumenty EXE są otwierane od razu; kolejne trafiają do już otwartego okna. Skrót wskazuje bieżące położenie EXE — po przeniesieniu pliku dodaj go ponownie.

Wyniki są nowymi plikami. Istniejące pliki nigdy nie są nadpisywane; kolizje nazw dodają numer. Uszkodzony obraz otrzymuje komunikat błędu; pozostałe są przetwarzane dalej. Niedostępne podkatalogi są pomijane, a komunikat podaje ich liczbę.

Wejście: JPG, PNG, WebP, GIF, BMP, AVIF, TIFF. Wyjście: JPG, PNG, WebP, AVIF, TIFF (AVIF i TIFF w EXE). „Jak w oryginale” zachowuje JPG/PNG/WebP/TIFF/AVIF; inne formaty konwertuje do PNG. Animacje i pliki wielostronicowe zapisuje jako pierwszą klatkę/stronę. DPI jest zapisane w metadanych (w WebP i AVIF jako EXIF; nie każdy program je odczytuje). Orientacja EXIF jest stosowana przed skalowaniem. Przezroczystość w JPG otrzymuje białe tło.

Limity: wejście 80 megapikseli, plik 300 MB, wynik 20 000 px na bok i 80 megapikseli, maksymalnie 10 000 wyników na liście łącznie z wariantami, WebP do 16 383 px na bok, ZIP do 4 GB i 65 535 plików. W zwykłym trybie wyniki pozostają w pamięci do zmiany parametrów lub wyczyszczenia listy. Przeglądarka potrzebuje dodatkowej pamięci na ZIP. Przy bardzo dużych kolekcjach podziel pracę na mniejsze partie.

## Rozwój i budowanie

Testowano na Windows x64 z Node.js 26.8.1 i npm 11.19.0.

```powershell
npm ci
npm test
npm run test:app
npm start
npm run build
npm run build:installer
```

`npm run build` tworzy przenośny EXE w `dist/`, `npm run build:installer` — instalator NSIS, a `npm run build:all` oba naraz. `node scripts/check-app.cjs --exe="C:\ścieżka\Resize Obrazy.exe"` testuje zainstalowaną kopię. Plik `package-lock.json` zapisuje wersje zależności. Kompilacja pobiera Electron i narzędzia pakujące; gotowa aplikacja działa offline. EXE nie ma podpisu certyfikatem wydawcy, więc Windows SmartScreen może wyświetlić ostrzeżenie.

## Architektura

```text
index.html + app.js (interfejs, kolejka, eksport)
    → desktop/preload.cjs (ograniczony most IPC)
    → desktop/main.cjs (dialogi, odczyt plików, zapis folderów i ZIP, argumenty, „Wyślij do”)
    → desktop/engine.cjs (Sharp: orientacja, skalowanie, kadrowanie, ramka, znak wodny, DPI, metadane, limit KB)
batch.js (presety, limity, kontrola wyników, CSV)
desktop/files.cjs (niepowtarzalne nazwy, obsługa zapisu i błędów)
image-math.js (wspólne obliczenia wymiarów, walidacja, szablon nazw)
zip.js (wspólny zapis ZIP: Blob w przeglądarce, strumień na dysk w EXE)
```

Electron zachowuje interfejs HTML i zapewnia natywny wybór folderów. Sharp przetwarza obrazy poza interfejsem. Brak bazy danych i serwera. Renderer ma wyłączony Node.js i włączoną izolację kontekstu oraz sandbox; wywołania IPC są przyjmowane tylko z głównej ramki okna; prośby o uprawnienia (kamera, powiadomienia itp.) są odrzucane; działa jedna instancja aplikacji. Pliki źródłowe są dostępne przez identyfikatory nadane po wyborze, a ścieżki docelowe przez tokeny nadane po wyborze folderu; podkatalogi przy zapisie nie mogą wyjść poza wybrany folder.

Testy:
- `npm test` (`tests/*.test.cjs`): jednostki fizyczne, DPI w pięciu formatach, bezstratny PNG/TIFF, usuwanie i zachowanie GPS, proporcje, punkt kadrowania, orientacja EXIF, przezroczystość, limit KB, ramka, znak wodny, podgląd, miniatury, skanowanie z niedostępnym podkatalogiem, limitem i sortowaniem, bezpieczny zapis do podkatalogów, szablon nazw i poprawność ZIP.
- `node scripts/check-app.cjs`: rzeczywiste okno Electron i most IPC — plik z argumentu, import katalogu, struktura podfolderów, szablon nazw, zapis, ZIP na dysk, podgląd, presety, odbitki, limit KB, zatrzymanie kolejki, oba języki i motywy. `--packaged` testuje `dist/win-unpacked`.
- `node scripts/check-pwa.cjs`: wersja przeglądarkowa (Canvas) przez lokalny serwer HTTP — przycięcie, ramka, znak wodny, pobieranie i ZIP.
- `node scripts/check-portable.cjs`: uruchomienie gotowego przenośnego EXE.

Testy używają własnego profilu i katalogu `test-results`. Testy obejmują też zmianę DPI dla RGB 16-bit, anulowanie ZIP, zapis częściowy, ponowienie kolejki, kontrolę EXIF, raport CSV, kadrowanie, wiele rozmiarów, bezpośredni zapis i odświeżenie offline.

PWA pozostaje dostępna przez serwer HTTP; działa także offline po pierwszym wczytaniu. Przeglądarkowy Canvas przelicza cm/cale na piksele, obsługuje ramkę, znak wodny, limit KB i przycięcie (tryb „Automatycznie” kadruje środek). Własne DPI w metadanych, AVIF/TIFF, zachowanie EXIF i natywny zapis folderu są funkcjami wersji EXE.

Dokumentacja bibliotek: [Sharp — zapis metadanych](https://sharp.pixelplumbing.com/api-output/), [electron-builder — przenośne pakiety Windows](https://www.electron.build/v26/docs/win/).

## Licencja

[MIT](LICENSE). Aplikacja korzysta z bibliotek [Electron](https://www.electronjs.org/) (MIT) i [Sharp](https://sharp.pixelplumbing.com/) (Apache 2.0) z libvips (LGPL 3.0 lub nowsza). Pliki licencji Electron, Chromium i Sharp są dołączone do zbudowanej aplikacji; libvips jest dołączony jako osobna, niezmieniona biblioteka DLL.
