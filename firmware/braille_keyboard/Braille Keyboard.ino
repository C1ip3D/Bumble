/*
 * Braille Keyboard Firmware for ESP32
 * 8-key chord input (6-dot braille cell + 2 function keys)
 * -> BLE GATT notifications + vibration feedback
 *
 * Key layout (2x4 grid, matches braille cell plus a function row):
 *   PIN 32 (dot 1)   PIN 14 (dot 4)
 *   PIN 13 (dot 2)   PIN 27 (dot 5)
 *   PIN 33 (dot 3)   PIN 26 (dot 6)
 *   PIN 16 (FN-L)    PIN 17 (FN-R)
 *
 * Function keys (released as a chord, same as the dot keys):
 *   FN-L alone    -> space
 *   FN-R alone    -> backspace
 *   FN-L + FN-R   -> enter
 *
 * Vibration motor: PIN 25
 *
 * BLE protocol (2-byte notifications to the companion app):
 *   {0xFF, dots}   raw dot bitmask of the chord just typed
 *   {ascii, 0x00}  translated character ('a'-'z', ' ', '\n', 0x08 backspace)
 * The app announces the letter via TTS. Writing a single ascii letter TO the
 * characteristic plays that letter's dot pattern on the motor (teach mode).
 *
 * Note: GPIO 12 and 15 are ESP32 strapping pins and were deliberately avoided;
 * GPIO 34-39 lack internal pullups and must not be used for the buttons.
 */

#include <BLEDevice.h>
#include <BLEServer.h>
#include <BLEUtils.h>
#include <BLE2902.h>

const int NUM_KEYS = 8;
// dots 1-6, then FN-L, FN-R (adjust to your wiring)
const int KEY_PINS[NUM_KEYS] = {32, 13, 33, 14, 27, 26, 16, 17};
const int VIBRATION_PIN = 25;

// BLE UUIDs (custom service for braille input)
#define SERVICE_UUID        "4fafc201-1fb5-459e-8fcc-c5c9c331914b"
#define CHARACTERISTIC_UUID "beb5483e-36e1-4688-b7f5-ea07361b26a8"

BLEServer* pServer = nullptr;
BLECharacteristic* pCharacteristic = nullptr;
bool deviceConnected = false;

// Chord state. Bits 0-5 = dots 1-6, bit 6 = FN-L, bit 7 = FN-R.
// Dots accumulate while keys are held, so the chord survives staggered
// releases (pressing 1+2 and lifting them one at a time still yields 'b').
uint8_t chordDots = 0;
bool anyKeyPressed = false;
bool waitingForChordEnd = false;
unsigned long lastReleaseTime = 0;
const unsigned long DEBOUNCE_MS = 20;
const unsigned long CHORD_RELEASE_DELAY = 80; // ms after last release to finalize

// Per-key debounce state
bool debouncedState[NUM_KEYS] = {false};
bool lastRawState[NUM_KEYS] = {false};
unsigned long lastChangeTime[NUM_KEYS] = {0};

// Standard braille alphabet (Grade 1), dot bitmask -> character
struct BrailleEntry {
  uint8_t dots;
  char ch;
};

const BrailleEntry BRAILLE_TABLE[] = {
  {0b000001, 'a'}, // dot 1
  {0b000011, 'b'}, // dots 1,2
  {0b001001, 'c'}, // dots 1,4
  {0b011001, 'd'}, // dots 1,4,5
  {0b010001, 'e'}, // dots 1,5
  {0b001011, 'f'}, // dots 1,2,4
  {0b011011, 'g'}, // dots 1,2,4,5
  {0b010011, 'h'}, // dots 1,2,5
  {0b001010, 'i'}, // dots 2,4
  {0b011010, 'j'}, // dots 2,4,5
  {0b000101, 'k'}, // dots 1,3
  {0b000111, 'l'}, // dots 1,2,3
  {0b001101, 'm'}, // dots 1,3,4
  {0b011101, 'n'}, // dots 1,3,4,5
  {0b010101, 'o'}, // dots 1,3,5
  {0b001111, 'p'}, // dots 1,2,3,4
  {0b011111, 'q'}, // dots 1,2,3,4,5
  {0b010111, 'r'}, // dots 1,2,3,5
  {0b001110, 's'}, // dots 2,3,4
  {0b011110, 't'}, // dots 2,3,4,5
  {0b100101, 'u'}, // dots 1,3,6
  {0b100111, 'v'}, // dots 1,2,3,6
  {0b111010, 'w'}, // dots 2,4,5,6
  {0b101101, 'x'}, // dots 1,3,4,6
  {0b111101, 'y'}, // dots 1,3,4,5,6
  {0b110101, 'z'}, // dots 1,3,5,6
  {0b000000, 0},   // terminator
};

