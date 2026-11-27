# Resize Obrazy

Aplikacja Windows x64 do lokalnego przetwarzania zdjęć. Nie wymaga konta ani dostępu do internetu.

Interfejs jest dostępny po polsku i angielsku. U góry okna wybierz **Język / Language** oraz **Motyw / Theme**: systemowy, jasny albo ciemny. Oba ustawienia są zapamiętywane.

## Uruchamianie

Gotowe pliki są w zakładce [Releases](https://github.com/zetmar-collab/resize-obrazy/releases). Dostępne są dwie wersje:

- **Instalator** `Resize-Obrazy-1.1.0-Setup-x64.exe` — instaluje aplikację dla bieżącego użytkownika (bez uprawnień administratora), pozwala wybrać katalog, tworzy skróty na pulpicie i w menu Start oraz dodaje deinstalator w „Ustawienia → Aplikacje”. Instalator jest po polsku i angielsku.
- **Wersja przenośna** `Resize-Obrazy-1.1.0-Windows-x64.exe` — nie wymaga instalacji; pierwsze uruchomienie rozpakowuje pliki do katalogu tymczasowego, więc startuje wolniej.

Żadna z wersji nie wymaga Node.js. Pliki nie mają podpisu certyfikatem wydawcy, więc Windows SmartScreen może wyświetlić ostrzeżenie: kliknij **Więcej informacji → Uruchom mimo to**.

1. Dodaj pliki, przeciągnij je na okno lub kliknij **Wybierz cały katalog**.
2. Opcjonalnie zaznacz **Uwzględnij podkatalogi** przed wyborem katalogu.
3. Wybierz piksele, centymetry, cale albo procent. Wpisanie jednego wymiaru zachowuje proporcje każdego zdjęcia.
4. Wybierz DPI (1–2400), format i jakość. Przelicznik: `px = cale × DPI = cm / 2,54 × DPI`.
5. Poczekaj na zakończenie przetwarzania i wybierz **Zapisz do folderu** albo **Pobierz wszystko (ZIP)**.

Pasek postępu pokazuje liczbę przetworzonych plików i szacowany czas. **Zatrzymaj** przerywa kolejkę, **Wznów** ją kontynuuje; podczas zapisu przycisk **Anuluj** przerywa eksport.

Zmiana samego DPI: pozostaw szerokość i wysokość puste w trybie pikseli. Liczba pikseli pozostanie taka sama; zmieni się rozmiar wydruku. PNG i TIFF są zapisywane bezstratnie; JPG, WebP i AVIF są ponownie kodowane.

**Nie powiększaj mniejszych zdjęć** jest domyślnie zaznaczone. Aby otrzymać zadany rozmiar wydruku także z mniejszych obrazów, odznacz tę opcję. Przy obu wymiarach wybierz dopasowanie, przycięcie lub rozciągnięcie. Dopasowanie zachowuje proporcje i może dać mniejszy wynik niż podane pole. Przy przycięciu wybierz **punkt kadrowania**: środek, krawędź albo „Automatycznie”, które wybiera najciekawszy fragment.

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

Limity: wejście 80 megapikseli, plik 300 MB, wynik 20 000 px na bok i 80 megapikseli, import katalogu do 10 000 plików, ZIP do 4 GB i 65 535 plików. Wyniki pozostają w pamięci do wyczyszczenia listy. Przy bardzo dużych kolekcjach podziel pracę na mniejsze partie.

## Rozwój i budowanie

Wymagany Node.js z npm na Windows x64:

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
image-math.js (wspólne obliczenia wymiarów, walidacja, szablon nazw)
zip.js (wspólny zapis ZIP: Blob w przeglądarce, strumień na dysk w EXE)
```

Electron zachowuje interfejs HTML i zapewnia natywny wybór folderów. Sharp przetwarza obrazy poza interfejsem. Brak bazy danych i serwera. Renderer ma wyłączony Node.js i włączoną izolację kontekstu oraz sandbox; wywołania IPC są przyjmowane tylko z głównej ramki okna; prośby o uprawnienia (kamera, powiadomienia itp.) są odrzucane; działa jedna instancja aplikacji. Pliki źródłowe są dostępne przez identyfikatory nadane po wyborze, a ścieżki docelowe przez tokeny nadane po wyborze folderu; podkatalogi przy zapisie nie mogą wyjść poza wybrany folder.

Testy:
- `npm test` (`tests/*.test.cjs`): jednostki fizyczne, DPI w pięciu formatach, bezstratny PNG/TIFF, usuwanie i zachowanie GPS, proporcje, punkt kadrowania, orientacja EXIF, przezroczystość, limit KB, ramka, znak wodny, podgląd, miniatury, skanowanie z niedostępnym podkatalogiem, limitem i sortowaniem, bezpieczny zapis do podkatalogów, szablon nazw i poprawność ZIP.
- `node scripts/check-app.cjs`: rzeczywiste okno Electron i most IPC — plik z argumentu, import katalogu, struktura podfolderów, szablon nazw, zapis, ZIP na dysk, podgląd, presety, odbitki, limit KB, zatrzymanie kolejki, oba języki i motywy. `--packaged` testuje `dist/win-unpacked`.
- `node scripts/check-pwa.cjs`: wersja przeglądarkowa (Canvas) przez lokalny serwer HTTP — przycięcie, ramka, znak wodny, pobieranie i ZIP.
- `node scripts/check-portable.cjs`: uruchomienie gotowego przenośnego EXE.

Testy używają własnego profilu i katalogu `test-results`.

PWA pozostaje dostępna przez serwer HTTP; działa także offline po pierwszym wczytaniu. Przeglądarkowy Canvas przelicza cm/cale na piksele, obsługuje ramkę, znak wodny, limit KB i przycięcie (tryb „Automatycznie” kadruje środek). Własne DPI w metadanych, AVIF/TIFF, zachowanie EXIF i natywny zapis folderu są funkcjami wersji EXE.

Dokumentacja bibliotek: [Sharp — zapis metadanych](https://sharp.pixelplumbing.com/api-output/), [electron-builder — przenośne pakiety Windows](https://www.electron.build/v26/docs/win/).

## Licencja

[MIT](LICENSE). Aplikacja korzysta z bibliotek [Electron](https://www.electronjs.org/) (MIT) i [Sharp](https://sharp.pixelplumbing.com/) (Apache 2.0) z libvips (LGPL 3.0 lub nowsza). Pliki licencji Electron, Chromium i Sharp są dołączone do zbudowanej aplikacji; libvips jest dołączony jako osobna, niezmieniona biblioteka DLL.
