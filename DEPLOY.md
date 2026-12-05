# Wystawienie PlaylistLab w internecie

W internecie aplikacja działa jako **jeden serwis**: backend FastAPI podaje też zbudowany frontend
(folder `dist/`), więc strona i API mają ten sam adres, a ciasteczko sesji działa bez dodatkowej
konfiguracji. Wszystko jest spakowane w `Dockerfile`.

## 1. Sprawdź wersję produkcyjną u siebie

Uruchom **`Sprawdz wersje produkcyjna.cmd`**. Zbuduje frontend (`tsc` + `vite build`) i otworzy
http://127.0.0.1:8080 — tak będzie wyglądać aplikacja na serwerze. Dane trafiają do osobnej bazy
`backend/data/produkcja-test.db`, Twoje plany z wersji roboczej zostają nietknięte.

## 2. Wybierz hosting

Najważniejsze wymaganie: **trwały dysk** na bazę SQLite. Bez niego konta i plany znikają przy
każdym restarcie. Analiza BPM (librosa) potrzebuje ok. 1 GB RAM podczas pracy.

| Opcja | Koszt (orientacyjnie, sprawdź przed zakupem) | Trudność | Uwagi |
| --- | --- | --- | --- |
| **Railway** (plan Hobby) | ok. 5 USD/mies. | najprostsza | Wdrożenie z GitHuba po `Dockerfile`, volume na `/data`, HTTPS i adres `*.up.railway.app` od razu. |
| **Render** (Starter + dysk) | ok. 7 USD/mies. + 0,25 USD/GB dysku | prosta | Darmowy plan Render **nie nadaje się**: nie ma trwałego dysku i usypia serwis. |
| **Własny VPS** (np. mikr.us, Hetzner) | od ok. 75 zł/rok | średnia (Linux, Docker) | Gotowe `deploy/docker-compose.yml` + `deploy/Caddyfile` (HTTPS automatycznie). Potrzebna domena. |

Wybór zostawiam Tobie — każda z opcji wymaga założenia konta i podania karty, więc to Twoja decyzja.

## 3. Ustaw zmienne środowiskowe

Wzór: `deploy/playlistlab.env.example`. Minimum:

- `PLAYLISTLAB_APP_URL` i `PLAYLISTLAB_ORIGINS` — publiczny adres, np. `https://playlistlab.up.railway.app`
- `PLAYLISTLAB_SECURE_COOKIES=1` — ciasteczko sesji tylko przez HTTPS (+ nagłówek HSTS)
- `PLAYLISTLAB_DB=/data/playlistlab.db` — i podłączony volume/dysk pod `/data`
- `PLAYLISTLAB_SMTP_*` — poczta do linków resetu hasła. Bez niej użytkownik zobaczy prośbę o
  kontakt mailowy z Tobą (link trafia tylko do logów serwera). Dla Gmaila potrzebne
  **hasło aplikacji** (Konto Google → Bezpieczeństwo → Hasła do aplikacji), nie zwykłe hasło.

Hasła do poczty wpisuj tylko w panelu hostingu, nigdy do repozytorium.

## 4. Wdrożenie

**Railway / Render:** wrzuć projekt na GitHub (prywatne repozytorium wystarczy), utwórz nowy serwis
„z repozytorium”, platforma sama wykryje `Dockerfile`. Dodaj volume/dysk zamontowany w `/data`,
wklej zmienne z punktu 3. Port ustawia się sam (`PORT`).

**VPS:**

```bash
git clone <repozytorium> playlistlab && cd playlistlab
cp deploy/playlistlab.env.example deploy/playlistlab.env   # uzupełnij
nano deploy/Caddyfile                                      # wpisz swoją domenę
docker compose -f deploy/docker-compose.yml up -d --build
```

Mniejszy obraz bez wykrywania BPM: `docker build --build-arg WITH_AUDIO=0 -t playlistlab .`

## 5. Po wdrożeniu

- Otwórz `/api/health` — powinno być `{"status":"ok"}`.
- Załóż konto, utwórz plan, zrestartuj serwis i sprawdź, że plan nadal jest (test trwałego dysku).
- Sprawdź reset hasła — e-mail powinien przyjść na skrzynkę.
- Uzupełnij w `src/legal.ts` dane administratora, jeśli się zmieniły, i datę wersji regulaminu.

## Kopie zapasowe

Ustaw `PLAYLISTLAB_BACKUP_DIR=/data/backups` — serwer sam zrobi kopię bazy raz na dobę
i zostawi 14 najnowszych. Ręcznie (np. przed większą zmianą):

```bash
python scripts/backup.py /data/playlistlab.db /data/backups      # w kontenerze: docker compose exec app ...
```

Kopia jest spójna nawet w trakcie pracy serwera. Co jakiś czas pobierz kopię także poza serwer
(dysk tego samego hostingu może się zepsuć) — to dane osobowe, więc trzymaj je w bezpiecznym miejscu.

## Zabezpieczenia wbudowane w serwer

- Wykrywanie BPM tylko dla zalogowanych, najwyżej 120 analiz na godzinę na konto i 2 naraz.
- Za duże zapytania odrzucane od razu (dane planów: 6 MB, nagranie: 200 MB).
- Logowanie: 5 nieudanych prób na 15 minut; reset hasła: 3 prośby; rejestracja: 5 kont na godzinę z jednego adresu IP.
- Ciasteczko sesji httpOnly, przy HTTPS tylko szyfrowane (+ HSTS), ochrona przed CSRF nagłówkiem `X-PlaylistLab`.
