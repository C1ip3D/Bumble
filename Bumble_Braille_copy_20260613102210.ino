const int NUM_DOTS = 6;
const int dotPins[NUM_DOTS] = {23, 22, 21, 19, 18, 5};  // dots 1-6
const int ENTER_PIN = 26;
const int SPACE_PIN = 27;
const int MODE_PIN  = 14;
const int VIB_PIN   = 25;

const unsigned long GLITCH_MS     = 25;   // pin must stay LOW this long
const unsigned long DOUBLE_TAP_MS = 500;
const unsigned long MODE_TAP_MS   = 500;

uint8_t pattern = 0;  // bit 0 = dot 1 ... bit 5 = dot 6

String typed = "";
const int MAX_BUF = 100;

// Glitch-filter state per input
unsigned long dotLowSince[NUM_DOTS] = {0};
bool dotConfirmed[NUM_DOTS] = {false};
unsigned long enterLowSince = 0;  bool enterConfirmed = false;
unsigned long spaceLowSince = 0;  bool spaceConfirmed = false;
unsigned long modeLowSince  = 0;  bool modeConfirmed  = false;

bool spacePending = false;
unsigned long spacePendingSince = 0;

unsigned long lastEnterPress = 0;   // for double-tap newline

enum Mode { ALPHA, NUMBER, PUNCT };
Mode mode = ALPHA;
int modeTaps = 0;
unsigned long lastModeTap = 0;

// ---- Vibration pulse engine (non-blocking) ----
int vibPulses = 0;
bool vibOn = false;
unsigned long vibNext = 0;
unsigned int vibOnMs = 250;
const unsigned int VIB_GAP_MS = 150;

void startBuzz(int pulses, unsigned int onMs) {
  vibPulses = pulses;
  vibOnMs = onMs;
  vibOn = false;
  vibNext = millis();
}

void serviceBuzz(unsigned long now) {
  if (!vibOn && vibPulses == 0) return;
  if (now < vibNext) return;
  if (!vibOn && vibPulses > 0) {
    digitalWrite(VIB_PIN, HIGH);
    vibOn = true;
    vibPulses--;
    vibNext = now + vibOnMs;
  } else if (vibOn) {
    digitalWrite(VIB_PIN, LOW);
    vibOn = false;
    vibNext = now + VIB_GAP_MS;
  }
}

// Returns true exactly once per real (sustained) press of a pin
bool confirmedPress(int pin, unsigned long now,
                    unsigned long &lowSince, bool &confirmed) {
  if (digitalRead(pin) == LOW) {
    if (lowSince == 0) lowSince = now;
    if (!confirmed && now - lowSince >= GLITCH_MS) {
      confirmed = true;
      return true;                  // one event per press
    }
  } else {
    lowSince = 0;
    confirmed = false;
  }
  return false;
}
// -----------------------------------------------

char alphaLookup(uint8_t p) {
  switch (p) {
    case 0b000001: return 'A';
    case 0b000011: return 'B';
    case 0b001001: return 'C';
    case 0b011001: return 'D';
    case 0b010001: return 'E';
    case 0b001011: return 'F';
    case 0b011011: return 'G';
    case 0b010011: return 'H';
    case 0b001010: return 'I';
    case 0b011010: return 'J';
    case 0b000101: return 'K';
    case 0b000111: return 'L';
    case 0b001101: return 'M';
    case 0b011101: return 'N';
    case 0b010101: return 'O';
    case 0b001111: return 'P';
    case 0b011111: return 'Q';
    case 0b010111: return 'R';
    case 0b001110: return 'S';
    case 0b011110: return 'T';
    case 0b100101: return 'U';
    case 0b100111: return 'V';
    case 0b111010: return 'W';
    case 0b101101: return 'X';
    case 0b111101: return 'Y';
    case 0b110101: return 'Z';
    default:       return 0;
  }
}

char numberLookup(uint8_t p) {
  switch (p) {
    case 0b000001: return '1';
    case 0b000011: return '2';
    case 0b001001: return '3';
    case 0b011001: return '4';
    case 0b010001: return '5';
    case 0b001011: return '6';
    case 0b011011: return '7';
    case 0b010011: return '8';
    case 0b001010: return '9';
    case 0b011010: return '0';
    default:       return 0;
  }
}

