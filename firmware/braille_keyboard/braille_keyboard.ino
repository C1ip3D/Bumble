/*
 * BrailleKeys ESP32 — smart firmware with on-device chord detection
 *
 * Mode 0 (type / Perkins):
 *   Sequential dot presses accumulate into chord; Enter commits.
 *   Emits: D:XXXXXX\n  (6 binary digits, dots 1–6 left to right)
 *
 * Mode 1 (MCQ / single-dot):
 *   Each dot release immediately emits D:XXXXXX\n for that one dot.
 *   Useful for answering multiple-choice questions (dots 1, 2, 4, 5 → choices 0–3)
 *
 * Mode 2 (Morse):
 *   Dot 1 only. Short press (<300 ms) = dit (.), long press (≥300 ms) = dah (-).
 *   After 700 ms of silence the accumulated pattern is decoded to ASCII and sent.
 *   Emits: the decoded character (e.g. 'a', 'b', …)
 *
 * Mode key cycles 0→1→2→0; emits M:N\n on each switch.
 * Space emits 0x20; double-tap Space (<400 ms) emits 0x08 (backspace).
 *
 * Output: USB Serial (115200 baud) AND BLE Nordic UART Service (NUS) notify
 *
 * Host → ESP32 (1 byte via Serial or BLE NUS RX write):
 *   0x01  success  (two short buzzes)
 *   0x02  error    (one long buzz)
 *   0x03  neutral  (one short buzz)
 *   0x10  switch to mode 0 (type)
 *   0x11  switch to mode 1 (MCQ)
 *   0x12  switch to mode 2 (morse)
 *
 * GPIO:
 *   Dots 1–6  : 23, 22, 21, 19, 18, 5   (key indices 0–5)
 *   Enter     : 26                        (index 6)
 *   Space     : 27                        (index 7)
 *   Mode      : 14                        (index 8)
 *   Vibration : 25
 */

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

// ─── Pin map ──────────────────────────────────────────────────────────────────

const int NUM_KEYS = 9;
const int KEY_PINS[NUM_KEYS] = {23, 22, 21, 19, 18, 5, 26, 27, 14};
// Indices: 0-5 = dots 1-6, 6 = Enter, 7 = Space, 8 = Mode
const int VIBRATION_PIN = 25;

// ─── Debounce ─────────────────────────────────────────────────────────────────

const unsigned long DEBOUNCE_MS = 20;
bool debouncedState[NUM_KEYS] = {};
bool lastRawState[NUM_KEYS]   = {};
unsigned long lastChangeTime[NUM_KEYS] = {};

// ─── Vibration ────────────────────────────────────────────────────────────────

struct VibSeg { bool on; unsigned int ms; };
const int VIB_MAX = 6;
VibSeg  vibQueue[VIB_MAX];
int     vibCount = 0, vibIdx = 0;
unsigned long vibSegStart = 0;
bool    vibActive = false;

void startVibration(const VibSeg* p, int n) {
  if (n > VIB_MAX) n = VIB_MAX;
  for (int i = 0; i < n; i++) vibQueue[i] = p[i];
  vibCount = n; vibIdx = 0;
  vibSegStart = millis();
  vibActive = (n > 0);
  digitalWrite(VIBRATION_PIN, vibActive && p[0].on ? HIGH : LOW);
}

void updateVibration() {
  if (!vibActive) return;
  if (millis() - vibSegStart < vibQueue[vibIdx].ms) return;
  if (++vibIdx >= vibCount) {
    vibActive = false;
    digitalWrite(VIBRATION_PIN, LOW);
    return;
  }
  vibSegStart = millis();
  digitalWrite(VIBRATION_PIN, vibQueue[vibIdx].on ? HIGH : LOW);
}

// forward declarations for morse state reset
static void resetMorse();

void handleCmd(uint8_t cmd) {
  static const VibSeg success[] = {{true,80},{false,80},{true,80}};
  static const VibSeg error[]   = {{true,400}};
  static const VibSeg neutral[] = {{true,80}};
  if      (cmd == 0x01) startVibration(success, 3);
  else if (cmd == 0x02) startVibration(error,   1);
  else if (cmd == 0x03) startVibration(neutral, 1);
  else if (cmd == 0x10) { mode = 0; chordMask = 0; resetMorse(); }  // app → type mode
  else if (cmd == 0x11) { mode = 1; chordMask = 0; resetMorse(); }  // app → MCQ mode
  else if (cmd == 0x12) { mode = 2; chordMask = 0; resetMorse(); }  // app → morse mode
}