char lookupBraille(uint8_t dots) {
  for (int i = 0; BRAILLE_TABLE[i].ch != 0; i++) {
    if (BRAILLE_TABLE[i].dots == dots) return BRAILLE_TABLE[i].ch;
  }
  return 0;
}

uint8_t lookupDots(char ch) {
  for (int i = 0; BRAILLE_TABLE[i].ch != 0; i++) {
    if (BRAILLE_TABLE[i].ch == ch) return BRAILLE_TABLE[i].dots;
  }
  return 0;
}

// ---------------------------------------------------------------------------
// Non-blocking vibration. Patterns play from loop() via updateVibration(),
// so key scanning never stalls while the motor is running.
// ---------------------------------------------------------------------------

struct VibSeg {
  bool on;
  unsigned int ms;
};

const int VIB_MAX_SEGMENTS = 16;
VibSeg vibQueue[VIB_MAX_SEGMENTS];
int vibCount = 0;
int vibIndex = 0;
unsigned long vibSegmentStart = 0;
bool vibActive = false;

void startVibration(const VibSeg* pattern, int len) {
  if (len > VIB_MAX_SEGMENTS) len = VIB_MAX_SEGMENTS;
  for (int i = 0; i < len; i++) vibQueue[i] = pattern[i];
  vibCount = len;
  vibIndex = 0;
  vibSegmentStart = millis();
  vibActive = (len > 0);
  digitalWrite(VIBRATION_PIN, vibActive && vibQueue[0].on ? HIGH : LOW);
}

void updateVibration() {
  if (!vibActive) return;
  if (millis() - vibSegmentStart < vibQueue[vibIndex].ms) return;
  vibIndex++;
  if (vibIndex >= vibCount) {
    vibActive = false;
    digitalWrite(VIBRATION_PIN, LOW);
    return;
  }
  vibSegmentStart = millis();
  digitalWrite(VIBRATION_PIN, vibQueue[vibIndex].on ? HIGH : LOW);
}

void vibrateSuccess() {
  // Two short pulses
  static const VibSeg p[] = {{true, 80}, {false, 80}, {true, 80}};
  startVibration(p, 3);
}

void vibrateFunction() {
  // One short pulse for space/enter/backspace
  static const VibSeg p[] = {{true, 80}};
  startVibration(p, 1);
}

void vibrateError() {
  // One long pulse
  static const VibSeg p[] = {{true, 400}};
  startVibration(p, 1);
}

void vibrateTeach(uint8_t dots) {
  // Buzz each active dot in sequence (dots 1-6), gap for missing dots
  VibSeg p[12];
  int n = 0;
  for (int i = 0; i < 6; i++) {
    if (dots & (1 << i)) {
      p[n++] = {true, 150};
      p[n++] = {false, 150};
    } else {
      p[n++] = {false, 300};
    }
  }
  startVibration(p, n);
}

// ---------------------------------------------------------------------------
// BLE
// ---------------------------------------------------------------------------

class ServerCallbacks : public BLEServerCallbacks {
  void onConnect(BLEServer* pServer) override { deviceConnected = true; }
  void onDisconnect(BLEServer* pServer) override {
    deviceConnected = false;
    BLEDevice::startAdvertising();
  }
};

class CharCallbacks : public BLECharacteristicCallbacks {
  // Teach mode: app writes a letter, device buzzes its dot pattern
  void onWrite(BLECharacteristic* c) override {
    if (c->getLength() < 1) return;
    char ch = tolower((char)c->getData()[0]);
    uint8_t dots = lookupDots(ch);
    if (dots) vibrateTeach(dots);
  }
};

