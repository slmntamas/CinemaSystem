CinemaSystem – mozi jegyértékesítő rendszer

Szakdolgozati projekt. A rendszer egy ASP.NET Core Web API szerverből, egy React kliensből és egy Microsoft SQL Server adatbázisból áll. A személyre szabott filmajánláshoz két helyben futó nyelvi modellt használ.


Mappaszerkezet

- systembackend: ASP.NET Core Web API (szerver)
- systembackend.Tests: xUnit modultesztek
- systemfrontend: React + Vite kliens
- database: adatbázis-létrehozó szkript


1. Előfeltételek

- .NET SDK 10.0
- Node.js 20.19 vagy újabb (22.12 vagy újabb ajánlott)
- Microsoft SQL Server 2019 vagy újabb (az Express kiadás is megfelel)
- SQL Server Management Studio
- Brave, Chrome, Edge vagy Firefox friss verziója

Hardver: legalább 8 GB memória, az AI-alapú ajánlóval 16 GB. Az ajánló GPU nélkül is működik, de Vulkan-kompatibilis, legalább 6 GB videomemóriájú videokártyával jóval gyorsabb.


2. Az adatbázis létrehozása

Az SQL Server Management Studióban a helyi SQL Server példányhoz csatlakozva a database/CinemaDBSchema.sql szkriptet kell lefuttatni. A szkript létrehozza a CinemaDB adatbázist, a táblákat, a kényszereket és az alapadatokat.
Ha a gépen már létezik CinemaDB nevű adatbázis, a szkript hibával leáll. Ilyenkor a meglévő adatbázist előbb törölni vagy át kell nevezni.

3. A szerver beállítása

3.1 Beállítófájl

A systembackend mappában lévő appsettings.example.json fájlról appsettings.json néven másolatot kell készíteni, majd az alábbi értékeket kitölteni.

- ConnectionStrings:CinemaConnection – az SQL Server elérése. Alapértelmezett példány esetén:
    Server=localhost;Database=CinemaDB;Trusted_Connection=True;TrustServerCertificate=True;
  Express kiadás esetén:
    Server=localhost\\SQLEXPRESS;Database=CinemaDB;Trusted_Connection=True;TrustServerCertificate=True;
- TmdbSettings:ApiKey – a TMDB API-kulcs. Nélküle a rendszer működik, csak a filmimport nem érhető el.

A többi beállítás alapértelmezett értékkel szerepel, ezek módosítása nem szükséges.

3.2 Tokenaláíró kulcs

A kulcs biztonsági okból nem a beállítófájlban, hanem a .NET User Secrets tárolójában található. A systembackend mappában az alábbi paranccsal adható meg:

    dotnet user-secrets set "Jwt:Key" "<legalább 32 karakteres véletlen szöveg>"

Kulcs nélkül a szerver nem indul el, és a „Hiányzik a Jwt:Key beállítás” hibaüzenetet adja.

3.3 TMDB API-kulcs

Ingyenes fejlesztői kulcs a https://www.themoviedb.org oldalon igényelhető regisztráció után, a profil Settings → API menüpontjában. A kapott API Key értéke az appsettings.json TmdbSettings:ApiKey mezőjébe kerül.

3.4 HTTPS fejlesztői tanúsítvány

A fejlesztői tanúsítványt egyszer kell megbízhatóvá tenni az alábbi paranccsal:

    dotnet dev-certs https --trust

Enélkül a böngésző blokkolhatja a kliens kéréseit.

3.5 AI-modellek

Az ajánló két GGUF formátumú modellfájlt használ, amelyek méretük miatt nem részei a projektnek. A fájlokat a systembackend/AiModels mappába kell letölteni (a mappát létre kell hozni).

- Qwen3-Embedding-4B-Q8_0.gguf (kb. 4,3 GB): https://huggingface.co/Qwen/Qwen3-Embedding-4B-GGUF
- Qwen3-8B-Q4_K_M.gguf (kb. 5 GB): https://huggingface.co/Qwen/Qwen3-8B-GGUF

A fájlok a letöltési oldal Files and versions fülén érhetők el. A fájlnévnek pontosan egyeznie kell a fentiekkel.

Modellek nélkül az appsettings.json Recommendation szekciójában az Enabled értéket false-ra kell állítani. Ekkor a rendszer minden más funkciója változatlanul működik, csak a „Neked ajánlott” sor nem jelenik meg.

Videokártya nélkül a Recommendation szekcióban a ChatGpuLayerCount értéket 0-ra kell állítani, ekkor a nyelvi modell is processzoron fut, lassabban.

4. A szerver indítása

A systembackend mappában:

    dotnet run --launch-profile https

Sikeres indításkor a konzolon megjelenik a Now listening on: https://localhost:7221 sor. Az ajánló néhány másodperc múlva a háttérben elkezdi kiszámolni a filmek vektorait, ez az első alkalommal több percig is tarthat.


5. A kliens indítása

Egy másik parancssori ablakban, a systemfrontend mappában:

    npm install
    npm run dev

Az npm install parancsra csak az első indításkor van szükség. A kliens ezután a http://localhost:5173 címen érhető el.

Ha a szerver más címen fut, a címet a systemfrontend/src/services/apiConfig.js fájlban, a kliens címét pedig a szerver Program.cs fájljában, a CORS-szabálynál kell módosítani.


6. Az első adminisztrátor

A regisztráció mindig ügyfél szerepkört ad. Adminisztrátori fiókhoz előbb egy fiókot kell regisztrálni a felületen, majd az SQL Server Management Studióban az alábbi utasítást kell lefuttatni a regisztrált e-mail-címmel:

    UPDATE Users
    SET RoleID = (SELECT ID FROM Roles WHERE Type = 'Admin')
    WHERE Email = 'a regisztrált e-mail-cím';

Újbóli bejelentkezés után a rendszer az adminisztrációs felületet tölti be.


7. A tesztek futtatása

A projekt gyökérmappájában:

    dotnet test

A tesztek memóriában futó adatbázist használnak, SQL Server nem szükséges hozzájuk.