// ─── BLE NUS ──────────────────────────────────────────────────────────────────

#define NUS_SERVICE "6e400001-b5a3-f393-e0a9-e50e24dcca9e"
#define NUS_TX_UUID "6e400003-b5a3-f393-e0a9-e50e24dcca9e"  // device → browser (notify)
#define NUS_RX_UUID "6e400002-b5a3-f393-e0a9-e50e24dcca9e"  // browser → device (write)

BLECharacteristic* pTxChar = nullptr;
bool bleConnected = false;

class ServerCB : public BLEServerCallbacks {
  void onConnect(BLEServer*)      override { bleConnected = true; }
  void onDisconnect(BLEServer* s) override {
    bleConnected = false;
    BLEDevice::startAdvertising();
  }
};

class RxCB : public BLECharacteristicCallbacks {
  void onWrite(BLECharacteristic* c) override {
    String v = c->getValue();
    for (int i = 0; i < v.length(); i++) handleCmd((uint8_t)v[i]);
  }
};

// ─── Output helpers ───────────────────────────────────────────────────────────

void sendBytes(const uint8_t* data, size_t len) {
  Serial.write(data, len);
  if (bleConnected && pTxChar) {
    pTxChar->setValue(const_cast<uint8_t*>(data), len);
    pTxChar->notify();
  }
}

void sendStr(const char* s) { sendBytes((const uint8_t*)s, strlen(s)); }
void sendByte(uint8_t b)    { sendBytes(&b, 1); }

// Emit D:XXXXXX\n — 6 binary digits, digit i = dot (i+1), left to right
// Bit (i) of mask = dot (i+1)
void emitDotPattern(uint8_t mask) {
  char buf[10];
  buf[0] = 'D'; buf[1] = ':';
  for (int i = 0; i < 6; i++) buf[2 + i] = '0' + ((mask >> i) & 1);
  buf[8] = '\n'; buf[9] = '\0';
  sendStr(buf);
}

// ─── Morse decode table (A–Z) ─────────────────────────────────────────────────

static const char* MORSE_PATTERNS[26] = {
  ".-",   // A
  "-...", // B
  "-.-.", // C
  "-..",  // D
  ".",    // E
  "..-.", // F
  "--.",  // G
  "....", // H
  "..",   // I
  ".---", // J
  "-.-",  // K
  ".-..", // L
  "--",   // M
  "-.",   // N
  "---",  // O
  ".--.", // P
  "--.-", // Q
  ".-.",  // R
  "...",  // S
  "-",    // T
  "..-",  // U
  "...-", // V
  ".--",  // W
  "-..-", // X
  "-.--", // Y
  "--..", // Z
};

static char decodeMorse(const char* code) {
  for (int i = 0; i < 26; i++) {
    if (strcmp(MORSE_PATTERNS[i], code) == 0) return 'a' + i;
  }
  return 0;
}

// ─── App state ────────────────────────────────────────────────────────────────

uint8_t  mode      = 0;  // 0 = type, 1 = MCQ, 2 = morse
uint8_t  chordMask = 0;  // dots accumulated since last Enter (type mode)

unsigned long lastSpaceAt = 0;  // for double-tap detection

// Morse mode state
char          morseBuf[8]   = "";
int           morseBufLen   = 0;
unsigned long dot1DownAt    = 0;
bool          dot1Held      = false;
unsigned long lastMorseUpAt = 0;

static void resetMorse() {
  morseBufLen   = 0;
  morseBuf[0]   = '\0';
  dot1Held      = false;
  lastMorseUpAt = 0;
  dot1DownAt    = 0;
}

void commitChord() {
  if (chordMask == 0) return;
  emitDotPattern(chordMask);
  chordMask = 0;
}