void sendBLEChar(char c) {
  if (!deviceConnected) return;
  uint8_t payload[2] = {(uint8_t)c, 0};
  pCharacteristic->setValue(payload, 2);
  pCharacteristic->notify();
}

void sendBLEDots(uint8_t dots) {
  // Raw dot bitmask prefixed with 0xFF so the app can distinguish from ascii
  if (!deviceConnected) return;
  uint8_t payload[2] = {0xFF, dots};
  pCharacteristic->setValue(payload, 2);
  pCharacteristic->notify();
}

void setupBLE() {
  BLEDevice::init("BrailleKeys");
  pServer = BLEDevice::createServer();
  pServer->setCallbacks(new ServerCallbacks());

  BLEService* pService = pServer->createService(SERVICE_UUID);
  pCharacteristic = pService->createCharacteristic(
    CHARACTERISTIC_UUID,
    BLECharacteristic::PROPERTY_READ |
    BLECharacteristic::PROPERTY_WRITE |
    BLECharacteristic::PROPERTY_NOTIFY
  );
  pCharacteristic->addDescriptor(new BLE2902());
  pCharacteristic->setCallbacks(new CharCallbacks());
  pService->start();

  BLEAdvertising* pAdvertising = BLEDevice::getAdvertising();
  pAdvertising->addServiceUUID(SERVICE_UUID);
  pAdvertising->setScanResponse(true);
  BLEDevice::startAdvertising();
}

// ---------------------------------------------------------------------------
// Chord handling
// ---------------------------------------------------------------------------

void handleChord(uint8_t chord) {
  uint8_t dots = chord & 0x3F;
  uint8_t fn = chord >> 6;

  if (fn != 0) {
    if (dots != 0) {
      // Mixing dot keys with function keys is not a valid chord
      vibrateError();
      return;
    }
    char ch = (fn == 0b01) ? ' ' : (fn == 0b10) ? 0x08 : '\n';
    Serial.printf("Function chord: 0x%02X -> 0x%02X\n", fn, ch);
    sendBLEChar(ch);
    vibrateFunction();
    return;
  }

  if (dots == 0) return;

  char ch = lookupBraille(dots);
  Serial.printf("Chord: 0x%02X -> '%c'\n", dots, ch ? ch : '?');
  sendBLEDots(dots);
  if (ch) {
    sendBLEChar(ch);
    vibrateSuccess();
  } else {
    vibrateError();
  }
}

// ---------------------------------------------------------------------------

void setup() {
  Serial.begin(115200);

  for (int i = 0; i < NUM_KEYS; i++) {
    pinMode(KEY_PINS[i], INPUT_PULLUP);
  }
  pinMode(VIBRATION_PIN, OUTPUT);
  digitalWrite(VIBRATION_PIN, LOW);

  setupBLE();

  // Startup pulse
  static const VibSeg startupPulse[] = {{true, 200}};
  startVibration(startupPulse, 1);
  Serial.println("BrailleKeys ready");
}

void loop() {
  unsigned long now = millis();
  bool anyDown = false;

  for (int i = 0; i < NUM_KEYS; i++) {
    bool raw = (digitalRead(KEY_PINS[i]) == LOW); // active low (pullup)
    if (raw != lastRawState[i]) {
      lastRawState[i] = raw;
      lastChangeTime[i] = now;
    }
    if (raw != debouncedState[i] && (now - lastChangeTime[i] >= DEBOUNCE_MS)) {
      debouncedState[i] = raw;
      if (raw) {
        chordDots |= (1 << i);
        anyKeyPressed = true;
        waitingForChordEnd = false;
      }
    }
    if (debouncedState[i]) anyDown = true;
  }

  // All keys released after a chord: arm the finalize timer
  if (anyKeyPressed && !anyDown && !waitingForChordEnd) {
    waitingForChordEnd = true;
    lastReleaseTime = now;
  }

  // After release delay, finalize chord
  if (waitingForChordEnd && (now - lastReleaseTime > CHORD_RELEASE_DELAY)) {
    waitingForChordEnd = false;
    anyKeyPressed = false;
    uint8_t chord = chordDots;
    chordDots = 0;
    handleChord(chord);
  }

  updateVibration();
  delay(5);
}
