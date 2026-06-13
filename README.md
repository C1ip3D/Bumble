# BrailleKeys

A Duolingo-style web app for learning braille with a physical ESP32 braille
keyboard. Built accessibility-first: every prompt, answer, and result is spoken
aloud (Web Speech API) and mirrored to screen readers via live regions, with
large high-contrast visuals for sighted learners.

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000 in **Chrome** (or Edge). Web Bluetooth and Web Serial
are Chromium-only.

## Connecting the ESP32

Click **Connect keyboard** in the header. Three options:

| Mode | How |
|------|-----|
| **Bluetooth (BLE)** | ESP32 advertises the Nordic UART Service (NUS) |
| **USB cable** | ESP32 plugged in, serial at **115200 baud** |
| **Computer keyboard** | No hardware — `F D S` / `J K L` are dots 1–6, chorded Perkins-style (hold together, release to type). Space and Backspace work too. |

### Wire protocol (what the firmware should send)

The app accepts either message style, mixed freely, newlines optional:

- **Translated characters** — if the ESP32 already converts dots to English,
  just send the ASCII character: `h`, `i`, ` ` …
- **Raw dot patterns** — send `D:` followed by six binary digits for dots 1–6:
  `D:101000` (dots 1 and 3 = the letter **k**). The app does the translation,
  which is what the lessons use for richer feedback.
- **Backspace** — ASCII `0x08` (BS) or `0x7F` (DEL).

### BLE details (Nordic UART Service)

| | UUID |
|---|---|
| Service | `6e400001-b5a3-f393-e0a9-e50e24dcca9e` |
| TX characteristic (ESP32 → app, notify) | `6e400003-b5a3-f393-e0a9-e50e24dcca9e` |

Minimal Arduino sketch sending both styles:

```cpp
#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLE2902.h>

#define NUS_SERVICE "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_TX      "6e400003-b5a3-f393-e0a9-e50e24dcca9e"

BLECharacteristic *tx;

void setup() {
  Serial.begin(115200);                    // USB path works automatically
  BLEDevice::init("BrailleKeys");
  BLEServer *server = BLEDevice::createServer();
  BLEService *svc = server->createService(NUS_SERVICE);
  tx = svc->createCharacteristic(NUS_TX, BLECharacteristic::PROPERTY_NOTIFY);
  tx->addDescriptor(new BLE2902());
  svc->start();
  server->getAdvertising()->addServiceUUID(NUS_SERVICE);
  server->getAdvertising()->start();
}

void sendToApp(const char *msg) {
  Serial.print(msg);                       // USB
  tx->setValue((uint8_t *)msg, strlen(msg));
  tx->notify();                            // BLE
}

// e.g. sendToApp("h");  or  sendToApp("D:101000");
```

## App structure

- `src/lib/braille.ts` — Grade 1 braille engine (6-bit dot masks ↔ letters)
- `src/lib/connection/` — BLE / serial / keyboard transports + stream parser
- `src/lib/lessons.ts` — course content and exercise generation
- `src/lib/progress.ts` — XP, streak, completed lessons (localStorage)
- `src/lib/speech.ts` — all audio output (global sound toggle)
- `src/app/` — lesson path (`/`), lesson player (`/lesson/[id]`), free practice (`/practice`)

## Courses

Two courses share one curriculum (4 units: a–j, k–t, u–z, words):

- **Braille → English** (reading): recognize cells by sight (`read`), by spoken
  dot description (`listen`), and read whole braille words (`wordRead`).
- **English → Braille** (writing): type prompted letters (`type`) and spell
  words (`word`) on the braille keyboard — or on-screen dots if no hardware.

Both start with `learn` intro cards for new letters. Wrong answers re-queue at
the end of the lesson, Duolingo-style. Lessons unlock sequentially per course;
XP and streak are shared.
