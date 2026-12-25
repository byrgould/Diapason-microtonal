# Diapasón Microtonal Virtual

Un diapasón interactivo para guitarra clásica de 8 cuerdas (basado en el modelo de Tolgahan Çoğulu) e instrumentos de cuerda frotada (viola, violín, violonchelo y contrabajo), construido con React, Vite y TypeScript. Permite visualizar, filtrar y construir sistemas microtonales (`12-TET`, `D'Alessandro` y `Harry Partch's 11-limit JI`) con compensación física de *True Temperament* y envío OSC en tiempo real.

## Requisitos Previos

- **Node.js** (incluye `npm`; el pipeline de CI valida sobre Node 20). Descarga: [nodejs.org](https://nodejs.org/).

## Inicio Rápido

1. **Navega a la carpeta del proyecto**:
   ```bash
   cd /Users/byron/Documents/microtonalGuitar
   ```
2. **Instala las dependencias sincronizadas** (recomendado usar `npm ci` para respetar `package-lock.json`):
   ```bash
   npm ci
   ```
3. **Inicia el servidor de desarrollo**:
   ```bash
   npm run dev
   ```
4. **Abre la aplicación en tu navegador**:
   👉 **http://localhost:5175** (puerto estricto configurado en `vite.config.ts`).

## Scripts Disponibles

| Comando | Herramienta | Propósito |
|---------|-------------|-----------|
| `npm run dev` | Vite | Inicia el servidor de desarrollo en `http://localhost:5175`. |
| `npm run lint` | `oxlint` | Analiza el código con `.oxlintrc.json` (reglas de React, TypeScript y OXC). |
| `npm test` | `vitest` | Ejecuta las 69 pruebas unitarias y de integración (`physics`, `tunings`, `domain`, `cps-data`, `cps-lazy`, `OSCMessage`, `OscService`, `storage` y `server/bridge`). |
| `npm run build` | `tsc -b && vite build` | Verifica tipos TypeScript y genera el bundle de producción en `dist/`. |
| `npm run preview` | Vite | Previsualiza localmente el bundle compilado en `dist/`. |
| `npm run bridge` | Node.js (`server/bridge.js`) | Levanta el puente WebSocket → UDP independiente en el puerto `8082`. |

El flujo de CI en `.github/workflows/ci.yml` ejecuta `npm ci`, `npm run lint`, `npm test` y `npm run build` en cada `push` o `pull_request` sobre `main`.

## Funcionalidades y Persistencia

- **Instrumentos y afinaciones**: Guitarra clásica de 8 cuerdas (*Pyramid 8-string Classical*, 650 mm), Viola 4/4, Violín 4/4, Violonchelo 4/4 y Contrabajo 3/4, con sistemas `12-TET`, `D'Alessandro` y `Harry Partch's 11-limit JI` (con grados y octavas calibrados por instrumento).
- **Constructor Interactivo de Trastes / Digitaciones**:
  - Carga diferida de `CPSLibrary` bajo demanda cuando se abre el panel en sistemas microtonales.
  - En **Erv Wilson's D'Alessandro**, los **Subconjuntos / Bibliotecas** siguen la organización jerárquica de `analizadorEDO`:
    - **CPS Subsets**: `3)6 Eikosany 1·3·5·7·9·11`, `2)6 Pentadekany`, `4)6 Pentadekany`, `1)6 Hexany`, `5)6 Hexany`, `0)6 Monany` y `6)6 Monany`, filtrables por tipo (`Dyanies`, `Trianies`, `Tetranies`, `Pentanies`, `Hexanies`, `Dekanies`, `Monanies`) y subgrupos numerados (`#1 ...`). Los grados Wilson de `3)6 Eikosany` se traducen automáticamente a grados reales (`0–41`).
    - **Colecciones Completas y Pigtails**: acceso rápido a colecciones completas `0)6..6)6` y *pigtails*.
    - **Otras colecciones**: *Secuencia ptolemaica* y *Géneros de Ptolomeo* (Arquitas, Dídimo y Ptolomeo, con sus recíprocos).
    - Permite combinar múltiples subconjuntos activos a la vez y gestionarlos desde la barra **Activos**.
- **Guías visuales y tooltips**: Guías de Justa Entonación (incluyendo `9/4`, `12/5` y `13/4`) y Armónicos Naturales. Los trastes y la cejuela muestran `Grado: X | Hz | mm` con el grado real dentro de la octava.
- **Modos de interacción**:
  - `play`: Dispara notas individuales vía OSC.
  - `ghost`: Oculta o atenúa trastes específicos por cuerda (clic izquierdo en modo `ghost` o clic derecho en cualquier modo).
  - `chord` (o mantener `Shift` + clic): Arma acordes con restricción monofónica por cuerda y deduplicación de grados al enviar OSC (`Espacio` para tocar, `Esc` para limpiar; ambos atajos se ignoran al escribir en controles de entrada).
- **Persistencia en `localStorage`**:
  - `diapason_fretboard_state_v1`: estado del diapasón y cuerdas.
  - `diapason_app_settings_v1`: orientación, guía visual, modo de clic, *True Temperament* y afinación.
  - `diapason_osc_ws_port_v1`: puerto WebSocket elegido para el bridge OSC (`8081` o `8082`).

---

## Conexión OSC (Open Sound Control)

Dado que los navegadores web no pueden enviar datagramas UDP directamente, la aplicación codifica paquetes OSC binarios (`src/core/osc/OSCMessage.ts`) y los envía mediante **WebSocket** (`src/core/osc/OscService.ts`) hacia un servidor puente que los despacha por **UDP** a SuperCollider, Max/MSP o Pure Data.

Desde **Configuración OSC > Puerto Bridge (WS)** puedes elegir entre **dos modos de conexión**:
- **`8081 (midiControl)`** *(por defecto)*: conecta con **midiOSCControl** (`midiControl`).
- **`8082 (Bridge local)`**: conecta con el puente propio `server/bridge.js`.

---

### Opción A (Recomendada): Comunicación vía `midiOSCControl` (Puerto `8081`)

Usa esta opción cuando quieras centralizar el enrutamiento en `midiOSCControl` (por ejemplo, para tocar simultáneamente `microtonalGuitar` en el navegador de la computadora y `hexgrid-workspace` desde la computadora o el iPad hacia Motu M6 / `µTune` y SuperCollider / `diesisRosa`, viendo todo el tráfico en un solo Monitor Dual).

1. **Inicia `midiOSCControl` con servidor HTTP + WebSocket** (en la carpeta de `midiControl`):
   ```bash
   cd /Users/byron/Documents/tecladosXen/midiControl
   npm start
   # O usa npm run start:lan si también conectarás el iPad por red local:
   npm run start:lan
   ```
   > **Nota:** Para recibir conexiones desde navegadores usa `npm start` o `npm run start:lan` (que levantan WebSocket en el puerto `8081` y el monitor en `http://localhost:3000`). El script `npm run bridge` de `midiControl` es solo para modo terminal sin WebSocket.

2. **Inicia `microtonalGuitar` en la computadora**:
   ```bash
   cd /Users/byron/Documents/microtonalGuitar
   npm run dev
   ```
   Abre **http://localhost:5175** en tu navegador.

3. **Configura el enlace OSC en `microtonalGuitar`**:
   - Abre el panel **Configuración OSC**.
   - En **Puerto Bridge (WS)**, verifica que esté seleccionado **`8081 (midiControl)`**.
   - Marca **Enable OSC**.
   - Verifica **Target IP** (`127.0.0.1`) y **Target UDP Port** (`57120` para SuperCollider / `diesisRosa`).
   - El LED **Link** se pondrá en verde y el monitor mostrará `Vínculo Bridge Establecido (WS :8081)`.

4. **Convivencia con `hexgrid-workspace` y `diesisRosa`**:
   - `midiOSCControl` admite múltiples clientes WebSocket simultáneos en el puerto `8081` sin conflictos de red.
   - Si `hexgrid-workspace` envía notas vía **MIDI** hacia la interfaz Motu M6 / `µTune` y `microtonalGuitar` envía vía **OSC (`/mnote`)** hacia SuperCollider (`diesisRosa`), ambos flujos quedan aislados por protocolo y no interfieren entre sí.
   - Si ambos controladores enviaran `/mnote` por OSC al mismo tiempo hacia `diesisRosa`, compartirían el mismo canal interno `\osc` (una nota coincidente o `/allnotesoff` afectaría voces de ambos).

---

### Opción B: Bridge local independiente (`server/bridge.js`, Puerto `8082`)

Usa esta opción si deseas correr `microtonalGuitar` de manera autónoma sin levantar `midiOSCControl`:

1. En una terminal dentro de `/Users/byron/Documents/microtonalGuitar`, ejecuta:
   ```bash
   npm run bridge
   ```
2. En **Configuración OSC > Puerto Bridge (WS)**, selecciona **`8082 (Bridge local)`**.
3. Activa **Enable OSC** y verifica IP (`127.0.0.1`) y puerto UDP (`57120`).

#### Seguridad y Variables de Entorno de `server/bridge.js`

| Parámetro / Control | Comportamiento por defecto | Variable de entorno |
|---------------------|----------------------------|---------------------|
| Puerto WebSocket | `8082` | `WS_PORT` |
| Origen WebSocket (`Origin`) | Solo `http://` o `https://` desde `localhost`, `127.0.0.1`, la IP local detectada (`LOCAL_IP`), o clientes sin cabecera `Origin`. | — |
| IPs UDP permitidas | Solo IPv4: `127.0.0.1`, `localhost` (normalizado a `127.0.0.1`) y `LOCAL_IP`. | `ALLOWED_OSC_IPS` (lista IPv4 separada por comas) |
| Rango de puertos UDP | Enteros de `1024` a `65535`. | — |
| Payload OSC | Array de bytes (`0–255`), entre `1` y `4096` bytes (`maxPayload` WebSocket: `65536` bytes). | — |

Si necesitas enviar mensajes OSC hacia otro equipo en tu red local usando `server/bridge.js`, autoriza su IP explícitamente:

```bash
ALLOWED_OSC_IPS=192.168.1.50 npm run bridge
```
