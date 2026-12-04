/* Voice command parsing (English, Hinglish and Hindi). */
const { parseVoice } = require("@/components/customizer/voice-control");
const cases = [
  ["lights on", "lightsOn"], ["batti jalao", "lightsOn"], ["लाइट बंद करो", "lightsOff"], ["headlight off", "lightsOff"],
  ["darwaza kholo", "doorsOpen"], ["दरवाज़ा बंद करो", "doorsClose"], ["open the doors", "doorsOpen"],
  ["autopilot chalu karo", "autoOn"], ["ऑटोपायलट बंद", "autoOff"], ["start drive", "startDrive"], ["gaadi chalao", "startDrive"], ["drive band karo", "stopDrive"],
  ["reverse", "gearR"], ["peeche chalo", "gearR"], ["park", "gearP"], ["baya indicator", "leftInd"], ["दायाँ इंडिकेटर", "rightInd"],
  ["track par chalo", "routeTrack"], ["शहर", "routeCity"], ["barish band", "rainOff"], ["बारिश", "rainOn"], ["change camera", "camera"],
];
for (const [text, want] of cases) test(`"${text}" → ${want}`, () => { const got = parseVoice(text); expect(got === want, `got ${got}`); });
test("Unrelated speech does nothing", () => { expect(parseVoice("what a lovely day") === null); });
