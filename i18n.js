(function(){
  const en = {
    'Dokładny rozmiar, uzupełnij tłem':'Exact size with padding',
    'Pole docelowe: {w} × {h} px.':'Target size: {w} × {h} px.',
    'Wolne miejsce wypełni kolor ramki. Zdjęcie zachowa proporcje.':'The border color fills any empty space. Image proportions are preserved.',
    'Dopasowanie może dać mniejszy wynik niż podane wymiary.':'Fitting inside the box can produce a smaller image.',
    'Bez szerokości i wysokości liczba pikseli pozostanie bez zmian.':'Leaving both dimensions blank preserves the pixel dimensions.',
    'Blokada powiększania może pozostawić oryginalne wymiary. Aby uzyskać większy obraz, odznacz „Nie powiększaj mniejszych zdjęć”.':'Enlargement is disabled. To increase dimensions, uncheck “Do not enlarge smaller images”.',
    'Rozmiary określają wybrane presety. Aby wpisać wymiary, wybierz „Wróć do jednego rozmiaru”.':'Selected presets control the dimensions. Choose “Use a single size” to enter dimensions.',
    'Wymiary ograniczone. Odznacz „Nie powiększaj mniejszych zdjęć”, aby uzyskać większy obraz.':'Size limited. Uncheck “Do not enlarge smaller images” to increase dimensions.',
    'Zachowano proporcje w granicach pola. Aby uzyskać oba wymiary, wybierz dokładny rozmiar lub przycięcie.':'Image fitted within the box. Choose exact size or crop to match both dimensions.',
    'Ponów':'Retry',
    'Konwertuj':'Convert','Czeka na konwersję':'Waiting for conversion',
    'Wybierz folder docelowy.':'Choose an output folder.',
    'Trwa konwersja…':'Converting…',
    'Do konwersji: {count}. Po kliknięciu wybierz folder docelowy.':'To convert: {count}. Click Convert, then choose an output folder.',
    'Do konwersji: {count}. Sprawdź ustawienia i kliknij „Konwertuj”.':'To convert: {count}. Check the settings and click Convert.',
    'Kliknij „Wznów”, aby dokończyć konwersję.':'Click Resume to finish converting.',
    'Sprawdź błędy lub ponów konwersję.':'Check the errors or retry conversion.',
    'Zapis zakończony.':'Saving complete.',
    'Konwersja zakończona. Zapisz wyniki do folderu lub ZIP.':'Conversion complete. Save to a folder or ZIP.',
    'Dodaj zdjęcia i ustaw parametry konwersji.':'Add images and configure the conversion settings.',
    'Kilka rozmiarów naraz':'Multiple sizes',
    'Zaznaczone rozmiary zastępują ręczne wymiary. Każdy trafi do osobnego podfolderu. Pozostałe ustawienia są wspólne.':'Selected sizes override manual dimensions. Each size gets its own subfolder. All other settings are shared.',
    'Wróć do jednego rozmiaru':'Use a single size',
    'Wybierz pola bez GPS':'Select fields without GPS',
    'Autor i prawa autorskie':'Author and copyright',
    'Marka i model aparatu':'Camera make and model',
    'Zapis na bieżąco':'Save as you go',
    'Po wyborze folderu każdy wynik zostanie zapisany od razu. Na liście pozostaną miniatury. Wyłącz tryb i kliknij „Konwertuj”, aby przygotować pliki do ZIP.':'Choose a folder to save each result immediately. Only thumbnails remain in the list. Turn this off and click Convert to prepare files for ZIP.',
    'Sprawdź wyniki':'Check results','Raport CSV':'CSV report','Ponów błędne':'Retry failed','Tylko błędy':'Errors only',
    'Wybierz folder i rozpocznij zapis':'Choose folder and start saving',
    'Przesuń kadr na obrazie lub użyj suwaków. Zmiana dotyczy tylko tego wyniku.':'Drag the crop on the image or use sliders. Only this output will change.',
    'Poziomo':'Horizontal','Pionowo':'Vertical','Przywróć ustawienia kadru':'Reset crop','Zastosuj kadr':'Apply crop',
    'Zapisano':'Saved','Pełne EXIF, możliwe GPS':'All EXIF, may include GPS',
    'Ograniczono powiększenie':'Enlargement limited','Obrócono pole':'Target rotated',
    'Nie udało się zapisać ustawień.':'Could not save settings.',
    'Pominięto pliki ponad limit 10 000 wyników: {count}.':'Skipped files exceeding the 10,000 output limit: {count}.',
    'Czeka na wybór folderu':'Waiting for folder selection',
    'WebP obsługuje maksymalnie 16 383 px na bok. Zmniejsz obraz lub wybierz PNG.':'WebP supports up to 16,383 pixels per side. Reduce dimensions or choose PNG.',
    'Nie udało się zakodować obrazu. Zmień format lub wymiary.':'Could not encode the image. Change the format or dimensions.',
    'ZIP jest za duży. Podziel pliki na mniejsze partie.':'ZIP is too large. Split files into smaller batches.',
    'Zapis nie powiódł się.':'Write failed.',
    'Źródło':'Source','Wynik':'Output','Bajty':'Bytes','Błąd':'Error','Gotowy':'Ready',
    'Zbyt wiele wyników. Wybierz mniej rozmiarów.':'Too many outputs. Select fewer sizes.',
    'Zakończono zapis. Zapisane pliki: {count}.':'Finished saving. Files saved: {count}.',
    'Zmiana rozmiaru obrazów':'Image Resizer',
    'Działa offline. Pliki nie opuszczają Twojego urządzenia.':'Works offline. Your files stay on your device.',
    'Motyw':'Theme', 'Systemowy':'System', 'Jasny':'Light', 'Ciemny':'Dark', 'Język':'Language',
    'Zainstaluj aplikację':'Install app', 'Ustawienia':'Settings', 'Tryb wymiarów':'Size unit',
    'Piksele':'Pixels', 'Cale':'Inches', 'Procent':'Percent', 'cale':'in',
    'Gotowe presety':'Size presets', 'Szerokość ({unit})':'Width ({unit})', 'Wysokość ({unit})':'Height ({unit})',
    'Wpisz jeden wymiar, a drugi policzy się z proporcji każdego zdjęcia.':'Enter one dimension to keep each image’s aspect ratio.',
    'Gdy podasz oba wymiary':'When both dimensions are set',
    'Zmieść w polu, bez przycinania':'Fit inside, without cropping',
    'Wypełnij pole i przytnij':'Fill and crop', 'Rozciągnij do wymiarów':'Stretch to size',
    'Nie powiększaj mniejszych zdjęć':'Do not enlarge smaller images',
    'Skala:':'Scale:', 'Rozdzielczość do druku (DPI)':'Print resolution (DPI)',
    'Cale × DPI = piksele. Centymetry ÷ 2,54 × DPI = piksele. Puste wymiary pozwalają zmienić samo DPI bez zmiany liczby pikseli.':'Inches × DPI = pixels. Centimeters ÷ 2.54 × DPI = pixels. Leave dimensions empty to change DPI without changing pixel dimensions.',
    'Zapis DPI w metadanych jest dostępny w aplikacji EXE. W przeglądarce DPI służy jedynie do przeliczenia wymiarów.':'Saving DPI metadata requires the EXE app. In the browser, DPI is only used to convert dimensions.',
    'Pole docelowe: {w} × {h} px. Dopasowanie i zakaz powiększania mogą zmniejszyć wynik.':'Target box: {w} × {h} px. Fit and no-enlargement settings may reduce the result.',
    'Format wyjściowy':'Output format', 'Jak w oryginale':'Same as original', 'Jakość:':'Quality:',
    'PNG zawsze bez utraty jakości, suwak go nie dotyczy. Przezroczystość w JPG zamienia się na białe tło.':'PNG is always lossless; the quality slider does not apply. JPG uses a white background for transparency.',
    'Pliki':'Files', 'Wybierz lub upuść obrazy':'Choose or drop images', 'Przeciągnij zdjęcia tutaj':'Drop images here',
    'albo kliknij, żeby wybrać (JPG, PNG, WebP, GIF, BMP, AVIF; TIFF w EXE)':'or click to choose (JPG, PNG, WebP, GIF, BMP, AVIF; TIFF in EXE)',
    'Wybierz cały katalog':'Choose image folder', 'Uwzględnij podkatalogi':'Include subfolders',
    'Wyniki zapisuj przyciskiem „Zapisz do folderu” lub jako ZIP. Oryginały pozostają bez zmian. Obrazy animowane są zapisywane jako pierwsza klatka.':'Use “Save to folder” or export a ZIP. Originals remain unchanged. Animated images are saved as the first frame.',
    'Wyczyść':'Clear', 'Zapisz do folderu':'Save to folder', 'Pobierz wszystko (ZIP)':'Download all (ZIP)',
    'Brak plików':'No files', 'Dodaj pliki, a wyniki pojawią się tutaj.':'Add images to see the results here.',
    '{count} plik(ów), gotowych: {done}':'{count} file(s), ready: {done}',
    '{folder} — znaleziono {count} obrazów.':'{folder} — found {count} image(s).',
    'Zapisano {saved}/{total} plików do {folder}':'Saved {saved}/{total} files to {folder}',
    'Błędy: {errors}':'Errors: {errors}', 'Pobierz':'Download', 'Usuń':'Remove',
    'Przetwarzanie…':'Processing…', 'Pakowanie…':'Creating ZIP…', 'pierwsza klatka':'first frame',
    'Instagram kwadrat 1080×1080':'Instagram square 1080×1080', 'Instagram pion 1080×1350':'Instagram portrait 1080×1350',
    'YouTube miniatura 1280×720':'YouTube thumbnail 1280×720', 'Kwadrat 2000×2000':'Square 2000×2000',
    'Strona WWW, szerokość 1600':'Website, width 1600', 'Mała, szerokość 800':'Small, width 800',
    'DPI musi być liczbą całkowitą od 1 do 2400.':'DPI must be a whole number between 1 and 2400.',
    'Nieprawidłowa jednostka.':'Invalid size unit.', 'Wymiary muszą być dodatnimi liczbami.':'Dimensions must be positive numbers.',
    'Nieprawidłowy sposób dopasowania.':'Invalid resize mode.', 'Skala musi mieścić się w zakresie 1–200%.':'Scale must be between 1 and 200%.',
    'Wynik jest za duży: maksymalnie 20 000 px na bok i 80 megapikseli.':'Output is too large: maximum 20,000 px per side and 80 megapixels.',
    'Nieobsługiwany format obrazu.':'Unsupported image format.', 'Nieprawidłowy format wyjściowy.':'Invalid output format.',
    'Jakość musi mieścić się w zakresie 40–100.':'Quality must be between 40 and 100.',
    'Nieprawidłowa nazwa pliku.':'Invalid file name.', 'Plik nie jest już dostępny.':'The file is no longer available.',
    'Plik przekracza limit 300 MB.':'The file exceeds the 300 MB limit.',
    'Nieprawidłowe dane obrazu (limit 300 MB).':'Invalid image data (300 MB limit).',
    'Wybierz ponownie folder docelowy.':'Please select the output folder again.',
    'Nie udało się odczytać BMP.':'Could not decode the BMP image.',
    'Przeglądarka nie zapisała pliku':'The browser could not save the image',
    'Nie udało się wczytać obrazu':'Could not load the image',
    'Archiwum przekracza limit ZIP. Zapisz obrazy do folderu.':'The archive exceeds the ZIP size limit. Save images to a folder instead.',
    'Dodaj do menu „Wyślij do”':'Add to “Send to” menu', 'Media społecznościowe i WWW':'Social media and web',
    'Odbitki (300 DPI, przycięcie)':'Prints (300 DPI, cropped)', 'Moje presety':'My presets', 'Nazwa presetu':'Preset name',
    'Zapisz bieżące':'Save current', 'Brak zapisanych presetów.':'No saved presets.', 'Usuń preset {name}':'Delete preset {name}',
    'Punkt kadrowania':'Crop focus', 'Środek':'Center', 'Automatycznie (najciekawszy fragment)':'Automatic (most interesting area)',
    'Góra':'Top', 'Dół':'Bottom', 'Lewa strona':'Left', 'Prawa strona':'Right',
    'W przeglądarce tryb automatyczny kadruje środek.':'In the browser, automatic mode crops the center.',
    'Obróć pole do orientacji zdjęcia':'Match the box orientation to each photo',
    'Maksymalny rozmiar pliku (KB)':'Maximum file size (KB)', 'bez limitu':'no limit',
    'Jakość JPG, WebP i AVIF zostanie obniżona (do 40), aż plik zmieści się w limicie.':'JPG, WebP and AVIF quality is lowered (down to 40) until the file fits the limit.',
    'PNG i TIFF zapisywane są bez utraty jakości, suwak ich nie dotyczy. Przezroczystość w JPG zamienia się na białe tło.':'PNG and TIFF are saved losslessly; the quality slider does not apply. JPG uses a white background for transparency.',
    'Ramka i znak wodny':'Border and watermark', 'Ramka (mm)':'Border (mm)', 'Kolor ramki':'Border color',
    'Ramka mieści się w docelowym rozmiarze, np. 10×15 cm z białym marginesem.':'The border fits inside the target size, e.g. 10×15 cm with a white margin.',
    'Ramka: {px} px z każdej strony.':'Border: {px} px on each side.',
    'Tekst znaku wodnego':'Watermark text', '© Twoje imię':'© Your name', 'Położenie znaku':'Watermark position',
    'Prawy dolny róg':'Bottom right', 'Lewy dolny róg':'Bottom left', 'Prawy górny róg':'Top right', 'Lewy górny róg':'Top left',
    'Krycie:':'Opacity:', 'Wielkość:':'Size:',
    'Zachowaj metadane EXIF (aparat, autor, lokalizacja GPS)':'Keep EXIF metadata (camera, author, GPS location)',
    'Domyślnie metadane są usuwane; zostaje tylko DPI. Chroni to lokalizację zdjęć publikowanych w sieci.':'By default metadata is removed and only DPI is kept. This protects the location of photos you publish online.',
    'W przeglądarce metadane są zawsze usuwane.':'In the browser, metadata is always removed.',
    'Szablon nazwy pliku':'File name template',
    'Znaczniki: {name} nazwa, {w} {h} wymiary, {dpi}, {n} numer, {fmt} format.':'Tokens: {name} name, {w} {h} size, {dpi}, {n} number, {fmt} format.',
    'Zachowaj strukturę podkatalogów przy zapisie':'Keep subfolder structure when saving',
    'Zatrzymaj':'Stop', 'Wznów':'Resume', 'Zamknij':'Close', 'Anuluj':'Cancel', 'Zatrzymano':'Stopped',
    'Przetworzono {done} z {total}':'Processed {done} of {total}', 'pozostało ok. {time}':'about {time} left',
    'Zapisywanie {done} z {total}…':'Saving {done} of {total}…', 'Anulowano zapis.':'Saving cancelled.',
    'Zapisano archiwum {file}':'Saved archive {file}', 'Archiwum nie jest już otwarte.':'The archive is no longer open.',
    'Archiwum jest już zamknięte.':'The archive is already closed.',
    'Pominięto niedostępne podkatalogi: {count}.':'Skipped inaccessible subfolders: {count}.',
    'Wczytano tylko pierwsze {count} plików.':'Only the first {count} files were loaded.',
    'Otwarto {count} plików z Eksploratora.':'Opened {count} file(s) from File Explorer.',
    'Dodano skrót. W Eksploratorze kliknij zdjęcia lub folder prawym przyciskiem i wybierz „Wyślij do” → Resize Obrazy.':'Shortcut added. In File Explorer, right-click photos or a folder and choose “Send to” → Resize Obrazy.',
    'Nie udało się utworzyć skrótu.':'Could not create the shortcut.',
    'Porównaj przed i po':'Compare before and after', 'Przed':'Before', 'Po':'After',
    'jakość {q}':'quality {q}', 'nie zmieszczono w limicie rozmiaru':'could not fit the size limit',
    'Nie udało się wczytać obrazu.':'Could not load the image.', 'Obraz przekracza limit 80 megapikseli.':'The image exceeds the 80 megapixel limit.',
    'Nieprawidłowy punkt kadrowania.':'Invalid crop focus.',
    'Limit rozmiaru pliku musi mieścić się w zakresie 0–100 000 KB.':'The file size limit must be between 0 and 100,000 KB.',
    'Ramka musi mieścić się w zakresie 0–50 mm.':'The border must be between 0 and 50 mm.', 'Nieprawidłowy kolor ramki.':'Invalid border color.',
    'Znak wodny może mieć maksymalnie 100 znaków.':'Watermark text can be at most 100 characters.',
    'Nieprawidłowe położenie znaku wodnego.':'Invalid watermark position.',
    'Krycie znaku wodnego musi mieścić się w zakresie 10–100%.':'Watermark opacity must be between 10 and 100%.',
    'Wielkość znaku wodnego musi mieścić się w zakresie 1–20%.':'Watermark size must be between 1 and 20%.',
    'Ramka jest za szeroka dla tego rozmiaru.':'The border is too wide for this size.', 'Nieprawidłowe ustawienia.':'Invalid settings.',
    'Niedozwolone wywołanie.':'Call not allowed.'
  };
  function read(key, fallback) { try { return localStorage.getItem(key) || fallback; } catch { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key,value); } catch {} }
  let language=read('resize-language','pl');
  if(!['pl','en'].includes(language)) language='pl';
  let theme=read('resize-theme','system');
  if(!['system','light','dark'].includes(theme)) theme='system';
  const media=window.matchMedia('(prefers-color-scheme: dark)');
  function applyTheme() { document.documentElement.dataset.theme=theme==='system' ? (media.matches?'dark':'light') : theme; }
  applyTheme(); media.addEventListener('change',applyTheme);
  function t(text, values={}) {
    return (language==='en' ? Object.hasOwn(en,text) ? en[text] : text : text).replace(/\{(\w+)\}/g, (match,key)=>values[key]===undefined?match:String(values[key]));
  }
  const records=[];
  function init(onChange) {
    const walker=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_TEXT);
    while(walker.nextNode()) {
      const node=walker.currentNode, key=node.textContent.trim();
      if(en[key] && !node.parentElement.closest('script,style,#list,#summary,#folderInfo,#sizeHint,#wLabel,#hLabel,#customPresets,#progressText,#sendToInfo,#previewTitle,#previewBeforeText,#previewAfterText,#previewClose')) records.push({node,original:node.textContent,key});
    }
    for(const attribute of ['aria-label','placeholder']) document.querySelectorAll('['+attribute+']').forEach(node=>{
      const key=node.getAttribute(attribute); if(en[key]) records.push({node,key,attribute});
    });
    function apply() {
      document.documentElement.lang=language;
      for(const record of records) {
        if(record.attribute) record.node.setAttribute(record.attribute,t(record.key));
        else record.node.textContent=record.original.replace(record.key,t(record.key));
      }
      onChange();
    }
    document.getElementById('language').value=language;
    document.getElementById('theme').value=theme;
    document.getElementById('language').onchange=event=>{language=event.target.value;write('resize-language',language);apply();};
    document.getElementById('theme').onchange=event=>{theme=event.target.value;write('resize-theme',theme);applyTheme();};
    apply();
  }
  window.i18n={t,init,get language(){return language;}};
})();
