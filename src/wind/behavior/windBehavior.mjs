const moves = ["cloud", "breeze", "look", "resting", "travel", "whirl", "wave"];

export const idlePauses = { min: 6200, range: 5200 };

export function nextWindMove(previous, random = Math.random) {
  if (!previous) return "cloud";
  const choices = moves.filter((move) => move !== previous);
  return choices[Math.min(choices.length - 1, Math.floor(random() * choices.length))];
}

export function windActivity({ enabled, visible, reduced, engaged, reacting, ambient }) {
  if (!enabled) return "off";
  if (engaged) return "engaged";
  if (reacting) return "reacting";
  return visible && !reduced ? ambient : "idle";
}

const outline = "M78 160C57 157 33 146 17 129C35 133 59 129 77 121C62 116 49 105 42 90C57 98 75 99 91 86C111 67 133 57 156 60C167 39 194 31 215 36C203 45 198 57 199 66C225 57 251 69 262 90C270 105 268 113 283 121C300 130 308 147 304 165C299 189 280 202 250 201C229 214 187 219 156 207C119 217 84 205 77 184C74 175 74 167 78 160Z";
const rounded = "M68 165C49 165 27 151 24 134C34 126 52 132 64 120C53 113 49 101 53 89C60 83 75 97 91 85C106 70 126 65 152 67C162 50 185 47 205 52C204 57 198 63 200 68C226 57 250 67 263 87C271 98 272 109 286 116C308 125 320 144 313 162C308 183 286 198 251 197C229 211 189 214 156 204C125 213 85 202 73 183C69 176 66 170 68 165Z";
const coordinates = /\d+(?:\.\d+)?/g;
const startingPoints = outline.match(coordinates).map(Number);
const targets = rounded.match(coordinates).map(Number);
const crestWeights = startingPoints.map((_, i) => {
  const index = i - i % 2;
  const nearTip = Math.max(0, 1 - Math.abs(startingPoints[index] - 204) / 57);
  const nearTop = Math.max(0, 1 - (startingPoints[index + 1] - 31) / 51);
  return nearTip * nearTop * (i % 2 === 0 ? .43 : -1);
});

export const windSilhouette = outline;
const bend = (amount) => Math.max(0, Math.min(1, amount));
const liftLimit = (crest) => Math.max(-18, Math.min(18, crest));
const pointAt = (index, t, lift) => startingPoints[index] + (targets[index] - startingPoints[index]) * t + lift * crestWeights[index];

export function windHatAnchor(amount = 0, crest = 0) {
  // Sample the upper lobe of the cubic used by the outline.
  const t = bend(amount);
  const lift = liftLimit(crest);
  const u = .39;
  const v = 1 - u;
  const sample = (axis) => [30, 32, 34, 36].map((point) => pointAt(point + axis, t, lift))
    .reduce((sum, point, index) => sum + point * [v ** 3, 3 * v * v * u, 3 * v * u * u, u ** 3][index], 0);
  return { x: sample(0), y: sample(1) + 2 };
}

export function windContour(amount, crest = 0) {
  let index = 0;
  const t = bend(amount);
  const lift = liftLimit(crest);
  return outline.replace(coordinates, () => {
    const point = pointAt(index++, t, lift);
    return String(Math.round(point * 100) / 100);
  });
}