char punctLookup(uint8_t p) {
  switch (p) {
    case 0b000010: return ',';   // 2
    case 0b000110: return ';';   // 2,3
    case 0b010010: return ':';   // 2,5
    case 0b110010: return '.';   // 2,5,6
    case 0b010110: return '!';   // 2,3,5
    case 0b100110: return '?';   // 2,3,6
    case 0b000100: return '\'';  // 3
    case 0b100100: return '-';   // 3,6
    case 0b110100: return '"';   // 3,5,6
    default:       return 0;
  }
}

char decode(uint8_t p) {
  switch (mode) {
    case NUMBER: return numberLookup(p);
    case PUNCT:  return punctLookup(p);
    default:     return alphaLookup(p);
  }
}

void emit(char c) {
  Serial.print(c);
  typed += c;
  if (typed.length() > MAX_BUF) typed.remove(0, 1);
  startBuzz(1, 250);
}

void announceMode() {
  Serial.println();
  if (mode == ALPHA)       Serial.println("[ABC]");
  else if (mode == NUMBER) Serial.println("[123]");
  else                     Serial.println("[.?!]");
  Serial.print(typed);
  startBuzz(1, 450);
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < NUM_DOTS; i++) {
    pinMode(dotPins[i], INPUT_PULLUP);
  }
  pinMode(ENTER_PIN, INPUT_PULLUP);
  pinMode(SPACE_PIN, INPUT_PULLUP);
  pinMode(MODE_PIN,  INPUT_PULLUP);
  pinMode(VIB_PIN,   OUTPUT);
  digitalWrite(VIB_PIN, LOW);

  // Boot self-test buzz
  digitalWrite(VIB_PIN, HIGH);
  delay(300);
  digitalWrite(VIB_PIN, LOW);

  Serial.println("FW v8 - glitch filter on all keys");
}

void loop() {
  unsigned long now = millis();

  serviceBuzz(now);

  // Dot keys: latch on confirmed press
  for (int i = 0; i < NUM_DOTS; i++) {
    if (confirmedPress(dotPins[i], now, dotLowSince[i], dotConfirmed[i])) {
      pattern |= (1 << i);
    }
  }

  // Enter: decode pattern; double-tap with no pattern = newline
  if (confirmedPress(ENTER_PIN, now, enterLowSince, enterConfirmed)) {
    if (pattern != 0) {
      char c = decode(pattern);
      if (c != 0) emit(c);            // recognized: print + 1 buzz
      else        startBuzz(2, 200);  // unrecognized: 2 buzzes, no print
      pattern = 0;
    } else if (now - lastEnterPress <= DOUBLE_TAP_MS) {
      emit('\n');                     // double-tap Enter -> newline
    }
    lastEnterPress = now;
  }

  // Space/Delete: single tap = space, double tap = delete last char
  if (confirmedPress(SPACE_PIN, now, spaceLowSince, spaceConfirmed)) {
    if (spacePending && now - spacePendingSince <= DOUBLE_TAP_MS) {
      spacePending = false;
      if (typed.length() > 0) {
        typed.remove(typed.length() - 1);
        Serial.println();
        Serial.print(typed);
        startBuzz(1, 250);
      }
      pattern = 0;
    } else {
      spacePending = true;
      spacePendingSince = now;
    }
  }

  if (spacePending && now - spacePendingSince > DOUBLE_TAP_MS) {
    emit(' ');
    pattern = 0;
    spacePending = false;
  }

  // Mode key: 1 tap = ABC, 2 taps = 123, 3 taps = punctuation
  if (confirmedPress(MODE_PIN, now, modeLowSince, modeConfirmed)) {
    modeTaps++;
    lastModeTap = now;
    if (modeTaps >= 3) {
      mode = PUNCT;
      modeTaps = 0;
      announceMode();
    }
  }

  if (modeTaps > 0 && now - lastModeTap > MODE_TAP_MS) {
    mode = (modeTaps == 1) ? ALPHA : NUMBER;
    modeTaps = 0;
    announceMode();
  }
}