// Called on every debounced key-state change
void onKeyChange(int idx, bool isDown) {

  if (idx >= 0 && idx <= 5) {
    // Dot key (0 = dot1, …, 5 = dot6)
    uint8_t bit = 1u << idx;

    if (mode == 0) {
      // Type mode: accumulate dots on press; Enter (below) commits
      if (isDown) chordMask |= bit;
    } else if (mode == 1) {
      // MCQ mode: fire on key-up so the user can feel the press before it registers
      if (!isDown) emitDotPattern(bit);
    } else {
      // Morse mode: dot 1 only; measure press duration
      if (idx == 0) {
        if (isDown) {
          dot1DownAt    = millis();
          dot1Held      = true;
          lastMorseUpAt = 0;  // cancel any pending decode timer
        } else {
          unsigned long held = millis() - dot1DownAt;
          dot1Held = false;
          if (morseBufLen < 7) {
            morseBuf[morseBufLen++] = (held < 300) ? '.' : '-';
            morseBuf[morseBufLen]   = '\0';
          }
          lastMorseUpAt = millis();
        }
      }
    }

  } else if (idx == 6) {
    // Enter — commit chord in type mode, emit newline otherwise
    if (isDown) {
      if (mode == 0 && chordMask != 0) commitChord();
      else sendByte('\n');
    }

  } else if (idx == 7) {
    // Space — single tap = space, double-tap within 400 ms = backspace
    if (isDown) {
      unsigned long now = millis();
      if (lastSpaceAt != 0 && now - lastSpaceAt < 400UL) {
        sendByte(0x08);     // backspace
        lastSpaceAt = 0;
      } else {
        sendByte(' ');
        lastSpaceAt = now;
      }
    }

  } else if (idx == 8) {
    // Mode key — cycle 0 → 1 → 2 → 0 on press
    if (isDown) {
      chordMask = 0;
      resetMorse();

      mode = (mode + 1) % 3;
      char buf[6];
      snprintf(buf, sizeof(buf), "M:%d\n", mode);
      sendStr(buf);

      // Vibration: 1 pulse = type, 2 pulses = MCQ, 3 pulses = morse
      if (mode == 0) {
        static const VibSeg p[] = {{true,80}};
        startVibration(p, 1);
      } else if (mode == 1) {
        static const VibSeg p[] = {{true,80},{false,80},{true,80}};
        startVibration(p, 3);
      } else {
        static const VibSeg p[] = {{true,80},{false,80},{true,80},{false,80},{true,80}};
        startVibration(p, 5);
      }
    }
  }
}

// ─── Setup & loop ─────────────────────────────────────────────────────────────

void setup() {
  Serial.begin(115200);

  for (int i = 0; i < NUM_KEYS; i++) pinMode(KEY_PINS[i], INPUT_PULLUP);
  pinMode(VIBRATION_PIN, OUTPUT);
  digitalWrite(VIBRATION_PIN, LOW);

  // BLE
  BLEDevice::init("BrailleKeys");
  BLEServer* pServer = BLEDevice::createServer();
  pServer->setCallbacks(new ServerCB());

  BLEService* pService = pServer->createService(NUS_SERVICE);

  pTxChar = pService->createCharacteristic(NUS_TX_UUID, BLECharacteristic::PROPERTY_NOTIFY);
  pTxChar->addDescriptor(new BLE2902());

  BLECharacteristic* pRxChar = pService->createCharacteristic(
    NUS_RX_UUID,
    BLECharacteristic::PROPERTY_WRITE | BLECharacteristic::PROPERTY_WRITE_NR);
  pRxChar->setCallbacks(new RxCB());

  pService->start();

  BLEAdvertising* pAd = BLEDevice::getAdvertising();
  pAd->addServiceUUID(NUS_SERVICE);
  pAd->setScanResponse(true);
  BLEDevice::startAdvertising();

  // Startup buzz
  static const VibSeg startup[] = {{true,200}};
  startVibration(startup, 1);
}

void loop() {
  unsigned long now = millis();

  // Debounce all keys; fire onKeyChange on confirmed transitions
  for (int i = 0; i < NUM_KEYS; i++) {
    bool raw = (digitalRead(KEY_PINS[i]) == LOW);
    if (raw != lastRawState[i]) {
      lastRawState[i]    = raw;
      lastChangeTime[i]  = now;
    }
    if (raw != debouncedState[i] && now - lastChangeTime[i] >= DEBOUNCE_MS) {
      debouncedState[i] = raw;
      onKeyChange(i, raw);
    }
  }

  // Morse mode: decode accumulated pattern after 700 ms of silence
  if (mode == 2 && !dot1Held && lastMorseUpAt != 0 && morseBufLen > 0) {
    if (now - lastMorseUpAt >= 700UL) {
      char ch = decodeMorse(morseBuf);
      if (ch) sendByte((uint8_t)ch);
      morseBufLen   = 0;
      morseBuf[0]   = '\0';
      lastMorseUpAt = 0;
    }
  }

  // Vibration commands from Serial host
  while (Serial.available()) handleCmd((uint8_t)Serial.read());

  updateVibration();
  delay(5);
}
