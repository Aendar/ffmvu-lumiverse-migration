// FFMVU snapshot fix 0.15.0, built from tools/snapshot-fix/cli.mjs. Do not edit.

// tools/snapshot-fix/cli.mjs
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { webcrypto } from "node:crypto";

// dist/src/shared/domain/value-utils.js
function clone(value) {
  if (typeof structuredClone === "function")
    return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
}
function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
function asRecord(value) {
  return isRecord(value) ? value : {};
}
function asArray(value) {
  return Array.isArray(value) ? value : [];
}
function text(value) {
  return value === null || value === void 0 ? "" : String(value);
}
function lower(value) {
  return text(value).trim().toLowerCase();
}
function clamp(value, min, max) {
  return Math.max(min, Math.min(max, Number(value) || 0));
}
function tupleValue(value) {
  return Array.isArray(value) ? value[0] : value;
}
function uniqueStrings(values) {
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  for (const value of asArray(values)) {
    if (typeof value !== "string" || !value.trim() || seen.has(value))
      continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}
function isLabeledTuple(value) {
  return Array.isArray(value) && value.length >= 2 && typeof value[1] === "string";
}

// dist/src/shared/hashing.js
function canonicalStringify(value) {
  if (value === null || typeof value === "string" || typeof value === "boolean")
    return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value))
      throw new Error("Non-finite number is not canonical JSON");
    return JSON.stringify(value);
  }
  if (Array.isArray(value))
    return "[" + value.map(canonicalStringify).join(",") + "]";
  if (isRecord(value)) {
    const keys = Object.keys(value).sort();
    return "{" + keys.map((key) => JSON.stringify(key) + ":" + canonicalStringify(value[key])).join(",") + "}";
  }
  throw new Error("Non-JSON value cannot be canonicalized");
}
async function sha256Hex(value) {
  const bytes = typeof value === "string" ? new TextEncoder().encode(value) : value;
  const owned = new Uint8Array(bytes.byteLength);
  owned.set(bytes);
  const digest = await globalThis.crypto.subtle.digest("SHA-256", owned.buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function canonicalHash(value) {
  return sha256Hex(canonicalStringify(value));
}

// dist/src/shared/state-schema.js
var STATE_SCHEMA_VERSION = "FFMVU-1.9.0";
var LEGACY_REDUCER_VERSION = "FFMVU-1.5.8";
var LEGACY_PROJECTION_VERSION = "FFMVU-1.5.8";
var V160_REDUCER_VERSION = "FFMVU-1.6.0";
var V160_PROJECTION_VERSION = "FFMVU-1.6.0";
var V170_REDUCER_VERSION = "FFMVU-1.7.0";
var V170_PROJECTION_VERSION = "FFMVU-1.7.0";
var V180_REDUCER_VERSION = "FFMVU-1.8.0";
var V180_PROJECTION_VERSION = "FFMVU-1.8.0";
var CURRENT_REDUCER_VERSION = "FFMVU-1.9.0";
var CURRENT_PROJECTION_VERSION = "FFMVU-1.9.0";
var REQUIRED_WORLD_TUPLES = ["Date", "Time", "Location", "Weather"];
var REQUIRED_MAINCHAR_TUPLES = [
  "Name",
  "Age",
  "Gender",
  "Race",
  "Occupation",
  "Level",
  "Strength",
  "Agility",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma"
];

// dist/src/shared/domain/calendar.js
var DEFAULT_MONTHS = [
  ["\u044F\u043D\u0432\u0430\u0440\u044C", "\u044F\u043D\u0432\u0430\u0440\u044F", 31],
  ["\u0444\u0435\u0432\u0440\u0430\u043B\u044C", "\u0444\u0435\u0432\u0440\u0430\u043B\u044F", 28],
  ["\u043C\u0430\u0440\u0442", "\u043C\u0430\u0440\u0442\u0430", 31],
  ["\u0430\u043F\u0440\u0435\u043B\u044C", "\u0430\u043F\u0440\u0435\u043B\u044F", 30],
  ["\u043C\u0430\u0439", "\u043C\u0430\u044F", 31],
  ["\u0438\u044E\u043D\u044C", "\u0438\u044E\u043D\u044F", 30],
  ["\u0438\u044E\u043B\u044C", "\u0438\u044E\u043B\u044F", 31],
  ["\u0430\u0432\u0433\u0443\u0441\u0442", "\u0430\u0432\u0433\u0443\u0441\u0442\u0430", 31],
  ["\u0441\u0435\u043D\u0442\u044F\u0431\u0440\u044C", "\u0441\u0435\u043D\u0442\u044F\u0431\u0440\u044F", 30],
  ["\u043E\u043A\u0442\u044F\u0431\u0440\u044C", "\u043E\u043A\u0442\u044F\u0431\u0440\u044F", 31],
  ["\u043D\u043E\u044F\u0431\u0440\u044C", "\u043D\u043E\u044F\u0431\u0440\u044F", 30],
  ["\u0434\u0435\u043A\u0430\u0431\u0440\u044C", "\u0434\u0435\u043A\u0430\u0431\u0440\u044F", 31]
].map(([Name, Of, Days]) => ({ Name: String(Name), Of: String(Of), Days: Number(Days) }));
var DEFAULT_WEEKDAYS = ["\u043F\u043E\u043D\u0435\u0434\u0435\u043B\u044C\u043D\u0438\u043A", "\u0432\u0442\u043E\u0440\u043D\u0438\u043A", "\u0441\u0440\u0435\u0434\u0430", "\u0447\u0435\u0442\u0432\u0435\u0440\u0433", "\u043F\u044F\u0442\u043D\u0438\u0446\u0430", "\u0441\u0443\u0431\u0431\u043E\u0442\u0430", "\u0432\u043E\u0441\u043A\u0440\u0435\u0441\u0435\u043D\u044C\u0435"];
var DEFAULT_ERA = "\u0433\u043E\u0434";
var fold = (value) => value.toLowerCase().replace(/ё/g, "\u0435");
var escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
var intIn = (value, min, max) => {
  const number = Math.trunc(Number(value));
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
};
function normalizeMonths(value) {
  const months = asArray(value).map((raw) => {
    const month = asRecord(raw);
    const name = text(month.Name).trim();
    const of = text(month.Of).trim() || name;
    const days = intIn(month.Days, 1, 99);
    return name && days ? { Name: name, Of: of, Days: days } : null;
  }).filter((month) => month !== null);
  return months.length ? months : DEFAULT_MONTHS.map((month) => ({ ...month }));
}
function normalizeDate(value, calendar) {
  if (!isRecord(value))
    return void 0;
  const year = intIn(value.Year, -999999, 999999);
  const month = intIn(value.Month, 1, calendar.Months.length);
  if (year === null || month === null)
    return void 0;
  const day = intIn(value.Day, 1, calendar.Months[month - 1].Days);
  return day === null ? void 0 : { Year: year, Month: month, Day: day };
}
function normalizeCalendar(value) {
  const raw = asRecord(value);
  const months = normalizeMonths(raw.Months);
  const weekdays = asArray(raw.Weekdays).map((day) => text(day).trim()).filter(Boolean);
  const calendar = {
    Era: text(raw.Era).trim() || DEFAULT_ERA,
    Months: months,
    Weekdays: weekdays.length ? weekdays : [...DEFAULT_WEEKDAYS]
  };
  const anchor = normalizeDate(raw.Anchor, calendar);
  if (anchor) {
    const weekday = intIn(asRecord(raw.Anchor).Weekday, 0, calendar.Weekdays.length - 1) ?? 0;
    calendar.Anchor = { ...anchor, Weekday: weekday };
  }
  const today = normalizeDate(raw.Today, calendar);
  if (today)
    calendar.Today = today;
  return calendar;
}
function yearLength(calendar) {
  return calendar.Months.reduce((sum, month) => sum + month.Days, 0);
}
function dayNumber(calendar, date) {
  let days = date.Year * yearLength(calendar);
  for (let index = 0; index < date.Month - 1; index++)
    days += calendar.Months[index].Days;
  return days + date.Day - 1;
}
function dateFromDayNumber(calendar, value) {
  const length = yearLength(calendar);
  const year = Math.floor(value / length);
  let rest = value - year * length;
  let month = 0;
  while (month < calendar.Months.length - 1 && rest >= calendar.Months[month].Days) {
    rest -= calendar.Months[month].Days;
    month += 1;
  }
  return { Year: year, Month: month + 1, Day: rest + 1 };
}
function weekdayIndex(calendar, date) {
  const anchor = calendar.Anchor ?? { ...date, Weekday: 0 };
  const count = calendar.Weekdays.length;
  const shift = dayNumber(calendar, date) - dayNumber(calendar, anchor);
  return ((anchor.Weekday + shift) % count + count) % count;
}
function formatDate(calendar, date) {
  const month = calendar.Months[date.Month - 1];
  return date.Year + " " + calendar.Era + ", " + date.Day + " " + month.Of + ", " + calendar.Weekdays[weekdayIndex(calendar, date)];
}
function parseDate(calendar, raw, near) {
  const source = fold(raw);
  const forms = calendar.Months.flatMap((month2, index) => [month2.Of, month2.Name].map((form) => ({ form: fold(form), index }))).filter((item) => item.form).sort((a, b) => b.form.length - a.form.length);
  let found = null;
  for (const { form, index } of forms) {
    const match = new RegExp("(^|[^\\p{L}])(" + escapeRegex(form) + ")(?![\\p{L}])", "u").exec(source);
    if (match && (!found || match.index < found.start)) {
      found = { index, start: match.index + match[1].length, end: match.index + match[1].length + match[2].length };
    }
  }
  if (!found)
    return null;
  const before = /(\d{1,2})\s*$/.exec(source.slice(0, found.start));
  const after = /^\s*(\d{1,2})(?!\d)/.exec(source.slice(found.end));
  const dayMatch = before ?? after;
  if (!dayMatch)
    return null;
  const day = Number(dayMatch[1]);
  const month = found.index + 1;
  if (day < 1 || day > calendar.Months[found.index].Days)
    return null;
  const dayStart = before ? found.start - before[0].length + before[0].indexOf(before[1]) : found.end + after.index + after[0].indexOf(after[1]);
  let year = null;
  for (const match of source.matchAll(/\d+/g)) {
    if (match.index === dayStart)
      continue;
    year = Number(match[0]);
    break;
  }
  if (year === null) {
    year = near?.Year ?? calendar.Anchor?.Year ?? 1;
    if (near && dayNumber(calendar, { Year: year, Month: month, Day: day }) < dayNumber(calendar, near) - 1)
      year += 1;
  }
  return { Year: year, Month: month, Day: day };
}
function findEra(calendar, ...sources) {
  const months = new Set(calendar.Months.flatMap((month) => [fold(month.Of), fold(month.Name)]));
  for (const source of sources) {
    for (const match of source.matchAll(/\d+\s+([^,;\d]+)/g)) {
      const words = match[1].trim();
      const first = fold(words.split(/\s+/)[0] ?? "");
      if (!words || months.has(first) || calendar.Weekdays.some((day) => fold(day) === first))
        continue;
      return words;
    }
  }
  return "";
}
function parseClock(value) {
  const match = /(\d{1,2}):(\d{2})/.exec(text(value));
  if (!match)
    return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}
function formatClock(minutes) {
  const value = (Math.round(minutes) % 1440 + 1440) % 1440;
  return String(Math.floor(value / 60)).padStart(2, "0") + ":" + String(value % 60).padStart(2, "0");
}
function calendarRecord(calendar) {
  return JSON.parse(JSON.stringify(calendar));
}

// dist/src/shared/state-defaults.js
var LEGACY_DEFAULT_STATE = {
  World_Calc: { Factions: {}, Locations: {}, Ruins: {}, Events: {} },
  World: {
    Date: ["Day 1", "Date"],
    Time: ["08:00", "Time"],
    Location: ["Unspecified", "Location"],
    Weather: ["Clear", "Weather"]
  },
  Mainchar: {
    Name: ["{{user}}", "Name"],
    Image: ["", "Portrait"],
    Race: ["Human", "Race"],
    Age: ["18", "Age"],
    Gender: ["Unspecified", "Gender"],
    Occupation: ["Adventurer", "Occupation"],
    Level: [1, "Level"],
    Exp: [0, "Experience"],
    "Core-points": [0, "Unassigned Points"],
    Mental_state: ["Calm", "Mental State"],
    Strength: [5, "Strength"],
    Agility: [5, "Agility"],
    Constitution: [5, "Constitution"],
    Intelligence: [5, "Intelligence"],
    Wisdom: [5, "Wisdom"],
    Charisma: [5, "Charisma"],
    Hp_curr: [41, "Current HP"],
    Hp_max: [41, "Max HP"],
    Mp_curr: [28, "Current MP"],
    Mp_max: [28, "Max MP"],
    Sta_curr: [76, "Current Stamina"],
    Sta_max: [76, "Max Stamina"],
    Physical_attack: [12, "Physical Attack"],
    Physical_defense: [5, "Physical Defense"],
    Magic_attack: [12, "Magic Attack"],
    Magic_defense: [5, "Magic Defense"],
    Magic_assist: [10, "Magic Support"],
    Quests: {},
    Skills: {},
    Equipment: {},
    Inventory: {},
    Talents: {},
    Outfit: { Initialized: false, Worn: {}, Wardrobe: {} },
    Real_estate: { Estates: {}, Buildings: {}, Assets: {} },
    Buffs: {},
    Ailments: {},
    Starting_weapon_request: ["", "One-shot starting weapon preference"],
    Starting_weapon_status: ["none", "none | pending | fulfilled"]
  },
  Familiar: {},
  Narrative: {
    Version: "1.0",
    Turn: 0,
    NextNpcId: 1,
    NPCs: {},
    Relationships: {},
    GM_Notes: { Active: {}, Archive: {} },
    Chekhov: { Active: {}, Archive: {}, AuditEvery: 8, LastAuditTurn: 0 },
    WorldSim: { Threads: {}, Pressures: {}, Archive: {}, LastShift: "" },
    Scene: {
      Focus: "",
      LastBeat: "",
      OpenLoops: [],
      PresentNPCs: [],
      LocationKey: "",
      RelevantWorldKeys: [],
      Changed: true
    }
  },
  MVUStatMenu_DB_Ver: "FFMVU-1.5.8",
  GameStarted: false
};
function createV160Default() {
  const state = clone(LEGACY_DEFAULT_STATE);
  const mainchar = state.Mainchar;
  const narrative = state.Narrative;
  delete mainchar.Mental_state;
  mainchar.Conditions = {};
  delete narrative.Chekhov;
  state.MVUStatMenu_DB_Ver = V160_REDUCER_VERSION;
  return state;
}
var DEFAULT_STATE_V160 = createV160Default();
function createCurrentDefault() {
  const state = clone(DEFAULT_STATE_V160);
  const world = state.World;
  const mainchar = state.Mainchar;
  mainchar.Physiology = {
    Hunger: 0,
    Thirst: 0,
    Bladder: 0,
    Arousal: 0,
    LastPhysAt: { Date: String(world.Date[0] ?? ""), Time: String(world.Time[0] ?? "") }
  };
  mainchar.Outfit = {};
  delete mainchar.Talents;
  delete mainchar.Ailments;
  const narrative = state.Narrative;
  delete narrative.WorldSim;
  narrative.Scene = { Focus: {} };
  delete state.World_Calc.Ruins;
  world.Calendar = { Era: "\u0433\u043E\u0434", Months: DEFAULT_MONTHS.map((month) => ({ ...month })), Weekdays: [...DEFAULT_WEEKDAYS] };
  state.MVUStatMenu_DB_Ver = STATE_SCHEMA_VERSION;
  return state;
}
var DEFAULT_STATE = createCurrentDefault();
function createDefaultState() {
  return clone(DEFAULT_STATE);
}
function createLegacyDefaultState() {
  return clone(LEGACY_DEFAULT_STATE);
}

// dist/src/shared/json-pointer.js
function pointerParts(pathValue) {
  if (pathValue === "")
    return [];
  if (typeof pathValue !== "string" || !pathValue.startsWith("/"))
    throw new Error("Invalid JSON Pointer: " + text(pathValue));
  return pathValue.slice(1).split("/").map((part) => {
    const decoded = part.replace(/~1/g, "/").replace(/~0/g, "~");
    if (["__proto__", "prototype", "constructor"].includes(decoded))
      throw new Error("Unsafe JSON Pointer segment");
    return decoded;
  });
}
function pointerParent(root, pathValue) {
  const parts = pointerParts(pathValue);
  if (!parts.length)
    return { root: true, parent: null, key: "" };
  let parent = root;
  for (const part of parts.slice(0, -1)) {
    if (Array.isArray(parent)) {
      const index = Number(part);
      if (!Number.isInteger(index) || index < 0 || index >= parent.length)
        throw new Error("Missing array path: " + pathValue);
      parent = parent[index];
    } else {
      if (!isRecord(parent) || !Object.prototype.hasOwnProperty.call(parent, part))
        throw new Error("Missing object path: " + pathValue);
      parent = parent[part];
    }
  }
  return { root: false, parent, key: parts.at(-1) ?? "" };
}
function pointerGet(root, pathValue) {
  const parts = pointerParts(pathValue);
  let value = root;
  for (const part of parts) {
    if (Array.isArray(value)) {
      const index = Number(part);
      if (!Number.isInteger(index) || index < 0 || index >= value.length)
        throw new Error("Missing array path: " + pathValue);
      value = value[index];
    } else {
      if (!isRecord(value) || !Object.prototype.hasOwnProperty.call(value, part))
        throw new Error("Missing object path: " + pathValue);
      value = value[part];
    }
  }
  return value;
}
function pointerAdd(root, pathValue, value) {
  const target = pointerParent(root, pathValue);
  if (target.root)
    return clone(value);
  if (Array.isArray(target.parent)) {
    if (target.key === "-")
      target.parent.push(clone(value));
    else {
      const index = Number(target.key);
      if (!Number.isInteger(index) || index < 0 || index > target.parent.length)
        throw new Error("Invalid array add: " + pathValue);
      target.parent.splice(index, 0, clone(value));
    }
  } else {
    if (!isRecord(target.parent))
      throw new Error("Invalid add target: " + pathValue);
    target.parent[target.key] = clone(value);
  }
  return root;
}
function pointerRemove(root, pathValue) {
  const target = pointerParent(root, pathValue);
  if (target.root)
    throw new Error("Removing the state root is not allowed");
  if (Array.isArray(target.parent)) {
    const index = Number(target.key);
    if (!Number.isInteger(index) || index < 0 || index >= target.parent.length)
      throw new Error("Invalid array remove: " + pathValue);
    target.parent.splice(index, 1);
  } else {
    if (!isRecord(target.parent) || !Object.prototype.hasOwnProperty.call(target.parent, target.key))
      throw new Error("Missing remove path: " + pathValue);
    delete target.parent[target.key];
  }
  return root;
}
function pointerReplace(root, pathValue, value) {
  const target = pointerParent(root, pathValue);
  if (target.root)
    return clone(value);
  if (Array.isArray(target.parent)) {
    const index = Number(target.key);
    if (!Number.isInteger(index) || index < 0 || index >= target.parent.length)
      throw new Error("Invalid array replace: " + pathValue);
    target.parent[index] = clone(value);
  } else {
    if (!isRecord(target.parent) || !Object.prototype.hasOwnProperty.call(target.parent, target.key))
      throw new Error("Missing replace path: " + pathValue);
    target.parent[target.key] = clone(value);
  }
  return root;
}

// dist/src/shared/domain/outfit.js
var OUTFIT_SLOTS = ["Outerwear", "Head", "Torso", "Legs", "Feet", "Underwear", "Extra"];
var SLOT_BY_NAME = new Map(OUTFIT_SLOTS.map((slot) => [slot.toLowerCase(), slot]));
var RETIRED_KEYS = /* @__PURE__ */ new Set(["Initialized", "Worn", "Wardrobe"]);
var FINE_STATE = /^(?:intact|clean|good|fine|normal|ordinary|new|neat|tidy|dry|fresh|undamaged|worn normally|none|no|ok|-|—|нет|норма|обычн\S*|цел\S*|чист\S*|нов\S*|хорош\S*|аккуратн\S*|сух\S*|исправн\S*|свеж\S*|неповрежд[её]нн\S*|без повреждений|в порядке|(?:good|fine|хорошее|отличное) (?:condition|состояние))$/i;
function lastingState(value) {
  return text(value).split(/\s*[,;]\s*/).map((part) => part.trim().replace(/\.$/, "")).filter((part) => part && !FINE_STATE.test(part)).join(", ");
}
var foldLetters = (value) => value.toLowerCase().replace(/ё/g, "\u0435");
function nameWithColor(name, colorRaw) {
  const color = text(colorRaw).trim();
  if (!color)
    return name;
  const known = foldLetters(name);
  const stems = (foldLetters(color).match(/[\p{L}\p{N}]+/gu) ?? []).filter((word) => word.length > 2).map((word) => word.slice(0, Math.max(3, word.length - 2)));
  if (stems.length && stems.every((stem) => known.includes(stem)))
    return name;
  return /\)$/.test(name) ? name.slice(0, -1) + ", " + color + ")" : name + " (" + color + ")";
}
function garmentSlot(item) {
  const layer = lower(item.Layer);
  if (layer === "underwear")
    return "Underwear";
  if (layer === "outerwear")
    return "Outerwear";
  return SLOT_BY_NAME.get(lower(item.Slot)) ?? "Extra";
}
function garmentLook(key, item) {
  const look = text(item.Look).trim();
  if (look)
    return look;
  const placement = garmentSlot(item) === "Extra" ? text(item.Placement).trim() : "";
  return [placement === key || placement === text(item.Name).trim() || lower(placement) === "extra" ? "" : placement, text(item.Material).trim(), text(item.Appearance).trim()].filter(Boolean).join("; ");
}
function isOff(value) {
  return value === false || value === 0 || ["false", "no", "off", "\u043D\u0435\u0442", "\u0441\u043D\u044F\u0442\u043E"].includes(lower(value));
}
function normalizeGarment(key, raw, worn) {
  const item = isRecord(raw) ? raw : typeof raw === "string" && raw.trim() ? { Name: raw } : void 0;
  if (!item || !Object.keys(item).length)
    return void 0;
  const state = item.State !== void 0 ? lastingState(item.State) : lastingState(item.Condition);
  return {
    Name: nameWithColor(text(item.Name).trim() || key, item.Color),
    Slot: garmentSlot(item),
    Look: garmentLook(key, item),
    ...state ? { State: state } : {},
    Worn: worn ?? !isOff(item.Worn)
  };
}
function flattenOutfit(raw) {
  const source = asRecord(raw);
  const result = {};
  const put = (key, value, worn) => {
    const garment = normalizeGarment(key, value, worn);
    if (!garment)
      return;
    const twin = result[key];
    if (!twin) {
      result[key] = garment;
      return;
    }
    if (twin.Name === garment.Name)
      return;
    let index = 2;
    while (result[key + "_" + index])
      index += 1;
    result[key + "_" + index] = garment;
  };
  for (const [key, value] of Object.entries(source))
    if (!RETIRED_KEYS.has(key))
      put(key, value);
  for (const [key, value] of Object.entries(asRecord(source.Worn)))
    put(key, value, true);
  for (const [key, value] of Object.entries(asRecord(source.Wardrobe)))
    put(key, value, false);
  return result;
}
var RETIRED_GARMENT_FIELDS = /* @__PURE__ */ new Set(["State", "Condition"]);
function dropGarmentStates(owner) {
  let dropped = false;
  for (const item of Object.values(asRecord(owner.Outfit))) {
    if (!isRecord(item))
      continue;
    for (const field of RETIRED_GARMENT_FIELDS)
      if (field in item) {
        delete item[field];
        dropped = true;
      }
  }
  return dropped;
}
function withoutGarmentStates(value, depth) {
  if (!isRecord(value))
    return value;
  const strip = (item) => isRecord(item) ? Object.fromEntries(Object.entries(item).filter(([key]) => !RETIRED_GARMENT_FIELDS.has(key))) : item;
  return depth === "garment" ? strip(value) : Object.fromEntries(Object.entries(value).map(([key, item]) => [key, strip(item)]));
}
function validateOutfit(value, path2, errors) {
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  for (const [key, item] of Object.entries(value)) {
    if (RETIRED_KEYS.has(key))
      errors.push(path2 + "." + key + " is retired; garments live directly in Outfit");
    else if (!isRecord(item))
      errors.push(path2 + "." + key + " is not an object");
    else {
      if (!text(item.Name).trim())
        errors.push(path2 + "." + key + ".Name is empty");
      if (typeof item.Worn !== "boolean")
        errors.push(path2 + "." + key + ".Worn must be true or false");
    }
  }
}
var pointer = (parts) => parts.map((part) => "/" + part.replace(/~/g, "~0").replace(/\//g, "~1")).join("");
function translateOutfitOperations(state, patch) {
  const known = /* @__PURE__ */ new Map();
  const garmentsOf = (owner, outfit) => {
    const id = pointer(owner);
    let found = known.get(id);
    if (!found) {
      found = new Map(Object.entries(asRecord(outfit)).map(([key, item]) => [key, asRecord(item).Worn === true]));
      known.set(id, found);
    }
    return found;
  };
  const result = [];
  for (const operation of patch) {
    const parts = pointerParts(operation.path);
    const depth = parts[0] === "Mainchar" ? 1 : parts[0] === "Familiar" ? 2 : -1;
    if (depth < 0 || parts[depth] !== "Outfit" || parts.length < depth + 2 || !["add", "replace", "remove"].includes(operation.op)) {
      result.push(operation);
      continue;
    }
    const outfitPath = parts.slice(0, depth + 1);
    const actor = depth === 1 ? state.Mainchar : asRecord(state.Familiar)[parts[1]];
    const garments = garmentsOf(outfitPath, asRecord(actor).Outfit);
    const [head, ...rest] = parts.slice(depth + 1);
    const value = "value" in operation ? operation.value : void 0;
    if (head === "Initialized")
      continue;
    if (head !== "Worn" && head !== "Wardrobe") {
      if (!rest.length) {
        if (operation.op === "remove")
          garments.delete(head);
        else
          garments.set(head, !isOff(asRecord(value).Worn));
        result.push(operation);
      } else if (rest.length === 1 && rest[0] === "State" && garments.has(head)) {
        result.push({ op: "add", path: operation.path, value: operation.op === "remove" ? "" : value });
      } else {
        if (rest[0] === "Worn" && operation.op !== "remove")
          garments.set(head, !isOff(value));
        result.push(operation);
      }
      continue;
    }
    const worn = head === "Worn";
    const add = (key, item) => {
      if (!isRecord(item) || !Object.keys(item).length)
        return;
      garments.set(key, worn);
      result.push({ op: "add", path: pointer([...outfitPath, key]), value: { ...clone(item), Worn: worn } });
    };
    const remove = (key) => {
      if (garments.get(key) !== worn)
        return;
      garments.delete(key);
      result.push({ op: "remove", path: pointer([...outfitPath, key]) });
    };
    if (!rest.length) {
      const next = asRecord(value);
      for (const key of [...garments.keys()])
        if (!(key in next))
          remove(key);
      for (const [key, item] of Object.entries(next))
        add(key, item);
    } else if (rest.length === 1) {
      if (operation.op === "remove")
        remove(rest[0]);
      else
        add(rest[0], value);
    } else if (garments.has(rest[0])) {
      const field = { Condition: "State", Appearance: "Look", Name: "Name", State: "State", Look: "Look" }[rest[1]];
      if (field && rest.length === 2)
        result.push({ op: "add", path: pointer([...outfitPath, rest[0], field]), value: operation.op === "remove" ? "" : value });
    }
  }
  return result;
}

// dist/src/shared/domain/effects.js
var STAT_MOD_KEYS = ["Hp_max", "Mp_max", "Sta_max", "Physical_attack", "Physical_defense", "Magic_attack", "Magic_defense", "Magic_assist"];
var RATE_KEYS = ["Hunger", "Thirst", "Bladder", "SemenMl", "Stamina"];
var FX_CONTAINERS = ["Buffs", "Conditions"];
function fxEntries(owner) {
  const entries = [];
  for (const container of FX_CONTAINERS) {
    for (const value of Object.values(asRecord(owner[container]))) {
      if (!isRecord(value))
        continue;
      const status = lower(value.Status);
      if (status && status !== "active")
        continue;
      if (isRecord(value.Mods))
        entries.push(value);
    }
  }
  return entries;
}
function fxMultiplier(value) {
  const match = /^\s*[x×*]\s*(\d+(?:[.,]\d+)?)\s*$/i.exec(text(value));
  return match ? Number(match[1].replace(",", ".")) : null;
}
function fxNumber(value) {
  if (typeof value === "number")
    return Number.isFinite(value) ? value : null;
  const parsed = Number(text(value).trim().replace(",", ".").replace(/^\+/, ""));
  return text(value).trim() && Number.isFinite(parsed) ? parsed : null;
}
function effectStatBonus(owner) {
  const bonus = Object.fromEntries(STAT_MOD_KEYS.map((key) => [key, 0]));
  for (const entry of fxEntries(owner)) {
    const mods = asRecord(entry.Mods);
    for (const key of STAT_MOD_KEYS) {
      const value = fxNumber(mods[key]);
      if (value !== null)
        bonus[key] += value;
    }
  }
  return bonus;
}
function effectRateMods(owner) {
  const result = Object.fromEntries(RATE_KEYS.map((key) => [key, { add: 0, times: 1 }]));
  for (const entry of fxEntries(owner)) {
    const mods = asRecord(entry.Mods);
    for (const key of RATE_KEYS) {
      if (mods[key] === void 0)
        continue;
      const times = fxMultiplier(mods[key]);
      if (times !== null) {
        result[key].times *= times;
        continue;
      }
      const add = fxNumber(mods[key]);
      if (add !== null)
        result[key].add += add;
    }
  }
  return result;
}
function normalizeMods(value) {
  if (!isRecord(value))
    return void 0;
  const result = {};
  for (const key of [...STAT_MOD_KEYS, ...RATE_KEYS]) {
    const raw = value[key];
    if (raw === void 0 || raw === null)
      continue;
    const times = fxMultiplier(raw);
    if (times !== null) {
      if (RATE_KEYS.includes(key))
        result[key] = "x" + times;
      continue;
    }
    const add = fxNumber(raw);
    if (add !== null)
      result[key] = add;
  }
  return Object.keys(result).length ? result : void 0;
}

// dist/src/shared/domain/schema19.js
var DEFAULT_RATES = {
  Hunger: 0.25,
  HungerSleep: 0.12,
  Thirst: 0.45,
  ThirstSleep: 0.2,
  Bladder: 0.85,
  BladderSleep: 0.575,
  /** Share of maximum SP restored per hour of rest. */
  Stamina: 0.15
};
var RATE_FIELDS = ["Hunger", "HungerSleep", "Thirst", "ThirstSleep", "Bladder", "BladderSleep", "Stamina", "SemenMl"];
var SCENE_FOCUS_KEY = "\u0441\u0446\u0435\u043D\u0430";
var PLAYER = "player";
var RETIRED_SCENE_FIELDS = ["LastBeat", "OpenLoops", "PresentNPCs", "LocationKey", "RelevantWorldKeys", "Changed"];
var RENAMED_NOTE_FIELDS = [["Source", "Cause"], ["Effect", "State"], ["NextPressure", "Next"], ["next_pressure", "Next"]];
var pointer2 = (parts) => parts.map((part) => "/" + part.replace(/~/g, "~0").replace(/\//g, "~1")).join("");
function freeKey(collection, key, suffix) {
  if (!(key in collection))
    return key;
  let candidate = key + suffix;
  let index = 2;
  while (candidate in collection)
    candidate = key + suffix + index++;
  return candidate;
}
function actors(state) {
  return [state.Mainchar, ...Object.values(asRecord(state.Familiar)).filter(isRecord)];
}
function actorIds(state) {
  return /* @__PURE__ */ new Set([...Object.keys(asRecord(state.Narrative.NPCs)), ...Object.keys(asRecord(state.Familiar))]);
}
function presentIds(state) {
  const ids = actorIds(state);
  return Object.keys(asRecord(state.Narrative.Scene.Focus)).filter((key) => ids.has(key));
}
function normalizeFocus(scene) {
  const result = {};
  if (isRecord(scene.Focus)) {
    for (const [key, value] of Object.entries(scene.Focus)) {
      const name = key.trim();
      if (name)
        result[name] = text(tupleValue(value)).trim();
    }
  } else {
    const legacy = text(scene.Focus).trim();
    if (legacy)
      result[SCENE_FOCUS_KEY] = legacy;
  }
  for (const id of asArray(scene.PresentNPCs)) {
    const key = text(id).trim();
    if (key && !(key in result))
      result[key] = "";
  }
  return Object.fromEntries(Object.entries(result).slice(0, 24));
}
function normalizeRates(value) {
  const source = asRecord(value);
  const result = {};
  for (const field of RATE_FIELDS) {
    const number = Number(source[field]);
    if (source[field] !== void 0 && source[field] !== null && Number.isFinite(number) && number >= 0)
      result[field] = number;
  }
  return Object.keys(result).length ? result : void 0;
}
function normalizeTimeFields(record) {
  if (record.ObservedAt !== void 0) {
    if (record.LearnedAt === void 0)
      record.LearnedAt = record.ObservedAt;
    delete record.ObservedAt;
  }
  if (record.BelievedOccurredAt !== void 0) {
    if (record.OccurredAt === void 0) {
      record.OccurredAt = record.BelievedOccurredAt;
      record.Approximate = true;
    }
    delete record.BelievedOccurredAt;
  }
}
function eachKnowledge(npc, visit) {
  const knowledge = npc.Knowledge;
  for (const entry of Array.isArray(knowledge) ? knowledge : Object.values(asRecord(knowledge)))
    if (isRecord(entry))
      visit(entry);
}
function normalizeNote(note) {
  for (const [from, to] of RENAMED_NOTE_FIELDS) {
    if (note[from] === void 0)
      continue;
    note[to] = note[from];
    delete note[from];
  }
}
function asCondition(key, raw) {
  const item = isRecord(raw) ? raw : { Name: text(raw) };
  const state = text(item.State || item.Name || item.Label || key).trim().slice(0, 320);
  if (!state)
    return null;
  const severity = lower(item.Severity);
  const entry = { State: state, Severity: ["low", "moderate", "high"].includes(severity) ? severity : "moderate", Status: "active" };
  const cause = text(item.Cause || item.Effect || item.Description || item.Desc).trim().slice(0, 320);
  if (cause)
    entry.Cause = cause;
  const mods = normalizeMods(item.Mods);
  if (mods)
    entry.Mods = mods;
  return entry;
}
function migrateActorCollections(actor) {
  if (actor.Talents !== void 0) {
    const skills = asRecord(actor.Skills);
    for (const [key, raw] of Object.entries(asRecord(actor.Talents))) {
      const talent = isRecord(raw) ? clone(raw) : { Description: text(raw) };
      skills[freeKey(skills, key, "_\u0442\u0430\u043B\u0430\u043D\u0442")] = { ...talent, Passive: true };
    }
    actor.Skills = skills;
    delete actor.Talents;
  }
  if (actor.Ailments !== void 0) {
    const conditions = asRecord(actor.Conditions);
    for (const [key, raw] of Object.entries(asRecord(actor.Ailments))) {
      if (Object.keys(conditions).length >= 8)
        break;
      const entry = asCondition(key, raw);
      if (entry)
        conditions[freeKey(conditions, key, "_\u043D\u0435\u0434\u0443\u0433")] = entry;
    }
    actor.Conditions = conditions;
    delete actor.Ailments;
  }
  for (const container of ["Buffs", "Conditions", "MentalStates"]) {
    for (const value of Object.values(asRecord(actor[container]))) {
      if (!isRecord(value) || value.Mods === void 0)
        continue;
      const mods = normalizeMods(value.Mods);
      if (mods)
        value.Mods = mods;
      else
        delete value.Mods;
    }
  }
}
function migratePhysiology(actor) {
  const physiology = asRecord(actor.Physiology);
  if (!Object.keys(physiology).length)
    return;
  const rates = normalizeRates(physiology.Rates);
  if (rates)
    physiology.Rates = rates;
  else
    delete physiology.Rates;
  const slept = Number(physiology.Slept);
  if (physiology.Slept !== void 0 && Number.isFinite(slept) && slept > 0)
    physiology.Slept = Math.min(slept, 72);
  else
    delete physiology.Slept;
}
function relationWithPlayer(relationships, id) {
  for (const [key, raw] of Object.entries(relationships)) {
    const relation = asRecord(raw);
    if (text(relation.A) === id && text(relation.B) === PLAYER)
      return key;
  }
  return null;
}
function migrateAffection(state) {
  const relationships = asRecord(state.Narrative.Relationships);
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (!isRecord(raw) || raw.Affection === void 0)
      continue;
    const value = Number(tupleValue(raw.Affection));
    delete raw.Affection;
    if (!Number.isFinite(value))
      continue;
    const key = relationWithPlayer(relationships, id) ?? freeKey(relationships, id + "__" + PLAYER, "_");
    const relation = asRecord(relationships[key]);
    relationships[key] = { Sparks: 0, Grudge: 0, ...relation, A: id, B: PLAYER, Bond: clamp(value, -100, 100) };
  }
  state.Narrative.Relationships = relationships;
}
function migrateWorldSim(narrative) {
  const gm = asRecord(narrative.GM_Notes);
  const active = asRecord(gm.Active);
  const archive = asRecord(gm.Archive);
  const worldSim = asRecord(narrative.WorldSim);
  for (const bucket of ["Threads", "Pressures"]) {
    for (const [key, raw] of Object.entries(asRecord(worldSim[bucket]))) {
      if (!isRecord(raw))
        continue;
      active[freeKey(active, key, "_\u043F\u0440\u043E\u0446\u0435\u0441\u0441")] = { Kind: "Process", ...clone(raw) };
    }
  }
  for (const [key, raw] of Object.entries(asRecord(worldSim.Archive)))
    archive[freeKey(archive, key, "_")] = raw;
  for (const note of Object.values(active))
    if (isRecord(note))
      normalizeNote(note);
  const archived = Object.entries(archive).sort((a, b) => (Number(asRecord(b[1]).ResolvedTurn) || 0) - (Number(asRecord(a[1]).ResolvedTurn) || 0));
  gm.Active = active;
  gm.Archive = Object.fromEntries(archived.slice(0, 30));
  narrative.GM_Notes = gm;
  delete narrative.WorldSim;
}
function syncCalendar(state) {
  const world = state.World;
  const dateRaw = text(tupleValue(world.Date));
  const timeRaw = text(tupleValue(world.Time));
  const hadCalendar = isRecord(world.Calendar);
  const calendar = normalizeCalendar(world.Calendar);
  const timeTail = timeRaw.includes(",") ? timeRaw.slice(timeRaw.indexOf(",") + 1).trim() : "";
  if (!hadCalendar) {
    const era = findEra(calendar, dateRaw, timeTail);
    if (era)
      calendar.Era = era;
  }
  const parsed = parseDate(calendar, !hadCalendar && timeTail ? dateRaw + ", " + timeTail : dateRaw, calendar.Today);
  if (parsed)
    calendar.Today = parsed;
  if (calendar.Today && !calendar.Anchor)
    calendar.Anchor = { ...calendar.Today, Weekday: 0 };
  world.Calendar = calendarRecord(calendar);
  if (calendar.Today)
    setTuple(world, "Date", formatDate(calendar, calendar.Today), "Date");
  const clock = parseClock(timeRaw);
  if (clock !== null)
    setTuple(world, "Time", formatClock(clock), "Time");
}
function setTuple(owner, key, value, label) {
  const current = owner[key];
  owner[key] = Array.isArray(current) && current.length >= 2 ? [value, current[1]] : [value, label];
}
function migrateToV190(state) {
  const narrative = state.Narrative;
  const scene = asRecord(narrative.Scene);
  scene.Focus = normalizeFocus(scene);
  for (const field of RETIRED_SCENE_FIELDS)
    delete scene[field];
  narrative.Scene = scene;
  migrateWorldSim(narrative);
  for (const note of Object.values(asRecord(asRecord(narrative.GM_Notes).Active)))
    if (isRecord(note))
      normalizeNote(note);
  for (const raw of Object.values(asRecord(narrative.Relationships))) {
    if (!isRecord(raw))
      continue;
    delete raw.LastShift;
    delete raw.LastShiftTurn;
  }
  migrateAffection(state);
  const worldCalc = state.World_Calc;
  if (worldCalc.Ruins !== void 0) {
    const locations = asRecord(worldCalc.Locations);
    for (const [key, raw] of Object.entries(asRecord(worldCalc.Ruins))) {
      locations[freeKey(locations, key, "_\u0440\u0443\u0438\u043D\u0430")] = { ...isRecord(raw) ? clone(raw) : { Summary: text(raw) }, Ruin: true };
    }
    worldCalc.Locations = locations;
    delete worldCalc.Ruins;
  }
  for (const event of Object.values(asRecord(worldCalc.Events)))
    if (isRecord(event))
      normalizeTimeFields(event);
  for (const npc of Object.values(asRecord(narrative.NPCs)))
    if (isRecord(npc))
      eachKnowledge(npc, normalizeTimeFields);
  for (const actor of actors(state)) {
    migrateActorCollections(actor);
    migratePhysiology(actor);
  }
  const present = new Set(presentIds(state));
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (!isRecord(raw))
      continue;
    if (Array.isArray(raw.Is_present))
      setTuple(raw, "Is_present", present.has(id), "Is_present");
    else
      raw.Is_present = present.has(id);
  }
  syncCalendar(state);
}
var DROPPED_SCENE = /* @__PURE__ */ new Set(["LastBeat", "OpenLoops", "LocationKey", "RelevantWorldKeys", "Changed"]);
function translateRetiredOperations(state, patch) {
  const result = [];
  const focus = new Map(Object.entries(asRecord(state.Narrative.Scene.Focus)).map(([key, value]) => [key, text(value)]));
  let focusFolded = false;
  const presentList = () => [...focus.keys()].filter((key) => actorIds(state).has(key));
  const gmActive = asRecord(state.Narrative.GM_Notes.Active);
  const locations = asRecord(state.World_Calc.Locations);
  const relationships = asRecord(state.Narrative.Relationships);
  const setPresence = (ids) => {
    const wanted = new Set(ids);
    for (const id of presentList())
      if (!wanted.has(id))
        focus.delete(id);
    for (const id of ids)
      if (!focus.has(id))
        focus.set(id, "");
    focusFolded = true;
  };
  for (const operation of patch) {
    const parts = pointerParts(operation.path);
    const value = "value" in operation ? operation.value : void 0;
    const [root, second, third] = parts;
    if (root === "Narrative" && (second === "Turn" || second === "NextNpcId") && parts.length === 2)
      continue;
    if (root === "Narrative" && second === "Scene") {
      if (third && DROPPED_SCENE.has(third))
        continue;
      if (third === "PresentNPCs") {
        if (parts.length === 3)
          setPresence(operation.op === "remove" ? [] : asArray(value).map(text));
        else if (parts[3] === "-" && operation.op !== "remove")
          setPresence([...presentList(), text(value)]);
        continue;
      }
      if (third === "Focus" && parts.length === 3 && operation.op !== "remove" && !isRecord(value)) {
        for (const key of [...focus.keys()])
          if (!actorIds(state).has(key))
            focus.delete(key);
        const legacy = text(value).trim();
        if (legacy)
          focus.set(SCENE_FOCUS_KEY, legacy);
        focusFolded = true;
        continue;
      }
      if (third === "Focus" && focusFolded) {
        if (parts.length === 3) {
          focus.clear();
          for (const [key, item] of Object.entries(asRecord(value)))
            focus.set(key, text(item));
        } else if (parts.length === 4) {
          if (operation.op === "remove")
            focus.delete(parts[3]);
          else
            focus.set(parts[3], text(value));
        }
        continue;
      }
    }
    if (root === "Narrative" && second === "WorldSim") {
      if (third !== "Threads" && third !== "Pressures")
        continue;
      const id = parts[3];
      if (!id)
        continue;
      const target = gmActive[id + "_\u043F\u0440\u043E\u0446\u0435\u0441\u0441"] !== void 0 ? id + "_\u043F\u0440\u043E\u0446\u0435\u0441\u0441" : id;
      const rest = parts.slice(4).map((field) => RENAMED_NOTE_FIELDS.find(([from]) => from === field)?.[1] ?? field);
      const next = rest.length === 0 && isRecord(value) ? { Kind: "Process", ...value } : value;
      result.push({ ...operation, path: pointer2(["Narrative", "GM_Notes", "Active", target, ...rest]), ...next !== void 0 ? { value: next } : {} });
      continue;
    }
    if (root === "Narrative" && second === "Relationships" && ["LastShift", "LastShiftTurn"].includes(parts[parts.length - 1]) && parts.length >= 4)
      continue;
    if (root === "World_Calc" && second === "Ruins") {
      const id = third;
      if (!id)
        continue;
      const target = locations[id + "_\u0440\u0443\u0438\u043D\u0430"] !== void 0 ? id + "_\u0440\u0443\u0438\u043D\u0430" : id;
      const next = parts.length === 3 && isRecord(value) ? { ...value, Ruin: true } : value;
      result.push({ ...operation, path: pointer2(["World_Calc", "Locations", target, ...parts.slice(3)]), ...next !== void 0 ? { value: next } : {} });
      continue;
    }
    if (root === "World" && second === "Calendar" && third === "Today")
      continue;
    const depth = root === "Mainchar" ? 1 : root === "Familiar" ? 2 : -1;
    if (depth > 0 && parts[depth] === "Outfit") {
      const rest = parts.slice(depth + 1);
      if (rest.length >= 2 && RETIRED_GARMENT_FIELDS.has(rest[1]))
        continue;
      if (rest.length <= 1 && value !== void 0) {
        result.push({ ...operation, value: withoutGarmentStates(value, rest.length ? "garment" : "outfit") });
        continue;
      }
    }
    if (depth > 0 && parts.length > depth) {
      const field = parts[depth];
      const owner = depth === 1 ? state.Mainchar : asRecord(asRecord(state.Familiar)[parts[1]]);
      if (field === "Physiology" && parts[depth + 1] === "LastPhysAt")
        continue;
      if (field === "Talents" || field === "Ailments") {
        const into = field === "Talents" ? "Skills" : "Conditions";
        const id = parts[depth + 1];
        if (!id)
          continue;
        const existing = asRecord(owner[into]);
        const suffix = field === "Talents" ? "_\u0442\u0430\u043B\u0430\u043D\u0442" : "_\u043D\u0435\u0434\u0443\u0433";
        const target = existing[id + suffix] !== void 0 ? id + suffix : id;
        const whole = parts.length === depth + 2;
        let next = value;
        if (whole && operation.op !== "remove")
          next = field === "Talents" ? { ...isRecord(value) ? value : { Description: text(value) }, Passive: true } : asCondition(id, value) ?? value;
        result.push({ ...operation, path: pointer2([...parts.slice(0, depth), into, target, ...parts.slice(depth + 2)]), ...next !== void 0 ? { value: next } : {} });
        continue;
      }
      if (depth === 2 && field === "Affection") {
        if (operation.op === "remove")
          continue;
        const id = parts[1];
        const bond = clamp(tupleValue(value), -100, 100);
        const key = relationWithPlayer(relationships, id);
        if (key)
          result.push({ op: "replace", path: pointer2(["Narrative", "Relationships", key, "Bond"]), value: bond });
        else {
          const created = id + "__" + PLAYER;
          relationships[created] = { A: id, B: PLAYER, Bond: bond };
          result.push({ op: "add", path: pointer2(["Narrative", "Relationships", created]), value: { A: id, B: PLAYER, Bond: bond } });
        }
        continue;
      }
      if (depth === 2 && field === "Is_present") {
        const on = operation.op !== "remove" && tupleValue(value) === true;
        const id = parts[1];
        if (on && !focus.has(id))
          focus.set(id, "");
        if (!on)
          focus.delete(id);
        focusFolded = true;
        continue;
      }
    }
    result.push(operation);
  }
  if (focusFolded)
    result.push({ op: "replace", path: "/Narrative/Scene/Focus", value: Object.fromEntries(focus) });
  return result;
}

// dist/src/shared/state-normalize.js
var CLOTHING_SLOTS = /* @__PURE__ */ new Set(["Head", "Torso", "Legs", "Feet", "Extra"]);
var CLOTHING_LAYERS = /* @__PURE__ */ new Set(["Underwear", "Base", "Outerwear"]);
var CLOTHING_STAT_FIELDS = [
  "WeaponDamage",
  "WeaponMagDamage",
  "ArmorPDefBonus",
  "ArmorMDefBonus",
  "StrBonus",
  "AgiBonus",
  "ConBonus",
  "IntBonus",
  "WisBonus",
  "ChaBonus",
  "MaxHPBonus",
  "MaxMPBonus",
  "Effects",
  "SpecialAbility",
  "EquipmentLevel",
  "Rarity",
  "Qty"
];
var RESOLVED_STATUSES = /* @__PURE__ */ new Set([
  "resolved",
  "closed",
  "paid",
  "paid off",
  "paid_off",
  "invalid",
  "expired",
  "cancelled",
  "canceled",
  "complete",
  "completed",
  "fulfilled",
  "dead"
]);
function mergeDefaults(target, source) {
  for (const [key, value] of Object.entries(source)) {
    if (target[key] === void 0 || target[key] === null)
      target[key] = clone(value);
    else if (isRecord(target[key]) && isRecord(value))
      mergeDefaults(target[key], value);
  }
  return target;
}
function normalizeClothingItem(key, value) {
  const item = isRecord(value) ? clone(value) : {};
  const originalSlot = text(item.Slot).trim();
  item.Name = text(item.Name).trim() || key;
  item.Type = "Clothing";
  item.Slot = CLOTHING_SLOTS.has(originalSlot) ? originalSlot : "Extra";
  const layer = text(item.Layer).trim();
  item.Layer = CLOTHING_LAYERS.has(layer) ? layer : "Base";
  if (item.Slot === "Extra" && !text(item.Placement).trim())
    item.Placement = originalSlot || key;
  for (const field of ["Color", "Material", "Appearance", "Condition", "Arrangement"]) {
    item[field] = item[field] === void 0 || item[field] === null ? "" : text(item[field]);
  }
  for (const field of CLOTHING_STAT_FIELDS)
    delete item[field];
  return item;
}
function isClothingTombstone(key, value) {
  if (!isRecord(value) || Object.keys(value).length === 0)
    return true;
  const allowed = /* @__PURE__ */ new Set([
    "Name",
    "Type",
    "Slot",
    "Layer",
    "Placement",
    "Color",
    "Material",
    "Appearance",
    "Condition",
    "Arrangement"
  ]);
  if (Object.keys(value).some((field) => !allowed.has(field)))
    return false;
  return text(value.Name).trim() === key && lower(value.Type) === "clothing" && text(value.Slot).trim() === "Extra" && text(value.Layer).trim() === "Base" && text(value.Placement).trim() === key && ["Color", "Material", "Appearance", "Condition", "Arrangement"].every((field) => !text(value[field]).trim());
}
function normalizeOutfit(owner) {
  if (!isRecord(owner.Outfit))
    owner.Outfit = { Initialized: false, Worn: {}, Wardrobe: {} };
  const outfit = asRecord(owner.Outfit);
  outfit.Initialized = Boolean(outfit.Initialized);
  outfit.Worn = asRecord(outfit.Worn);
  outfit.Wardrobe = asRecord(outfit.Wardrobe);
  for (const bucket of ["Worn", "Wardrobe"]) {
    const current = asRecord(outfit[bucket]);
    const opposite = asRecord(bucket === "Worn" ? outfit.Wardrobe : outfit.Worn);
    for (const [key, item] of Object.entries(current)) {
      const itemRecord = asRecord(item);
      const identityKey = text(itemRecord.Name).trim() || key;
      const candidates = [opposite[key], opposite[identityKey], current[identityKey]];
      const realTwin = candidates.find((candidate) => candidate !== item && isRecord(candidate) && !isClothingTombstone(identityKey, candidate));
      if (isClothingTombstone(identityKey, item) && (!isRecord(item) || Object.keys(item).length === 0 || Boolean(realTwin))) {
        delete current[key];
        continue;
      }
      current[key] = normalizeClothingItem(key, item);
    }
  }
}
function migrateProjectionPaths(state) {
  const narrative = asRecord(state.Narrative);
  const npcs = asRecord(narrative.NPCs);
  for (const bucket of ["Hot", "Warm"]) {
    for (const [id, npc] of Object.entries(asRecord(npcs[bucket]))) {
      if (/^npc_\d{4,}$/.test(id) && !npcs[id])
        npcs[id] = npc;
    }
    delete npcs[bucket];
  }
  delete npcs.ColdCount;
  narrative.NPCs = npcs;
  const familiar = asRecord(state.Familiar);
  for (const [id, member] of Object.entries(asRecord(familiar.Hot))) {
    if (!familiar[id])
      familiar[id] = member;
  }
  delete familiar.Hot;
  delete familiar.ColdCount;
  state.Familiar = familiar;
  const gmNotes = asRecord(narrative.GM_Notes);
  gmNotes.Active = asRecord(gmNotes.Active);
  for (const [id, note] of Object.entries(asRecord(gmNotes.Candidates))) {
    if (!asRecord(gmNotes.Active)[id])
      asRecord(gmNotes.Active)[id] = note;
  }
  delete gmNotes.Candidates;
  delete gmNotes.ActiveCount;
  narrative.GM_Notes = gmNotes;
  const chekhov = asRecord(narrative.Chekhov);
  chekhov.Active = asRecord(chekhov.Active);
  for (const [id, seed] of Object.entries(asRecord(chekhov.Candidates))) {
    if (!asRecord(chekhov.Active)[id])
      asRecord(chekhov.Active)[id] = seed;
  }
  delete chekhov.Candidates;
  delete chekhov.ActiveCount;
  delete chekhov.ArchiveCount;
  delete chekhov.AuditDue;
  narrative.Chekhov = chekhov;
  const worldSim = asRecord(narrative.WorldSim);
  delete worldSim.ColdCount;
  narrative.WorldSim = worldSim;
  state.Narrative = narrative;
  delete state.ColdIndex;
  delete state.ProjectionMeta;
  return state;
}
function recordTurn(record) {
  if (!isRecord(record))
    return 0;
  return Number(record.ResolvedTurn ?? record.LastTouchedTurn ?? record.LastShiftTurn ?? record.Turn ?? 0) || 0;
}
function trimRecord(record, limit) {
  const entries = Object.entries(asRecord(record));
  entries.sort((a, b) => recordTurn(b[1]) - recordTurn(a[1]));
  return Object.fromEntries(entries.slice(0, limit));
}
function compactArchive(id, record, turn) {
  const source = asRecord(record);
  return {
    ID: source.ID || id,
    Status: source.Status || "resolved",
    Summary: source.Outcome || source.Summary || source.Payoff || source.Setup || source.Subject || source.Title || "",
    ResolvedTurn: Number(source.ResolvedTurn ?? turn) || turn,
    LastTouchedTurn: Number(source.LastTouchedTurn ?? turn) || turn
  };
}
function archiveResolved(activeRaw, archiveRaw, turn, prefix) {
  const active = asRecord(activeRaw);
  const nextArchive = asRecord(archiveRaw);
  for (const [id, value] of Object.entries(active)) {
    if (!isRecord(value) || !RESOLVED_STATUSES.has(lower(value.Status)))
      continue;
    nextArchive[prefix ? prefix + id : id] = compactArchive(id, value, turn);
    delete active[id];
  }
  return nextArchive;
}
function inferRelationshipRefs(key, relation) {
  const existingA = text(relation.A).trim();
  const existingB = text(relation.B).trim();
  if (existingA && existingB)
    return relation;
  const normalizedKey = text(key).trim();
  let inferredA = existingA;
  let inferredB = existingB;
  const playerWords = "(?:player|user|pc|mainchar)";
  let match = normalizedKey.match(new RegExp("^" + playerWords + "_(npc_\\d{4,})$", "i"));
  if (match) {
    inferredA ||= "player";
    inferredB ||= match[1] ?? "";
  }
  match ||= normalizedKey.match(new RegExp("^(npc_\\d{4,})_" + playerWords + "$", "i"));
  if (match && !inferredB) {
    inferredA ||= match[1] ?? "";
    inferredB ||= "player";
  }
  if (!inferredA || !inferredB) {
    const pair = normalizedKey.match(/^(npc_\d{4,})_(npc_\d{4,})$/i);
    if (pair) {
      inferredA ||= pair[1] ?? "";
      inferredB ||= pair[2] ?? "";
    }
  }
  if (inferredA)
    relation.A = ["user", "pc", "mainchar"].includes(lower(inferredA)) ? "player" : inferredA;
  if (inferredB)
    relation.B = ["user", "pc", "mainchar"].includes(lower(inferredB)) ? "player" : inferredB;
  return relation;
}
function actorAliasMap(state) {
  const aliases = /* @__PURE__ */ new Map();
  const add = (alias, canonical) => {
    const key = lower(tupleValue(alias));
    if (key && !aliases.has(key))
      aliases.set(key, canonical);
  };
  for (const alias of ["player", "user", "{{user}}", "pc", "mainchar"])
    add(alias, "player");
  add(state.Mainchar.Name, "player");
  for (const [id, npcRaw] of Object.entries(asRecord(state.Narrative.NPCs))) {
    const npc = asRecord(npcRaw);
    add(id, id);
    add(npc.ID, id);
    add(npc.DisplayName, id);
    add(npc.Name, id);
    for (const alias of asArray(npc.Aliases))
      add(alias, id);
  }
  for (const [id, memberRaw] of Object.entries(asRecord(state.Familiar))) {
    const member = asRecord(memberRaw);
    add(id, id);
    add(member.ID, id);
    add(member.Name, id);
    add(member.DisplayName, id);
    for (const alias of asArray(member.Aliases))
      add(alias, id);
  }
  return aliases;
}
function canonicalActorRef(value, aliases) {
  const raw = text(value).trim();
  return aliases.get(lower(raw)) || raw;
}
function normalizeStateV158(input) {
  const raw = isRecord(input) ? clone(input) : createLegacyDefaultState();
  migrateProjectionPaths(raw);
  mergeDefaults(raw, clone(LEGACY_DEFAULT_STATE));
  const state = raw;
  const narrative = state.Narrative;
  normalizeOutfit(state.Mainchar);
  for (const member of Object.values(asRecord(state.Familiar))) {
    if (isRecord(member))
      normalizeOutfit(member);
  }
  const turn = Math.max(0, Math.trunc(Number(narrative.Turn) || 0));
  narrative.Turn = turn;
  narrative.NextNpcId = Math.max(1, Math.trunc(Number(narrative.NextNpcId) || 1));
  narrative.Scene.OpenLoops = uniqueStrings(narrative.Scene.OpenLoops).slice(-12);
  narrative.Scene.PresentNPCs = uniqueStrings(narrative.Scene.PresentNPCs).slice(0, 24);
  narrative.Scene.RelevantWorldKeys = uniqueStrings(narrative.Scene.RelevantWorldKeys).slice(0, 24);
  let highestNpcId = 0;
  for (const [id, npcRaw] of Object.entries(asRecord(narrative.NPCs))) {
    if (!isRecord(npcRaw))
      continue;
    const numericId = /^npc_\d{4,}$/.test(id) ? Number(id.slice(4)) : 0;
    if (Number.isFinite(numericId))
      highestNpcId = Math.max(highestNpcId, numericId);
    npcRaw.ID = id;
    npcRaw.Aliases = uniqueStrings(npcRaw.Aliases).slice(0, 8);
    if (!text(npcRaw.DisplayName).trim()) {
      const aliases = asArray(npcRaw.Aliases);
      const fallbackName = text(npcRaw.Name).trim() || text(aliases[0]).trim();
      if (fallbackName)
        npcRaw.DisplayName = fallbackName;
    }
    if (Array.isArray(npcRaw.CurrentThought))
      npcRaw.CurrentThought = npcRaw.CurrentThought.at(-1) || "";
    if (Array.isArray(npcRaw.Knowledge))
      npcRaw.Knowledge = npcRaw.Knowledge.slice(-20);
    else if (isRecord(npcRaw.Knowledge))
      npcRaw.Knowledge = trimRecord(npcRaw.Knowledge, 20);
    if (isRecord(npcRaw.Agenda)) {
      delete npcRaw.Agenda.History;
      delete npcRaw.Agenda.Log;
      delete npcRaw.Agenda.Diary;
      delete npcRaw.Agenda.Past;
    }
  }
  narrative.NextNpcId = Math.max(narrative.NextNpcId, highestNpcId + 1);
  const actorAliases = actorAliasMap(state);
  narrative.Scene.PresentNPCs = uniqueStrings(narrative.Scene.PresentNPCs.map((value) => canonicalActorRef(value, actorAliases))).slice(0, 24);
  for (const [relationId, relationRaw] of Object.entries(asRecord(narrative.Relationships))) {
    if (!isRecord(relationRaw))
      continue;
    const relation = inferRelationshipRefs(relationId, relationRaw);
    relation.A = canonicalActorRef(relation.A, actorAliases);
    relation.B = canonicalActorRef(relation.B, actorAliases);
    relation.Bond = clamp(relation.Bond, -100, 100);
    relation.Sparks = clamp(relation.Sparks, 0, 100);
    relation.Grudge = clamp(relation.Grudge, 0, 100);
    delete relation.History;
    delete relation.Log;
  }
  narrative.GM_Notes.Archive = archiveResolved(narrative.GM_Notes.Active, narrative.GM_Notes.Archive, turn, "");
  narrative.GM_Notes.Archive = trimRecord(narrative.GM_Notes.Archive, 30);
  narrative.Chekhov.Archive = archiveResolved(narrative.Chekhov.Active, narrative.Chekhov.Archive, turn, "");
  narrative.Chekhov.Archive = trimRecord(narrative.Chekhov.Archive, 50);
  narrative.Chekhov.AuditEvery = Math.max(4, Math.min(30, Math.trunc(Number(narrative.Chekhov.AuditEvery) || 8)));
  narrative.Chekhov.LastAuditTurn = Math.max(0, Math.trunc(Number(narrative.Chekhov.LastAuditTurn) || 0));
  narrative.WorldSim.Archive = archiveResolved(narrative.WorldSim.Threads, narrative.WorldSim.Archive, turn, "thread:");
  narrative.WorldSim.Archive = archiveResolved(narrative.WorldSim.Pressures, narrative.WorldSim.Archive, turn, "pressure:");
  narrative.WorldSim.Archive = trimRecord(narrative.WorldSim.Archive, 30);
  state.MVUStatMenu_DB_Ver = LEGACY_REDUCER_VERSION;
  state.GameStarted = Boolean(state.GameStarted);
  return state;
}
var CONDITION_SEVERITIES = /* @__PURE__ */ new Set(["low", "moderate", "high"]);
function compactStateText(value, limit = 320) {
  return text(value).trim().slice(0, limit);
}
function currentStatus(value) {
  return RESOLVED_STATUSES.has(lower(value)) ? "resolved" : "active";
}
function optionalTurn(value) {
  const turn = Math.trunc(Number(value));
  return Number.isFinite(turn) && turn >= 0 ? turn : void 0;
}
function normalizeConditions(value, limit) {
  const result = {};
  for (const [id, raw] of Object.entries(asRecord(value))) {
    if (Object.keys(result).length >= limit || !isRecord(raw))
      break;
    if (currentStatus(raw.Status) === "resolved")
      continue;
    const state = compactStateText(raw.State || raw.Name || raw.Label);
    if (!state)
      continue;
    const severityRaw = lower(raw.Severity);
    const entry = {
      State: state,
      Severity: CONDITION_SEVERITIES.has(severityRaw) ? severityRaw : "moderate",
      Status: "active"
    };
    const cause = compactStateText(raw.Cause);
    const clearWhen = compactStateText(raw.ClearWhen);
    const lastTouchedTurn = optionalTurn(raw.LastTouchedTurn);
    if (cause)
      entry.Cause = cause;
    if (clearWhen)
      entry.ClearWhen = clearWhen;
    if (lastTouchedTurn !== void 0)
      entry.LastTouchedTurn = lastTouchedTurn;
    result[id] = entry;
  }
  return result;
}
function normalizeInnerThreads(value, limit) {
  const result = {};
  for (const [id, raw] of Object.entries(asRecord(value))) {
    if (Object.keys(result).length >= limit || !isRecord(raw))
      break;
    if (currentStatus(raw.Status) === "resolved")
      continue;
    const subject = compactStateText(raw.Subject);
    const stance = compactStateText(raw.Stance);
    const tension = compactStateText(raw.Tension);
    if (!subject && !tension)
      continue;
    const entry = { Subject: subject, Stance: stance, Tension: tension, Status: "active" };
    const lastTouchedTurn = optionalTurn(raw.LastTouchedTurn);
    if (lastTouchedTurn !== void 0)
      entry.LastTouchedTurn = lastTouchedTurn;
    result[id] = entry;
  }
  return result;
}
function normalizeAgenda(value) {
  if (!isRecord(value) || currentStatus(value.Status) === "resolved")
    return void 0;
  const agenda = { Status: "active" };
  for (const key of ["CurrentGoal", "NextAction", "Deadline", "Location", "Pressure"]) {
    const current = compactStateText(value[key]);
    if (current)
      agenda[key] = current;
  }
  return Object.keys(agenda).length > 1 ? agenda : void 0;
}
function normalizeStateV160(input) {
  const legacy = normalizeStateV158(input);
  const raw = clone(legacy);
  mergeDefaults(raw, clone(DEFAULT_STATE_V160));
  const mainchar = asRecord(raw.Mainchar);
  const narrative = asRecord(raw.Narrative);
  delete mainchar.Mental_state;
  mainchar.Conditions = normalizeConditions(mainchar.Conditions, 8);
  delete narrative.Chekhov;
  const scene = asRecord(narrative.Scene);
  scene.OpenLoops = uniqueStrings(scene.OpenLoops).slice(-2);
  narrative.Scene = scene;
  const npcs = asRecord(narrative.NPCs);
  for (const npcRaw of Object.values(npcs)) {
    if (!isRecord(npcRaw))
      continue;
    delete npcRaw.CurrentThought;
    delete npcRaw.Mental_state;
    delete npcRaw.InternalThoughts;
    delete npcRaw.Thoughts;
    const agenda = normalizeAgenda(npcRaw.Agenda);
    if (agenda)
      npcRaw.Agenda = agenda;
    else
      delete npcRaw.Agenda;
  }
  narrative.NPCs = npcs;
  const familiar = asRecord(raw.Familiar);
  for (const memberRaw of Object.values(familiar)) {
    if (!isRecord(memberRaw))
      continue;
    delete memberRaw.Mental_state;
    delete memberRaw.CurrentThought;
    memberRaw.Conditions = normalizeConditions(memberRaw.Conditions, 8);
    memberRaw.MentalStates = normalizeConditions(memberRaw.MentalStates, 2);
    memberRaw.InnerThreads = normalizeInnerThreads(memberRaw.InnerThreads, 2);
    const agenda = normalizeAgenda(memberRaw.Agenda);
    if (agenda)
      memberRaw.Agenda = agenda;
    else
      delete memberRaw.Agenda;
  }
  raw.Familiar = familiar;
  raw.Narrative = narrative;
  raw.MVUStatMenu_DB_Ver = V160_REDUCER_VERSION;
  return raw;
}
var LEGACY_FAMILIAR_BIOGRAPHY_FIELDS = [
  "Hair_Style",
  "Personality",
  "Physical_Features",
  "ExSkill",
  "Bio",
  "Biography"
];
function normalizePhysiology(value, date, time, legacyValue) {
  const source = asRecord(value);
  const legacy = asRecord(legacyValue);
  const read = (field) => source[field] !== void 0 ? source[field] : legacy[field];
  const bounded = (field) => clamp(read(field), 0, 10);
  const last = asRecord(source.LastPhysAt ?? legacy.LastPhysAt);
  const result = {
    Hunger: bounded("Hunger"),
    Thirst: bounded("Thirst"),
    Bladder: bounded("Bladder"),
    // Ten denotes the orgasm event itself; a persisted value is always its
    // post-event/ongoing state, capped at the pre-event handoff threshold.
    Arousal: Math.min(9, bounded("Arousal")),
    LastPhysAt: {
      Date: text(last.Date).trim() || text(date).trim(),
      Time: text(last.Time).trim() || text(time).trim()
    }
  };
  const reproductive = asRecord(source.Reproductive);
  const legacyReproductive = asRecord(legacy.Reproductive);
  const semenMl = source.SemenMl ?? reproductive.SemenMl ?? legacy.SemenMl ?? legacyReproductive.SemenMl;
  const capacityMl = source.SemenCapacityMl ?? reproductive.SemenCapacityMl ?? legacy.SemenCapacityMl ?? legacyReproductive.SemenCapacityMl;
  if (semenMl !== void 0 || capacityMl !== void 0) {
    const capacity = Number(capacityMl);
    const normalizedCapacity = Number.isFinite(capacity) && capacity >= 0 ? capacity : null;
    const semen = Number(semenMl);
    const normalizedSemen = Number.isFinite(semen) && semen >= 0 ? normalizedCapacity === null ? semen : Math.min(semen, normalizedCapacity) : null;
    result.Reproductive = { SemenMl: normalizedSemen, SemenCapacityMl: normalizedCapacity };
  }
  return result;
}
function stripRetiredErectionTracking(value) {
  if (Array.isArray(value))
    return value.map(stripRetiredErectionTracking);
  if (!isRecord(value))
    return value;
  return Object.fromEntries(Object.entries(value).filter(([key]) => key !== "ErectionCapacity" && key !== "ErectionLevel").map(([key, child]) => [key, stripRetiredErectionTracking(child)]));
}
function legacyHphPhysiology(value, actorId, player = false) {
  const hph = asRecord(value);
  const aliases = player ? ["player", "mainchar", "user", "{{user}}"] : [actorId, "familiar:" + actorId];
  for (const alias of aliases) {
    const physiology = asRecord(asRecord(hph[alias]).Physiology);
    if (Object.keys(physiology).length)
      return physiology;
  }
  return {};
}
function normalizeHph(value) {
  const normalized = {};
  for (const [ownerId, ownerRaw] of Object.entries(asRecord(value))) {
    const owner = asRecord(ownerRaw);
    const next = {};
    for (const field of ["Penis", "Scrotum", "Sex"]) {
      if (owner[field] !== void 0)
        next[field] = stripRetiredErectionTracking(owner[field]);
    }
    if (Object.keys(next).length)
      normalized[ownerId] = next;
  }
  return Object.keys(normalized).length ? normalized : void 0;
}
function normalizeStateV170(input) {
  const v160 = normalizeStateV160(input);
  const raw = clone(v160);
  const world = asRecord(raw.World);
  const date = tupleValue(world.Date);
  const time = tupleValue(world.Time);
  const narrative = asRecord(raw.Narrative);
  const scene = asRecord(narrative.Scene);
  const mainchar = asRecord(raw.Mainchar);
  mainchar.Physiology = normalizePhysiology(mainchar.Physiology, date, time, legacyHphPhysiology(scene.HPH, "player", true));
  const familiar = asRecord(raw.Familiar);
  for (const [familiarId, memberRaw] of Object.entries(familiar)) {
    if (!isRecord(memberRaw))
      continue;
    for (const field of LEGACY_FAMILIAR_BIOGRAPHY_FIELDS)
      delete memberRaw[field];
    if (memberRaw.CurrentHairstyle !== void 0) {
      const current = text(tupleValue(memberRaw.CurrentHairstyle)).trim();
      if (current)
        memberRaw.CurrentHairstyle = [current, "Current Hairstyle"];
      else
        delete memberRaw.CurrentHairstyle;
    }
    memberRaw.Physiology = normalizePhysiology(memberRaw.Physiology, date, time, legacyHphPhysiology(scene.HPH, familiarId));
  }
  raw.Familiar = familiar;
  const hph = normalizeHph(scene.HPH);
  if (hph)
    scene.HPH = hph;
  else
    delete scene.HPH;
  narrative.Scene = scene;
  raw.Narrative = narrative;
  raw.MVUStatMenu_DB_Ver = V170_REDUCER_VERSION;
  return raw;
}
function normalizeStateV180(input) {
  const state = normalizeStateV170(input);
  for (const actor of [state.Mainchar, ...Object.values(asRecord(state.Familiar))]) {
    if (isRecord(actor))
      actor.Outfit = flattenOutfit(actor.Outfit);
  }
  state.MVUStatMenu_DB_Ver = V180_REDUCER_VERSION;
  return state;
}
function keepV190Fields(input) {
  const kept = [];
  const root = asRecord(input);
  const visit = (owner, actor) => {
    for (const container of ["Conditions", "MentalStates"]) {
      for (const [key, raw] of Object.entries(asRecord(asRecord(owner)[container]))) {
        if (isRecord(raw) && raw.Mods !== void 0)
          kept.push({ actor, container, key, field: "Mods", value: clone(raw.Mods) });
      }
    }
    const physiology = asRecord(asRecord(owner).Physiology);
    for (const field of ["Rates", "Slept"]) {
      if (physiology[field] !== void 0)
        kept.push({ actor, container: "Physiology", field, value: clone(physiology[field]) });
    }
  };
  visit(root.Mainchar, ["Mainchar"]);
  for (const [id, member] of Object.entries(asRecord(root.Familiar)))
    visit(member, ["Familiar", id]);
  return kept;
}
function normalizeState(input) {
  const kept = keepV190Fields(input);
  const state = normalizeStateV180(input);
  for (const { actor, container, key, field, value } of kept) {
    const owner = actor[0] === "Mainchar" ? state.Mainchar : asRecord(asRecord(state.Familiar)[actor[1]]);
    const holder = asRecord(owner[container]);
    const target = key === void 0 ? holder : asRecord(holder[key]);
    if (owner[container] !== void 0 && (key === void 0 || isRecord(holder[key])))
      target[field] = value;
  }
  migrateToV190(state);
  state.MVUStatMenu_DB_Ver = STATE_SCHEMA_VERSION;
  return state;
}

// dist/src/shared/projection.js
function recordTurn2(record) {
  if (!isRecord(record))
    return 0;
  return Number(record.ResolvedTurn ?? record.LastTouchedTurn ?? record.LastShiftTurn ?? record.Turn ?? 0) || 0;
}
function priority(record) {
  const raw = record.Priority;
  if (typeof raw === "number")
    return raw;
  const value = lower(raw);
  if (value === "critical")
    return 5;
  if (value === "high" || value === "hot")
    return 4;
  if (value === "medium" || value === "warm")
    return 2;
  if (value === "low" || value === "cold")
    return 1;
  return 0;
}
function intersects(left, right) {
  const target = new Set(asArray(right).map(text));
  return asArray(left).some((value) => target.has(text(value)));
}
function candidateScore(record, context) {
  if (!isRecord(record))
    return -1;
  let score = priority(record);
  const actors2 = asArray(record.Actors ?? record.NPCs ?? record.Participants);
  const locations = asArray(record.Locations ?? record.LocationKeys ?? (record.Location ? [record.Location] : []));
  if (intersects(actors2, context.actorIds))
    score += 4;
  if (locations.some((value) => lower(value) === context.location))
    score += 4;
  const earliest = Number(record.EarliestTurn ?? record.DeadlineTurn ?? 0) || 0;
  if (earliest && earliest <= context.turn)
    score += 3;
  if (["ready", "active", "triggered", "urgent", "hot"].includes(lower(record.Status)))
    score += 2;
  const nextPressure = text(record.next_pressure ?? record.NextPressure ?? record.NextAction ?? record.NextBeat).trim();
  if (nextPressure)
    score += 2;
  const touched2 = recordTurn2(record);
  if (touched2 > 0 && context.turn >= touched2 && context.turn - touched2 <= 4)
    score += 1;
  return score;
}
function pickCandidates(record, context, limit, minimum) {
  return Object.fromEntries(Object.entries(asRecord(record)).map(([id, value]) => [id, value, candidateScore(value, context)]).filter((item) => item[2] >= minimum).sort((a, b) => b[2] - a[2] || recordTurn2(b[1]) - recordTurn2(a[1])).slice(0, limit).map(([id, value]) => [id, clone(value)]));
}
function compactNpcIndex(record, limit) {
  return Object.values(asRecord(record)).slice(0, limit).map((npcRaw) => {
    const npc = asRecord(npcRaw);
    return { ID: npc.ID || "", DisplayName: npc.DisplayName || npc.Name || "", Location: npc.Location || "", Status: npc.Status || "" };
  });
}
function pickWorldCalc(state, relevantKeys) {
  const source = asRecord(state.World_Calc);
  const result = { Factions: {}, Locations: {}, Ruins: {}, Events: {} };
  const keys = new Set(asArray(relevantKeys).map(lower));
  const currentLocation = lower(tupleValue(state.World.Location));
  for (const section of Object.keys(result)) {
    const entries = Object.entries(asRecord(source[section]));
    const selected = entries.filter(([key, valueRaw]) => {
      const value = asRecord(valueRaw);
      if (keys.has(lower(key)))
        return true;
      if (section === "Locations" && currentLocation && (lower(key) === currentLocation || currentLocation.includes(lower(key))))
        return true;
      return ["active", "urgent", "hot"].includes(lower(value.Status));
    });
    const fallback = entries.length <= 6 ? entries : [];
    result[section] = Object.fromEntries((selected.length ? selected : fallback).slice(0, 8).map(([key, value]) => [key, clone(value)]));
  }
  return result;
}
function selectActors(state) {
  const narrative = state.Narrative;
  const scene = narrative.Scene;
  const turn = narrative.Turn;
  const location = lower(scene.LocationKey || tupleValue(state.World.Location));
  const explicitHot = new Set(asArray(scene.PresentNPCs).map(text));
  for (const [id, npcRaw] of Object.entries(asRecord(narrative.NPCs))) {
    const npc = asRecord(npcRaw);
    if (npc.IsPresent === true || lower(npc.Temperature) === "hot")
      explicitHot.add(id);
  }
  const familiarHot = {};
  const familiarCold = [];
  for (const [id, memberRaw] of Object.entries(asRecord(state.Familiar))) {
    const member = asRecord(memberRaw);
    if (tupleValue(member.Is_present) === true || tupleValue(member.Is_in_battle_team) === true || explicitHot.has(id))
      familiarHot[id] = clone(member);
    else
      familiarCold.push({ ID: id, Name: tupleValue(member.Name) || id, Location: tupleValue(member.Location) || "" });
  }
  const hot = {};
  const warmPool = {};
  for (const [id, npc] of Object.entries(asRecord(narrative.NPCs))) {
    if (explicitHot.has(id))
      hot[id] = clone(npc);
    else
      warmPool[id] = npc;
  }
  const context = { actorIds: [...explicitHot, "player"], location, turn };
  const warm = pickCandidates(warmPool, context, 6, 2);
  const relevantIds = /* @__PURE__ */ new Set([...Object.keys(hot), ...Object.keys(warm), ...Object.keys(familiarHot), "player"]);
  const relationships = Object.fromEntries(Object.entries(asRecord(narrative.Relationships)).filter(([, valueRaw]) => {
    const value = asRecord(valueRaw);
    return relevantIds.has(text(value.A)) || relevantIds.has(text(value.B));
  }).map(([key, value]) => [key, clone(value)]));
  return { narrative, scene, turn, familiarHot, familiarCold, hot, warm, context, relationships };
}
function makeBaseView(state, selected, gmNotes, threads, pressures) {
  const { narrative, scene, turn, familiarHot, familiarCold, hot, warm, relationships } = selected;
  return {
    Version: state.MVUStatMenu_DB_Ver,
    World: clone(state.World),
    World_Calc: pickWorldCalc(state, scene.RelevantWorldKeys),
    Mainchar: clone(state.Mainchar),
    Familiar: familiarHot,
    Narrative: {
      Turn: turn,
      NextNpcId: narrative.NextNpcId,
      Scene: clone(scene),
      NPCs: { ...hot, ...warm },
      Relationships: relationships,
      GM_Notes: { Active: gmNotes },
      WorldSim: { Threads: threads, Pressures: pressures, LastShift: narrative.WorldSim.LastShift || "" }
    },
    ProjectionMeta: {
      ReadOnly: true,
      WorldCounts: Object.fromEntries(["Factions", "Locations", "Ruins", "Events"].map((key) => [key, Object.keys(asRecord(state.World_Calc[key])).length])),
      FamiliarCount: Object.keys(asRecord(state.Familiar)).length,
      FamiliarColdCount: familiarCold.length,
      NPCColdCount: Math.max(0, Object.keys(narrative.NPCs).length - Object.keys(hot).length - Object.keys(warm).length),
      GMNotesActiveCount: Object.keys(narrative.GM_Notes.Active).length,
      RelationshipCount: Object.keys(narrative.Relationships).length,
      RelationshipProjectedCount: Object.keys(relationships).length,
      WorldSimThreadProjectedCount: Object.keys(threads).length,
      WorldSimPressureProjectedCount: Object.keys(pressures).length,
      WorldSimColdCount: Math.max(0, Object.keys(narrative.WorldSim.Threads).length + Object.keys(narrative.WorldSim.Pressures).length - Object.keys(threads).length - Object.keys(pressures).length)
    }
  };
}
function addIndexes(view, state, selected, includeChekhov, chekhovActive) {
  const { narrative, familiarCold } = selected;
  const meta = asRecord(view.ProjectionMeta);
  meta.NPCIndex = compactNpcIndex(narrative.NPCs, 24);
  meta.FamiliarIndex = familiarCold.slice(0, 16);
  meta.GMNotesIndex = Object.entries(asRecord(narrative.GM_Notes.Active)).slice(0, 20).map(([id, valueRaw]) => {
    const value = asRecord(valueRaw);
    return { ID: id, Subject: value.Subject || value.Title || "", Status: value.Status || "", Priority: value.Priority || "" };
  });
  if (includeChekhov) {
    meta.ChekhovIndex = Object.entries(asRecord(chekhovActive)).slice(0, 30).map(([id, valueRaw]) => {
      const value = asRecord(valueRaw);
      return { ID: id, Hint: value.IndexHint || value.Setup || "", Status: value.Status || "", Priority: value.Priority || "" };
    });
  }
}
function buildModernPromptView(state, options) {
  const selected = selectActors(state);
  const { narrative, scene, context } = selected;
  const noteCandidates = pickCandidates(narrative.GM_Notes.Active, context, 6, 1);
  const threadCandidates = pickCandidates(narrative.WorldSim.Threads, context, 6, 1);
  const pressureCandidates = pickCandidates(narrative.WorldSim.Pressures, context, 6, 1);
  const view = makeBaseView(state, selected, noteCandidates, threadCandidates, pressureCandidates);
  if (scene.Changed)
    addIndexes(view, state, selected, false);
  if (options.consumeAudit)
    narrative.Scene.Changed = false;
  return { state, view };
}
function buildPromptViewV160(input, options = {}) {
  return buildModernPromptView(normalizeStateV160(input), options);
}
function buildPromptViewV170(input, options = {}) {
  return buildUnfilteredPromptView(normalizeStateV170(input), options);
}
function buildPromptViewV180(input, options = {}) {
  return buildUnfilteredPromptView(normalizeStateV180(input), options);
}
function plainValues(actor) {
  return Object.fromEntries(Object.entries(actor).map(([key, value]) => [key, Array.isArray(value) && value.length === 2 && typeof value[1] === "string" && !isRecord(value[0]) && !Array.isArray(value[0]) && key !== "Aliases" && key !== "Knowledge" ? value[0] : value]));
}
function hasContent(value) {
  if (Array.isArray(value))
    return value.some(hasContent);
  if (isRecord(value))
    return Object.values(value).some(hasContent);
  return value !== void 0 && value !== null && value !== "";
}
function markDue(collection, state) {
  const calendar = normalizeCalendar(asRecord(state.World).Calendar);
  const time = parseClock(tupleValue(state.World.Time));
  if (!calendar.Today || time === null)
    return;
  const now = dayNumber(calendar, calendar.Today) * 1440 + time;
  for (const raw of Object.values(asRecord(collection))) {
    if (!isRecord(raw))
      continue;
    const due = raw.DueAt;
    const dueDate = isRecord(due) ? text(due.Date) : text(due);
    const dueTime = isRecord(due) ? parseClock(due.Time) ?? 0 : parseClock(due) ?? 0;
    const date = dueDate ? parseDate(calendar, dueDate, calendar.Today) : null;
    if (date && dayNumber(calendar, date) * 1440 + dueTime <= now)
      raw.Due = true;
  }
}
function actorView(raw) {
  const actor = clone(asRecord(raw));
  delete actor.Image;
  delete actor.Is_present;
  const physiology = asRecord(actor.Physiology);
  delete physiology.LastPhysAt;
  for (const need of ["Hunger", "Thirst", "Bladder"]) {
    if (typeof physiology[need] === "number")
      physiology[need] = Math.round(Number(physiology[need]) * 10) / 10;
  }
  if (isRecord(physiology.Reproductive) && typeof physiology.Reproductive.SemenMl === "number") {
    physiology.Reproductive.SemenMl = Math.round(Number(physiology.Reproductive.SemenMl));
  }
  if (!["pending"].includes(lower(tupleValue(actor.Starting_weapon_status)))) {
    delete actor.Starting_weapon_request;
    delete actor.Starting_weapon_status;
  }
  if (!hasContent(actor.Real_estate))
    delete actor.Real_estate;
  for (const key of ["Buffs", "Quests", "Skills", "Inventory", "Equipment"])
    if (isRecord(actor[key]) && !Object.keys(actor[key]).length)
      delete actor[key];
  return plainValues(actor);
}
function buildPromptView(input, _options = {}) {
  const state = normalizeState(input);
  const world = state.World;
  const narrative = state.Narrative;
  const scene = { Focus: clone(narrative.Scene.Focus) };
  if (narrative.Scene.HPH !== void 0)
    scene.HPH = clone(narrative.Scene.HPH);
  const mainchar = actorView(state.Mainchar);
  markDue(mainchar.Quests, state);
  const notes = clone(asRecord(narrative.GM_Notes.Active));
  markDue(notes, state);
  const view = {
    World: { Date: tupleValue(world.Date), Time: tupleValue(world.Time), Location: tupleValue(world.Location), Weather: tupleValue(world.Weather) },
    World_Calc: { Factions: clone(state.World_Calc.Factions), Locations: clone(state.World_Calc.Locations), Events: clone(state.World_Calc.Events) },
    Mainchar: mainchar,
    Familiar: Object.fromEntries(Object.entries(asRecord(state.Familiar)).map(([id, member]) => [id, actorView(member)])),
    Narrative: {
      NextNpcId: narrative.NextNpcId,
      Scene: scene,
      NPCs: clone(narrative.NPCs),
      Relationships: clone(narrative.Relationships),
      GM_Notes: { Active: notes }
    }
  };
  return { state, view };
}
function buildUnfilteredPromptView(normalized, options) {
  const prepared = buildModernPromptView(normalized, options);
  const { state, view } = prepared;
  const narrative = state.Narrative;
  const viewNarrative = asRecord(view.Narrative);
  const meta = asRecord(view.ProjectionMeta);
  view.World_Calc = clone(state.World_Calc);
  view.Familiar = clone(state.Familiar);
  viewNarrative.NPCs = clone(narrative.NPCs);
  viewNarrative.Relationships = clone(narrative.Relationships);
  viewNarrative.GM_Notes = clone(narrative.GM_Notes);
  viewNarrative.WorldSim = clone(narrative.WorldSim);
  meta.FilteringDisabled = true;
  meta.FamiliarColdCount = 0;
  meta.NPCColdCount = 0;
  meta.RelationshipProjectedCount = Object.keys(asRecord(narrative.Relationships)).length;
  meta.WorldSimThreadProjectedCount = Object.keys(asRecord(narrative.WorldSim.Threads)).length;
  meta.WorldSimPressureProjectedCount = Object.keys(asRecord(narrative.WorldSim.Pressures)).length;
  meta.WorldSimColdCount = 0;
  delete meta.NPCIndex;
  delete meta.FamiliarIndex;
  delete meta.GMNotesIndex;
  return prepared;
}
function buildPromptViewV158(input, options = {}) {
  const state = normalizeStateV158(input);
  const selected = selectActors(state);
  const { narrative, scene, turn, context } = selected;
  const legacyNarrative = narrative;
  const chekhov = asRecord(legacyNarrative.Chekhov);
  const auditEvery = Number(chekhov.AuditEvery) || 8;
  const auditDue = turn - (Number(chekhov.LastAuditTurn) || 0) >= auditEvery;
  const chekhovCandidates = pickCandidates(chekhov.Active, context, 8, 2);
  const noteCandidates = pickCandidates(narrative.GM_Notes.Active, context, 6, 1);
  const threadCandidates = pickCandidates(narrative.WorldSim.Threads, context, 6, 1);
  const pressureCandidates = pickCandidates(narrative.WorldSim.Pressures, context, 6, 1);
  const view = makeBaseView(state, selected, noteCandidates, threadCandidates, pressureCandidates);
  const viewNarrative = asRecord(view.Narrative);
  viewNarrative.Chekhov = { Active: chekhovCandidates, AuditEvery: auditEvery, LastAuditTurn: Number(chekhov.LastAuditTurn) || 0 };
  const meta = asRecord(view.ProjectionMeta);
  meta.ChekhovAuditDue = auditDue;
  meta.ChekhovActiveCount = Object.keys(asRecord(chekhov.Active)).length;
  meta.ChekhovArchiveCount = Object.keys(asRecord(chekhov.Archive)).length;
  if (auditDue || scene.Changed)
    addIndexes(view, state, selected, true, chekhov.Active);
  if (options.consumeAudit) {
    if (auditDue)
      chekhov.LastAuditTurn = turn;
    narrative.Scene.Changed = false;
  }
  return { state, view };
}

// dist/src/shared/projection-registry.js
var ProjectionRegistry = class {
  implementations = /* @__PURE__ */ new Map();
  register(implementation) {
    if (this.implementations.has(implementation.version))
      throw new Error("Projection version already registered: " + implementation.version);
    this.implementations.set(implementation.version, implementation);
  }
  get(version) {
    const implementation = this.implementations.get(version);
    if (!implementation)
      throw new Error("Unknown projection version: " + version);
    return implementation;
  }
};
var legacyProjectionV158 = {
  version: LEGACY_PROJECTION_VERSION,
  build: (state) => buildPromptViewV158(state, { consumeAudit: false }).view
};
var projectionV160 = {
  version: V160_PROJECTION_VERSION,
  build: (state) => buildPromptViewV160(state, { consumeAudit: false }).view
};
var projectionV170 = {
  version: V170_PROJECTION_VERSION,
  build: (state) => buildPromptViewV170(state, { consumeAudit: false }).view
};
var projectionV180 = {
  version: V180_PROJECTION_VERSION,
  build: (state) => buildPromptViewV180(state, { consumeAudit: false }).view
};
var currentProjectionV190 = {
  version: CURRENT_PROJECTION_VERSION,
  build: (state) => buildPromptView(state, { consumeAudit: false }).view
};
function createProjectionRegistry() {
  const registry = new ProjectionRegistry();
  registry.register(legacyProjectionV158);
  registry.register(projectionV160);
  registry.register(projectionV170);
  registry.register(projectionV180);
  registry.register(currentProjectionV190);
  return registry;
}

// dist/src/shared/state-validate.js
var SEVERITIES = /* @__PURE__ */ new Set(["low", "moderate", "high"]);
function validateCommonState(state) {
  const errors = [];
  if (!isRecord(state))
    return ["stat_data is not an object"];
  const world = asRecord(state.World);
  for (const key of REQUIRED_WORLD_TUPLES) {
    if (!isLabeledTuple(world[key]))
      errors.push("World." + key + " is not a labeled tuple");
  }
  const mc = asRecord(state.Mainchar);
  for (const key of REQUIRED_MAINCHAR_TUPLES) {
    if (!isLabeledTuple(mc[key]))
      errors.push("Mainchar." + key + " is not a labeled tuple");
  }
  const narrative = state.Narrative;
  if (!isRecord(narrative))
    return [.../* @__PURE__ */ new Set([...errors, "Narrative is missing"])];
  const npcs = asRecord(narrative.NPCs);
  const familiarIds = new Set(Object.keys(asRecord(state.Familiar)));
  let highest = 0;
  for (const id of Object.keys(npcs)) {
    if (!/^npc_\d{4,}$/.test(id))
      errors.push("Invalid NPC ID: " + id);
    const number = Number(id.slice(4));
    if (Number.isFinite(number))
      highest = Math.max(highest, number);
    if (isRecord(npcs[id]) && npcs[id].ID !== id)
      errors.push("NPC ID mismatch: " + id);
  }
  if (!Number.isInteger(narrative.NextNpcId) || Number(narrative.NextNpcId) <= highest) {
    errors.push("NextNpcId was not advanced atomically");
  }
  for (const idRaw of asArray(asRecord(narrative.Scene).PresentNPCs)) {
    const id = text(idRaw);
    if (!npcs[id] && !familiarIds.has(id))
      errors.push("PresentNPCs references a missing actor: " + id);
  }
  for (const [id, relation] of Object.entries(asRecord(narrative.Relationships))) {
    if (!isRecord(relation)) {
      errors.push("Relationship is not an object: " + id);
      continue;
    }
    for (const side of ["A", "B"]) {
      if (!text(relation[side]))
        errors.push("Relationship " + id + " has an empty " + side);
    }
  }
  return errors;
}
function validateConditionCollection(value, path2, limit, errors) {
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  const entries = Object.entries(value);
  if (entries.length > limit)
    errors.push(path2 + " exceeds its active-entry limit of " + limit);
  for (const [id, raw] of entries) {
    if (!isRecord(raw)) {
      errors.push(path2 + "." + id + " is not an object");
      continue;
    }
    if (!text(raw.State).trim())
      errors.push(path2 + "." + id + ".State is empty");
    if (!SEVERITIES.has(lower(raw.Severity)))
      errors.push(path2 + "." + id + ".Severity is invalid");
    if (lower(raw.Status) !== "active")
      errors.push(path2 + "." + id + ".Status must be active");
  }
}
function validateInnerThreadCollection(value, path2, limit, errors) {
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  const entries = Object.entries(value);
  if (entries.length > limit)
    errors.push(path2 + " exceeds its active-entry limit of " + limit);
  for (const [id, raw] of entries) {
    if (!isRecord(raw)) {
      errors.push(path2 + "." + id + " is not an object");
      continue;
    }
    if (!text(raw.Subject).trim() && !text(raw.Tension).trim())
      errors.push(path2 + "." + id + " has no subject or tension");
    if (lower(raw.Status) !== "active")
      errors.push(path2 + "." + id + ".Status must be active");
  }
}
function validateAgenda(value, path2, errors) {
  if (value === void 0)
    return;
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  if (lower(value.Status) !== "active")
    errors.push(path2 + ".Status must be active");
  if (!["CurrentGoal", "NextAction", "Deadline", "Location", "Pressure"].some((key) => text(value[key]).trim())) {
    errors.push(path2 + " has no actionable field");
  }
}
function validateStateV158(state) {
  return [...new Set(validateCommonState(state))];
}
function validateStateV160(state) {
  const errors = validateCommonState(state);
  if (!isRecord(state))
    return [...new Set(errors)];
  const mainchar = asRecord(state.Mainchar);
  if (mainchar.Mental_state !== void 0)
    errors.push("Mainchar.Mental_state is deprecated; use Mainchar.Conditions");
  validateConditionCollection(mainchar.Conditions, "Mainchar.Conditions", 8, errors);
  const narrative = asRecord(state.Narrative);
  if (narrative.Chekhov !== void 0)
    errors.push("Narrative.Chekhov is retired");
  const npcs = asRecord(narrative.NPCs);
  for (const [id, raw] of Object.entries(npcs)) {
    if (!isRecord(raw))
      continue;
    for (const field of ["CurrentThought", "Mental_state", "InternalThoughts", "Thoughts"]) {
      if (raw[field] !== void 0)
        errors.push("Narrative.NPCs." + id + "." + field + " is not a supported persistent field");
    }
    validateAgenda(raw.Agenda, "Narrative.NPCs." + id + ".Agenda", errors);
  }
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (!isRecord(raw)) {
      errors.push("Familiar." + id + " is not an object");
      continue;
    }
    for (const field of ["CurrentThought", "Mental_state", "InternalThoughts", "Thoughts"]) {
      if (raw[field] !== void 0)
        errors.push("Familiar." + id + "." + field + " is not a supported persistent field");
    }
    validateConditionCollection(raw.Conditions, "Familiar." + id + ".Conditions", 8, errors);
    validateConditionCollection(raw.MentalStates, "Familiar." + id + ".MentalStates", 2, errors);
    validateInnerThreadCollection(raw.InnerThreads, "Familiar." + id + ".InnerThreads", 2, errors);
    validateAgenda(raw.Agenda, "Familiar." + id + ".Agenda", errors);
  }
  return [...new Set(errors)];
}
function validatePhysiology(value, path2, errors) {
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  for (const field of ["Hunger", "Thirst", "Bladder", "Arousal"]) {
    const number = Number(value[field]);
    const upper = field === "Arousal" ? 9 : 10;
    if (!Number.isFinite(number) || number < 0 || number > upper)
      errors.push(path2 + "." + field + " must be a finite 0\u2013" + upper + " number");
  }
  const last = asRecord(value.LastPhysAt);
  if (!text(last.Date).trim() || !text(last.Time).trim())
    errors.push(path2 + ".LastPhysAt must contain Date and Time");
  if (value.Reproductive !== void 0) {
    const reproductive = asRecord(value.Reproductive);
    for (const field of ["SemenMl", "SemenCapacityMl"]) {
      if (reproductive[field] !== null && (!Number.isFinite(Number(reproductive[field])) || Number(reproductive[field]) < 0)) {
        errors.push(path2 + ".Reproductive." + field + " must be null or a non-negative number");
      }
    }
    const semen = reproductive.SemenMl;
    const capacity = reproductive.SemenCapacityMl;
    if (semen !== null && capacity !== null && Number(semen) > Number(capacity)) {
      errors.push(path2 + ".Reproductive.SemenMl cannot exceed SemenCapacityMl");
    }
  }
}
function validateHphGeometry(value, path2, errors) {
  if (value === void 0)
    return;
  if (!isRecord(value)) {
    errors.push(path2 + " is not an object");
    return;
  }
  for (const [ownerId, owner] of Object.entries(value)) {
    if (!isRecord(owner)) {
      errors.push(path2 + "." + ownerId + " is not an object");
      continue;
    }
    for (const field of ["Physiology", "ErectionCapacity", "ErectionLevel"]) {
      if (owner[field] !== void 0)
        errors.push(path2 + "." + ownerId + "." + field + " is retired; HPH stores geometry only");
    }
  }
}
function validateStateV170(state) {
  const errors = validateStateV160(state);
  if (!isRecord(state))
    return [...new Set(errors)];
  const mainchar = asRecord(state.Mainchar);
  validatePhysiology(mainchar.Physiology, "Mainchar.Physiology", errors);
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (!isRecord(raw))
      continue;
    validatePhysiology(raw.Physiology, "Familiar." + id + ".Physiology", errors);
    if (raw.CurrentHairstyle !== void 0 && !isLabeledTuple(raw.CurrentHairstyle)) {
      errors.push("Familiar." + id + ".CurrentHairstyle is not a labeled tuple");
    }
    for (const field of ["Hair_Style", "Personality", "Physical_Features", "ExSkill", "Bio", "Biography"]) {
      if (raw[field] !== void 0)
        errors.push("Familiar." + id + "." + field + " is retired; use character sources or CurrentHairstyle");
    }
  }
  validateHphGeometry(asRecord(state.Narrative).Scene && asRecord(asRecord(state.Narrative).Scene).HPH, "Narrative.Scene.HPH", errors);
  return [...new Set(errors)];
}
function validateStateV180(state) {
  const errors = validateStateV170(state);
  if (!isRecord(state))
    return errors;
  validateOutfit(asRecord(state.Mainchar).Outfit, "Mainchar.Outfit", errors);
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (isRecord(raw))
      validateOutfit(raw.Outfit, "Familiar." + id + ".Outfit", errors);
  }
  return [...new Set(errors)];
}
var RETIRED_V190 = [
  [["Narrative", "WorldSim"], "processes live in GM_Notes.Active"],
  [["World_Calc", "Ruins"], "ruins are locations with Ruin: true"],
  [["Mainchar", "Talents"], "talents are skills with Passive: true"],
  [["Mainchar", "Ailments"], "ailments are conditions"]
];
function validateState(state) {
  const errors = validateStateV180(state);
  if (!isRecord(state))
    return errors;
  for (const [path2, owner] of RETIRED_V190) {
    let value = state;
    for (const part of path2)
      value = asRecord(value)[part];
    if (value !== void 0)
      errors.push(path2.join(".") + " is retired: " + owner);
  }
  const scene = asRecord(asRecord(state.Narrative).Scene);
  if (!isRecord(scene.Focus))
    errors.push("Narrative.Scene.Focus must be a record of who is here");
  else
    for (const [key, value] of Object.entries(scene.Focus))
      if (typeof value !== "string")
        errors.push("Narrative.Scene.Focus." + key + " must be text");
  for (const field of ["LastBeat", "OpenLoops", "PresentNPCs", "LocationKey", "RelevantWorldKeys"]) {
    if (scene[field] !== void 0)
      errors.push("Narrative.Scene." + field + " is retired");
  }
  for (const [id, raw] of Object.entries(asRecord(state.Familiar))) {
    if (!isRecord(raw))
      continue;
    for (const field of ["Talents", "Ailments", "Affection"])
      if (raw[field] !== void 0)
        errors.push("Familiar." + id + "." + field + " is retired");
  }
  for (const [id, raw] of Object.entries(asRecord(asRecord(state.Narrative).Relationships))) {
    if (isRecord(raw) && raw.LastShift !== void 0)
      errors.push("Narrative.Relationships." + id + ".LastShift is retired");
  }
  const calendar = asRecord(asRecord(state.World).Calendar);
  if (!asArray(calendar.Months).length || !asArray(calendar.Weekdays).length)
    errors.push("World.Calendar needs months and weekdays");
  return [...new Set(errors)];
}

// dist/src/shared/reducer-registry.js
var UNKNOWN_REDUCER = "Unknown reducer version: ";
var ReducerRegistry = class {
  implementations = /* @__PURE__ */ new Map();
  register(implementation) {
    if (this.implementations.has(implementation.version))
      throw new Error("Reducer version already registered: " + implementation.version);
    this.implementations.set(implementation.version, implementation);
  }
  get(version) {
    const implementation = this.implementations.get(version);
    if (!implementation)
      throw new Error(UNKNOWN_REDUCER + version);
    return implementation;
  }
};
var legacyReducerV158 = {
  version: LEGACY_REDUCER_VERSION,
  normalize: (input) => normalizeStateV158(input),
  validate: validateStateV158
};
var reducerV160 = {
  version: V160_REDUCER_VERSION,
  normalize: normalizeStateV160,
  validate: validateStateV160
};
var reducerV170 = {
  version: V170_REDUCER_VERSION,
  normalize: normalizeStateV170,
  validate: validateStateV170
};
var reducerV180 = {
  version: V180_REDUCER_VERSION,
  normalize: normalizeStateV180,
  validate: validateStateV180
};
var currentReducerV190 = {
  version: CURRENT_REDUCER_VERSION,
  normalize: normalizeState,
  validate: validateState
};
function createReducerRegistry() {
  const registry = new ReducerRegistry();
  registry.register(legacyReducerV158);
  registry.register(reducerV160);
  registry.register(reducerV170);
  registry.register(reducerV180);
  registry.register(currentReducerV190);
  return registry;
}

// dist/src/shared/domain/tuple-paths.js
var WORLD_LABELED_FIELDS = /* @__PURE__ */ new Set([
  "Date",
  "Time",
  "Location",
  "Weather"
]);
var CHARACTER_LABELED_FIELDS = /* @__PURE__ */ new Set([
  "Name",
  "Image",
  "Race",
  "Age",
  "Gender",
  "Occupation",
  "Level",
  "Exp",
  "Core-points",
  "Strength",
  "Agility",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Charisma",
  "Hp_curr",
  "Hp_max",
  "Mp_curr",
  "Mp_max",
  "Sta_curr",
  "Sta_max",
  "Physical_attack",
  "Physical_defense",
  "Magic_attack",
  "Magic_defense",
  "Magic_assist",
  "Starting_weapon_request",
  "Starting_weapon_status"
]);
var FAMILIAR_LABELED_FIELDS = /* @__PURE__ */ new Set([
  ...CHARACTER_LABELED_FIELDS,
  "Is_present",
  "Is_in_battle_team",
  "Familiar_Status",
  "Identity",
  "Location",
  "Affection",
  "Height",
  "Cup_Size",
  "Body_Measurements",
  "M_level",
  "Lewdness",
  "Control_desire",
  "Sex_count"
]);
function isKnownLabeledTuplePath(path2) {
  if (path2.length === 2 && path2[0] === "World")
    return WORLD_LABELED_FIELDS.has(path2[1]);
  if (path2.length === 2 && path2[0] === "Mainchar")
    return CHARACTER_LABELED_FIELDS.has(path2[1]);
  if (path2.length === 3 && path2[0] === "Familiar")
    return FAMILIAR_LABELED_FIELDS.has(path2[2]);
  return false;
}
function isKnownOrdinaryArrayPath(path2) {
  if (path2.length === 3 && path2[0] === "Narrative" && path2[1] === "Scene") {
    return ["OpenLoops", "PresentNPCs", "RelevantWorldKeys"].includes(path2[2]);
  }
  if (path2.length === 4 && path2[0] === "Narrative" && path2[1] === "NPCs") {
    return ["Aliases", "Knowledge"].includes(path2[3]);
  }
  if (path2.length === 3 && path2[0] === "Familiar") {
    return ["Aliases", "Knowledge"].includes(path2[2]);
  }
  return false;
}

// dist/src/shared/json-patch.js
var DEFAULT_PATCH_RESOURCE_LIMITS = {
  maxPatchBytes: 256 * 1024,
  maxPatchOperations: 256,
  maxPointerLength: 1024,
  maxPointerDepth: 48,
  maxSingleValueBytes: 128 * 1024
};
function byteLength(value) {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}
function assertPatchResourceLimits(operations, limits = DEFAULT_PATCH_RESOURCE_LIMITS) {
  if (operations.length > limits.maxPatchOperations)
    throw new Error("MAX_PATCH_OPERATIONS exceeded");
  if (byteLength(operations) > limits.maxPatchBytes)
    throw new Error("MAX_PATCH_BYTES exceeded");
  for (const operation of operations) {
    if (operation.path.length > limits.maxPointerLength)
      throw new Error("MAX_POINTER_LENGTH exceeded");
    if (operation.path.split("/").length - 1 > limits.maxPointerDepth)
      throw new Error("MAX_POINTER_DEPTH exceeded");
    if ("value" in operation && byteLength(operation.value) > limits.maxSingleValueBytes)
      throw new Error("MAX_SINGLE_VALUE_BYTES exceeded");
  }
}
function canonicalizeTupleOperation(state, operation) {
  const op = lower(operation.op);
  if (!["add", "replace", "test"].includes(op) || !("value" in operation))
    return operation;
  let current;
  try {
    current = pointerGet(state, operation.path);
  } catch {
    return operation;
  }
  if (!isLabeledTuple(current) || isLabeledTuple(operation.value))
    return operation;
  return { ...operation, path: operation.path.replace(/\/$/, "") + "/0" };
}
function canonicalizeIncomingModelOperation(state, operation) {
  const op = lower(operation.op);
  if (!["add", "replace"].includes(op) || !("value" in operation))
    return [operation];
  let current;
  try {
    current = pointerGet(state, operation.path);
  } catch {
    return [operation];
  }
  if (!isLabeledTuple(current) || isLabeledTuple(operation.value))
    return [operation];
  const path2 = pointerParts(operation.path);
  if (isKnownLabeledTuplePath(path2)) {
    return [canonicalizeTupleOperation(state, operation)];
  }
  if (!isKnownOrdinaryArrayPath(path2)) {
    throw new Error("AMBIGUOUS_TUPLE_SHAPE: " + operation.path);
  }
  return [
    { op: "remove", path: operation.path },
    { op: "add", path: operation.path, value: operation.value }
  ];
}
function applyJsonPatch(input, operations) {
  let state = clone(input);
  for (const rawOperation of operations) {
    const operation = canonicalizeTupleOperation(state, rawOperation);
    if (operation.op === "add")
      state = pointerAdd(state, operation.path, operation.value);
    else if (operation.op === "remove")
      state = pointerRemove(state, operation.path);
    else if (operation.op === "replace")
      state = pointerReplace(state, operation.path, operation.value);
    else if (operation.op === "copy")
      state = pointerAdd(state, operation.path, pointerGet(state, operation.from));
    else if (operation.op === "move") {
      const value = clone(pointerGet(state, operation.from));
      state = pointerRemove(state, operation.from);
      state = pointerAdd(state, operation.path, value);
    } else if (operation.op === "test") {
      if (JSON.stringify(pointerGet(state, operation.path)) !== JSON.stringify(operation.value))
        throw new Error("JSONPatch test failed: " + operation.path);
    }
  }
  return state;
}

// dist/src/shared/patch-policy.js
var MODEL_PATCH_AUTHORIZATION_VERSION = "ffmvu-model-auth-v1";
function hasOwn(record, key) {
  return isRecord(record) && Object.prototype.hasOwnProperty.call(record, key);
}
function deny(message2) {
  throw new Error("MODEL_PATCH_UNAUTHORIZED: " + message2);
}
function createdKey(label, id) {
  return label + "\0" + id;
}
function authorizeProjectedCollection(operation, parts, baseCollection, visibleIds, label, idIndex, created) {
  const id = parts[idIndex];
  if (!id)
    deny(label + " id missing");
  const exists2 = hasOwn(baseCollection, id);
  if (exists2) {
    if (!visibleIds.includes(id))
      deny(label + " entity omitted from frozen projection: " + id);
    return;
  }
  if (created.has(createdKey(label, id)))
    return;
  if (operation.op !== "add" || parts.length !== idIndex + 1)
    deny("new " + label + " must be one exact add at entity root: " + id);
  created.add(createdKey(label, id));
}
function numericNpcId(id) {
  const match = /^npc_(\d{4,})$/.exec(id);
  return match ? Number(match[1]) : null;
}
function authorizeFamiliarInterior(operation, parts, baseState) {
  const familiarId = parts[1];
  const domain = parts[2];
  if (!familiarId || !domain)
    return;
  const member = asRecord(baseState.Familiar[familiarId]);
  if (domain === "Agenda") {
    if (parts.length === 3) {
      if (!["add", "replace", "remove"].includes(operation.op))
        deny("Familiar agenda requires a direct add, replace, or remove");
      return;
    }
    if (parts.length !== 4)
      deny("Familiar agenda cannot store nested history");
    return;
  }
  const limits = { Conditions: 8, MentalStates: 2, InnerThreads: 2 };
  const limit = limits[domain];
  if (!limit)
    return;
  const entryId = parts[3];
  if (!entryId)
    deny("Familiar." + domain + " collection replacement is not allowed");
  const entries = asRecord(member[domain]);
  const exists2 = hasOwn(entries, entryId);
  if (!exists2) {
    if (operation.op !== "add" || parts.length !== 4)
      deny("new Familiar." + domain + " entry must be one exact add");
    if (Object.keys(entries).length >= limit)
      deny("Familiar." + domain + " active-entry limit reached");
  }
}
function assertModelPatchAuthorization(baseState, operations, authorization) {
  if (authorization.version !== MODEL_PATCH_AUTHORIZATION_VERSION)
    deny("unsupported authorization version");
  const routingSegments = /* @__PURE__ */ new Set(["Hot", "Warm", "Candidates", "ColdCount", "ActiveCount", "ArchiveCount", "AuditDue"]);
  const newNpcIds = [];
  const nextNpcOps = [];
  const currentTurn = Math.max(0, Math.trunc(Number(baseState.Narrative.Turn) || 0));
  let turnWriteCount = 0;
  const created = /* @__PURE__ */ new Set();
  for (const operation of operations) {
    const parts = pointerParts(operation.path);
    if (!parts.length)
      deny("state root is not writable");
    if (parts.some((part) => routingSegments.has(part)))
      deny("projection routing label is not writable: " + operation.path);
    if (parts[0] === "ProjectionMeta")
      deny("ProjectionMeta is read-only");
    if (parts[0] === "World") {
      if (parts.length < 2)
        deny("World root replacement is not allowed");
      continue;
    }
    if (parts[0] === "Mainchar") {
      if (parts.length < 2)
        deny("Mainchar root replacement is not allowed");
      continue;
    }
    if (parts[0] === "World_Calc") {
      const section = parts[1];
      if (!["Factions", "Locations", "Ruins", "Events"].includes(section))
        deny("unknown World_Calc section: " + String(parts[1]));
      const collection = asRecord(baseState.World_Calc)[section];
      authorizeProjectedCollection(operation, parts, collection, authorization.worldCalc[section], "World_Calc/" + section, 2, created);
      continue;
    }
    if (parts[0] === "Familiar") {
      const familiarId = parts[1];
      const exists2 = hasOwn(baseState.Familiar, familiarId);
      const followUp = !exists2 && created.has(createdKey("Familiar", familiarId));
      authorizeProjectedCollection(operation, parts, baseState.Familiar, authorization.familiarIds, "Familiar", 1, created);
      if (!exists2 && !followUp) {
        if (!hasOwn(baseState.Narrative.NPCs, familiarId))
          deny("new Familiar must promote an existing Narrative.NPCs actor: " + familiarId);
        if (!authorization.npcIds.includes(familiarId))
          deny("Familiar source NPC omitted from frozen projection: " + familiarId);
        if (!("value" in operation) || !isRecord(operation.value) || operation.value.ID !== familiarId) {
          deny("new Familiar must preserve the source NPC stable ID as both record key and Familiar.ID: " + familiarId);
        }
      }
      authorizeFamiliarInterior(operation, parts, baseState);
      continue;
    }
    if (parts[0] !== "Narrative")
      deny("persistent root is not model-writable: " + parts[0]);
    if (parts[1] === "Turn") {
      if (parts.length !== 2)
        deny("Narrative.Turn must be written as one scalar");
      turnWriteCount += 1;
      if (turnWriteCount > 1)
        deny("Narrative.Turn may be written at most once per model patch");
      if (!["add", "replace"].includes(operation.op) || !("value" in operation) || typeof operation.value !== "number" || !Number.isInteger(operation.value)) {
        deny("Narrative.Turn must be an integer add/replace value");
      }
      if (operation.value < currentTurn || operation.value > currentTurn + 1) {
        deny("Narrative.Turn must stay unchanged or advance by exactly one; current=" + currentTurn + ", got=" + operation.value);
      }
      continue;
    }
    if (parts[1] === "NextNpcId") {
      if (parts.length !== 2)
        deny("Narrative.NextNpcId must be written as one scalar");
      nextNpcOps.push(operation);
      continue;
    }
    if (parts[1] === "Scene") {
      if (parts.length < 3)
        deny("Narrative.Scene root replacement is not allowed");
      continue;
    }
    if (parts[1] === "NPCs") {
      const id = parts[2];
      const exists2 = hasOwn(baseState.Narrative.NPCs, id);
      authorizeProjectedCollection(operation, parts, baseState.Narrative.NPCs, authorization.npcIds, "Narrative.NPCs", 2, created);
      if (!exists2)
        newNpcIds.push(id);
      continue;
    }
    if (parts[1] === "Relationships") {
      authorizeProjectedCollection(operation, parts, baseState.Narrative.Relationships, authorization.relationshipIds, "Narrative.Relationships", 2, created);
      continue;
    }
    if (parts[1] === "GM_Notes") {
      if (parts[2] !== "Active")
        deny("only GM_Notes.Active is model-writable");
      authorizeProjectedCollection(operation, parts, baseState.Narrative.GM_Notes.Active, authorization.gmNoteIds, "Narrative.GM_Notes.Active", 3, created);
      continue;
    }
    if (parts[1] === "Chekhov") {
      if (!authorization.allowChekhov)
        deny("Chekhov is retired in this state schema");
      if (parts[2] !== "Active")
        deny("Chekhov audit/archive fields are backend-owned");
      const legacyNarrative = baseState.Narrative;
      authorizeProjectedCollection(operation, parts, asRecord(legacyNarrative.Chekhov).Active, authorization.chekhovIds, "Narrative.Chekhov.Active", 3, created);
      continue;
    }
    if (parts[1] === "WorldSim") {
      if (parts[2] === "LastShift" && parts.length === 3)
        continue;
      if (parts[2] === "Threads") {
        authorizeProjectedCollection(operation, parts, baseState.Narrative.WorldSim.Threads, authorization.worldSimThreadIds, "Narrative.WorldSim.Threads", 3, created);
        continue;
      }
      if (parts[2] === "Pressures") {
        authorizeProjectedCollection(operation, parts, baseState.Narrative.WorldSim.Pressures, authorization.worldSimPressureIds, "Narrative.WorldSim.Pressures", 3, created);
        continue;
      }
      deny("WorldSim archive/unknown field is not model-writable");
    }
    deny("Narrative field is not model-writable: " + String(parts[1]));
  }
  const uniqueNpcIds = [...new Set(newNpcIds)];
  if (uniqueNpcIds.length) {
    const numeric = uniqueNpcIds.map((id) => ({ id, n: numericNpcId(id) })).sort((a, b) => (a.n ?? Infinity) - (b.n ?? Infinity));
    for (let i = 0; i < numeric.length; i++) {
      const expected = authorization.nextNpcId + i;
      if (numeric[i].n !== expected)
        deny("new NPC id must allocate contiguously from NextNpcId; expected npc_" + String(expected).padStart(4, "0") + ", got " + numeric[i].id);
    }
    if (nextNpcOps.length > 1 || nextNpcOps.length === 1 && (!("value" in nextNpcOps[0]) || Number(nextNpcOps[0].value) !== authorization.nextNpcId + numeric.length)) {
      deny("new NPC creation must advance Narrative.NextNpcId atomically");
    }
  } else if (nextNpcOps.length) {
    deny("Narrative.NextNpcId cannot change without new NPC creation");
  }
}

// dist/src/shared/patch-salvage.js
var REASONS = [
  [/^Missing (?:object|replace|remove|array)? ?path/i, "\u0442\u0430\u043A\u043E\u0433\u043E \u043F\u043E\u043B\u044F \u043D\u0435\u0442"],
  [/^AMBIGUOUS_TUPLE_SHAPE/, "\u043D\u0435\u043F\u043E\u043D\u044F\u0442\u043D\u043E, \u043C\u0435\u043D\u044F\u0442\u044C \u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435 \u0438\u043B\u0438 \u043F\u043E\u0434\u043F\u0438\u0441\u044C"],
  [/^Invalid array index|index out of/i, "\u043D\u0435\u0442 \u0442\u0430\u043A\u043E\u0433\u043E \u043D\u043E\u043C\u0435\u0440\u0430 \u0432 \u0441\u043F\u0438\u0441\u043A\u0435"]
];
var message = (error) => {
  const raw = String(error instanceof Error ? error.message : error).replace(/^Error:\s*/, "");
  return REASONS.find(([pattern]) => pattern.test(raw))?.[1] ?? raw;
};
function exists(state, path2) {
  try {
    pointerGet(state, path2);
    return true;
  } catch {
    return false;
  }
}
function parentPath(path2) {
  const parts = pointerParts(path2);
  return parts.length <= 1 ? "" : "/" + parts.slice(0, -1).map((part) => part.replace(/~/g, "~0").replace(/\//g, "~1")).join("/");
}
function lenient(state, operation) {
  if (operation.op === "remove" && !exists(state, operation.path))
    return { noop: "\u0443\u0434\u0430\u043B\u044F\u0442\u044C \u043D\u0435\u0447\u0435\u0433\u043E: \u043F\u043E\u043B\u044F \u0443\u0436\u0435 \u043D\u0435\u0442" };
  if (operation.op === "replace" && !exists(state, operation.path)) {
    const parent = parentPath(operation.path);
    if (parent === "" || exists(state, parent))
      return { op: "add", path: operation.path, value: operation.value };
  }
  return operation;
}
function run(base, patch, excluded) {
  let working = structuredClone(base);
  const canonical = [];
  const owners = [];
  const used = [];
  const structural = [];
  patch.forEach((raw, index) => {
    if (excluded.has(index))
      return;
    const operation = lenient(working, raw);
    if ("noop" in operation) {
      structural.push({ index, op: raw.op, path: raw.path, kind: "noop", reason: operation.noop });
      return;
    }
    if (!["add", "replace", "remove"].includes(operation.op)) {
      structural.push({ index, op: raw.op, path: raw.path, kind: "error", reason: "\u043E\u043F\u0435\u0440\u0430\u0446\u0438\u044F " + raw.op + " \u043C\u043E\u0434\u0435\u043B\u0438 \u0437\u0430\u043F\u0440\u0435\u0449\u0435\u043D\u0430" });
      return;
    }
    try {
      const pieces = canonicalizeIncomingModelOperation(working, operation);
      let next = working;
      for (const piece of pieces)
        next = applyJsonPatch(next, [piece]);
      working = next;
      for (const piece of pieces) {
        canonical.push(structuredClone(piece));
        owners.push(index);
      }
      used.push(index);
    } catch (error) {
      structural.push({ index, op: raw.op, path: raw.path, kind: "error", reason: message(error) });
    }
  });
  return { canonical, owners, used, state: working, structural };
}
function authorizationFault(base, canonical, authorization) {
  try {
    assertModelPatchAuthorization(base, canonical, authorization);
    return null;
  } catch {
  }
  for (let length = 1; length <= canonical.length; length += 1) {
    try {
      assertModelPatchAuthorization(base, canonical.slice(0, length), authorization);
    } catch (error) {
      return { at: length - 1, reason: message(error) };
    }
  }
  return null;
}
function errorsOf(reducer, state) {
  try {
    return reducer.validate(reducer.normalize(state));
  } catch (error) {
    return [message(error)];
  }
}
function salvageModelPatch(base, patch, authorization, reducer) {
  const excluded = /* @__PURE__ */ new Map();
  for (let round2 = 0; round2 <= patch.length + 1; round2 += 1) {
    const attempt = run(base, patch, excluded);
    const fault = authorizationFault(base, attempt.canonical, authorization);
    if (fault) {
      const index = attempt.owners[fault.at];
      excluded.set(index, { index, op: patch[index].op, path: patch[index].path, kind: "error", reason: "\u043C\u043E\u0434\u0435\u043B\u0438 \u043D\u0435\u043B\u044C\u0437\u044F: " + fault.reason });
      continue;
    }
    const errors = errorsOf(reducer, attempt.state);
    if (!errors.length) {
      const skipped = [...excluded.values(), ...attempt.structural].sort((a, b) => a.index - b.index);
      return { canonicalPatch: attempt.canonical, state: reducer.normalize(attempt.state), skipped };
    }
    let best = null;
    for (const index of [...attempt.used].reverse()) {
      const without = new Map(excluded).set(index, { index, op: "", path: "", kind: "error", reason: "" });
      const trial = run(base, patch, without);
      if (authorizationFault(base, trial.canonical, authorization))
        continue;
      const count = errorsOf(reducer, trial.state).length;
      if (count < errors.length && (!best || count < best.count))
        best = { index, count };
      if (count === 0)
        break;
    }
    if (!best)
      throw new Error("Invalid model commit result: " + errors.join("; "));
    excluded.set(best.index, { index: best.index, op: patch[best.index].op, path: patch[best.index].path, kind: "error", reason: "\u043F\u043E\u0441\u043B\u0435 \u043D\u0435\u0451 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u0435 \u043D\u0435 \u043F\u0440\u043E\u0445\u043E\u0434\u0438\u0442 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0443: " + errors.join("; ") });
  }
  throw new Error("Invalid model commit result: patch could not be reduced to a valid one");
}

// dist/src/shared/projection-consumption.js
function computeProjectionConsumptionPatch(state, _nextProjection) {
  if (state.Narrative.Scene.Changed === false)
    return [];
  return [{ op: "replace", path: "/Narrative/Scene/Changed", value: false }];
}
function computeProjectionConsumptionPatchV158(state, nextProjection) {
  const operations = [];
  const meta = asRecord(nextProjection.ProjectionMeta);
  const narrative = state.Narrative;
  const chekhov = asRecord(narrative.Chekhov);
  if (meta.ChekhovAuditDue === true && Number(chekhov.LastAuditTurn) !== state.Narrative.Turn) {
    operations.push({ op: "replace", path: "/Narrative/Chekhov/LastAuditTurn", value: state.Narrative.Turn });
  }
  if (state.Narrative.Scene.Changed !== false)
    operations.push({ op: "replace", path: "/Narrative/Scene/Changed", value: false });
  return operations;
}
function computeProjectionConsumptionPatchForReducer(reducerVersion, state, nextProjection) {
  if (reducerVersion === LEGACY_REDUCER_VERSION)
    return computeProjectionConsumptionPatchV158(state, nextProjection);
  if (reducerVersion === V160_REDUCER_VERSION)
    return computeProjectionConsumptionPatch(state, nextProjection);
  if (reducerVersion === CURRENT_REDUCER_VERSION)
    return [];
  return computeProjectionConsumptionPatch(state, nextProjection);
}

// dist/src/persistence/paths.js
function safeSegment(value, label) {
  if (!value || /[\\/]/.test(value) || value === "." || value === "..")
    throw new Error(`Invalid ${label}`);
  return encodeURIComponent(value);
}
function scopeRoot(scope) {
  return `chats/${safeSegment(scope.chatId, "chatId")}`;
}
var basePath = (scope, id) => `${scopeRoot(scope)}/bases/${safeSegment(id, "base id")}.json`;
var commitPath = (scope, id) => `${scopeRoot(scope)}/events/${safeSegment(id, "commit id")}.json`;
var revisionPath = (scope, id) => `${scopeRoot(scope)}/store-revisions/${safeSegment(id, "revision id")}.json`;
var anchorPath = (scope, variantId) => `${scopeRoot(scope)}/anchors/${safeSegment(variantId, "variant id")}.json`;
var rootAnchorPath = (scope) => `${scopeRoot(scope)}/anchors/root.json`;
var retiredRootPath = (scope, baseId) => `${scopeRoot(scope)}/retired-roots/${safeSegment(baseId, "base id")}.json`;

// dist/src/persistence/ids.js
function createId(prefix) {
  const randomUUID = globalThis.crypto?.randomUUID?.bind(globalThis.crypto);
  if (!randomUUID)
    throw new Error("crypto.randomUUID() is required");
  return `${prefix}_${randomUUID()}`;
}
function isoNow() {
  return (/* @__PURE__ */ new Date()).toISOString();
}

// dist/src/persistence/immutable-store.js
var ImmutableStore = class {
  storage;
  constructor(storage) {
    this.storage = storage;
  }
  async put(path2, value) {
    const hash = await canonicalHash(value);
    if (await this.storage.exists(path2)) {
      const existing = await this.storage.getJson(path2);
      if (existing === null)
        throw new Error("Immutable artifact exists but cannot be read: " + path2);
      const existingHash = await canonicalHash(existing);
      if (existingHash !== hash)
        throw new Error("IMMUTABLE_COLLISION: " + path2);
      return hash;
    }
    await this.storage.setJson(path2, value);
    return hash;
  }
  async require(path2) {
    const value = await this.storage.getJson(path2);
    if (value === null)
      throw new Error("Missing immutable artifact: " + path2);
    return value;
  }
};

// dist/src/persistence/anchor-store.js
var AnchorStore = class {
  storage;
  constructor(storage) {
    this.storage = storage;
  }
  read(scope, variantId) {
    return this.storage.getJson(anchorPath(scope, variantId));
  }
  put(record) {
    return this.storage.setJson(anchorPath(record.scope, record.variantId), record);
  }
  readRoot(scope) {
    return this.storage.getJson(rootAnchorPath(scope));
  }
  putRoot(record) {
    return this.storage.setJson(rootAnchorPath(record.scope), record);
  }
  /** A replaced checkpoint stays the state of the message it was bound to, so going back finds it. */
  retireRoot(record) {
    return this.storage.setJson(retiredRootPath(record.scope, record.baseNodeId), record);
  }
  readRetiredRoot(scope, baseNodeId) {
    return this.storage.getJson(retiredRootPath(scope, baseNodeId));
  }
};

// dist/src/persistence/event-store.js
var EventStore = class {
  storage;
  immutable;
  constructor(storage) {
    this.storage = storage;
    this.immutable = new ImmutableStore(storage);
  }
  writeBase(base) {
    return this.immutable.put(basePath(base.scope, base.id), base);
  }
  writeCommit(commit) {
    return this.immutable.put(commitPath(commit.scope, commit.id), commit);
  }
  writeRevision(revision) {
    return this.immutable.put(revisionPath(revision.scope, revision.revisionId), revision);
  }
  readBase(scope, id) {
    return this.immutable.require(basePath(scope, id));
  }
  readCommit(scope, id) {
    return this.immutable.require(commitPath(scope, id));
  }
  async readNode(scope, id) {
    const bp = basePath(scope, id);
    if (await this.storage.exists(bp))
      return { type: "base", value: await this.immutable.require(bp) };
    const cp = commitPath(scope, id);
    if (await this.storage.exists(cp))
      return { type: "commit", value: await this.immutable.require(cp) };
    throw new Error("Missing semantic node: " + id);
  }
  async traceDescendantPath(scope, ancestorNodeId, descendantNodeId) {
    if (ancestorNodeId === descendantNodeId)
      return [];
    const reverse = [];
    let cursor = descendantNodeId;
    const seen = /* @__PURE__ */ new Set();
    while (cursor !== ancestorNodeId) {
      if (seen.has(cursor))
        throw new Error("Semantic DAG cycle while tracing " + descendantNodeId);
      seen.add(cursor);
      const node = await this.readNode(scope, cursor);
      if (node.type === "base")
        return null;
      reverse.push(node.value);
      cursor = node.value.parentNodeId;
    }
    return reverse.reverse();
  }
  async resolveCommittedAttemptTip(scope) {
    const physical = await this.resolveStoreHead(scope);
    if (physical.status === "empty")
      return null;
    if (physical.status !== "ok" || !physical.head) {
      throw new Error("STORE_HEAD_" + physical.status.toUpperCase() + (physical.reason ? ": " + physical.reason : ""));
    }
    const revision = physical.head;
    const tip = await this.readNode(scope, revision.semanticTipNodeId);
    if (tip.type !== "commit")
      return null;
    const attemptId = tip.value.anchor.attemptId;
    const variantId = tip.value.anchor.variantId;
    if (!attemptId || !variantId)
      return null;
    if (tip.value.transactionId !== revision.transactionId)
      throw new Error("REVISION_TIP_TRANSACTION_MISMATCH: " + revision.revisionId);
    if (tip.value.resultStateHash !== revision.semanticTipStateHash)
      throw new Error("REVISION_TIP_STATE_HASH_MISMATCH: " + revision.revisionId);
    const ref = revision.committedArtifacts.find((item) => item.type === "commit" && item.id === tip.value.id);
    if (!ref)
      throw new Error("REVISION_TIP_NOT_COMMITTED: " + revision.revisionId);
    if (ref.hash !== await canonicalHash(tip.value))
      throw new Error("REVISION_TIP_ARTIFACT_HASH_MISMATCH: " + revision.revisionId);
    return {
      revisionId: revision.revisionId,
      transactionId: revision.transactionId,
      nodeId: tip.value.id,
      stateHash: revision.semanticTipStateHash,
      variantId,
      attemptId
    };
  }
  async listCommittedNodeIds(scope) {
    const prefix = `${scopeRoot(scope)}/store-revisions/`;
    const paths = (await this.storage.list(prefix)).filter((path2) => path2.endsWith(".json"));
    const nodeIds = /* @__PURE__ */ new Set();
    for (const path2 of paths) {
      const revision = await this.storage.getJson(path2);
      if (!revision || revision.scope.chatId !== scope.chatId || revision.scope.userId !== scope.userId)
        continue;
      for (const artifact of revision.committedArtifacts) {
        if (artifact.type === "base" || artifact.type === "commit")
          nodeIds.add(artifact.id);
      }
    }
    return nodeIds;
  }
  async isNodeCommitted(scope, nodeId) {
    return (await this.listCommittedNodeIds(scope)).has(nodeId);
  }
  async resolveStoreHead(scope) {
    const prefix = `${scopeRoot(scope)}/store-revisions/`;
    const paths = (await this.storage.list(prefix)).filter((path2) => path2.endsWith(".json"));
    if (!paths.length)
      return { status: "empty" };
    const revisions = /* @__PURE__ */ new Map();
    for (const path2 of paths) {
      const value = await this.storage.getJson(path2);
      if (!value || value.scope.chatId !== scope.chatId || value.scope.userId !== scope.userId) {
        return { status: "corrupt", reason: "Revision scope mismatch or unreadable: " + path2 };
      }
      const hash = await canonicalHash(value);
      if (revisions.has(value.revisionId))
        return { status: "corrupt", reason: "Duplicate revisionId: " + value.revisionId };
      revisions.set(value.revisionId, { value, hash });
    }
    const referenced = /* @__PURE__ */ new Set();
    for (const { value } of revisions.values()) {
      if (!value.previousStoreRevisionId) {
        if (value.previousStoreRevisionHash !== null)
          return { status: "corrupt", reason: "Root revision has predecessor hash" };
        continue;
      }
      const previous = revisions.get(value.previousStoreRevisionId);
      if (!previous)
        return { status: "corrupt", reason: "Missing predecessor revision: " + value.previousStoreRevisionId };
      if (value.previousStoreRevisionHash !== previous.hash)
        return { status: "corrupt", reason: "Predecessor hash mismatch: " + value.revisionId };
      referenced.add(value.previousStoreRevisionId);
    }
    const heads = [...revisions.values()].filter((item) => !referenced.has(item.value.revisionId));
    if (heads.length !== 1) {
      return { status: "ambiguous", candidates: heads.map((item) => item.value.revisionId).sort() };
    }
    return { status: "ok", head: heads[0].value, headHash: heads[0].hash };
  }
};

// dist/src/persistence/materializer.js
var Materializer = class {
  store;
  reducers;
  constructor(store, reducers) {
    this.store = store;
    this.reducers = reducers;
  }
  async materialize(scope, nodeId, cache) {
    const visiting = /* @__PURE__ */ new Set();
    return this.materializeInner(scope, nodeId, visiting, cache);
  }
  async materializeInner(scope, nodeId, visiting, cache) {
    const cached = cache?.get(nodeId);
    if (cached)
      return cached;
    if (visiting.has(nodeId))
      throw new Error("Semantic DAG cycle detected at " + nodeId);
    visiting.add(nodeId);
    try {
      const node = await this.store.readNode(scope, nodeId);
      if (node.type === "base") {
        const reducer2 = this.reducers.get(node.value.reducerVersion);
        const state2 = reducer2.normalize(node.value.state);
        const errors2 = reducer2.validate(state2);
        if (errors2.length)
          throw new Error("Invalid BaseSnapshot: " + errors2.join("; "));
        const hash2 = await canonicalHash(state2);
        if (hash2 !== node.value.stateHash)
          throw new Error("BaseSnapshot state hash mismatch: " + nodeId);
        const result2 = { nodeId, stateHash: hash2, state: state2 };
        cache?.set(nodeId, result2);
        return result2;
      }
      const parent = await this.materializeInner(scope, node.value.parentNodeId, visiting, cache);
      if (parent.stateHash !== node.value.parentStateHash)
        throw new Error("Commit parent hash mismatch: " + nodeId);
      const reducer = this.reducers.get(node.value.reducerVersion);
      const state = reducer.normalize(applyJsonPatch(parent.state, node.value.patch));
      const errors = reducer.validate(state);
      if (errors.length)
        throw new Error("Invalid StateCommit result: " + errors.join("; "));
      const hash = await canonicalHash(state);
      if (hash !== node.value.resultStateHash)
        throw new Error("Commit result hash mismatch: " + nodeId);
      const result = { nodeId, stateHash: hash, state };
      cache?.set(nodeId, result);
      return result;
    } finally {
      visiting.delete(nodeId);
    }
  }
};

// dist/src/persistence/types.js
var EVENT_FORMAT_VERSION = 2;
var PORTABLE_SNAPSHOT_FORMAT = "FFMVU-Portable-Snapshot-v1";

// dist/src/service/scope-mutex.js
var ScopeMutex = class {
  tails = /* @__PURE__ */ new Map();
  async run(scope, job) {
    const key = `${scope.userId}\0${scope.chatId}`;
    const previous = this.tails.get(key) ?? Promise.resolve();
    let release;
    const gate = new Promise((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.tails.set(key, tail);
    await previous;
    try {
      return await job();
    } finally {
      release();
      if (this.tails.get(key) === tail)
        this.tails.delete(key);
    }
  }
};

// dist/src/shared/domain/gamestart.js
function normalizeClock(value) {
  const match = /^\s*(\d{1,2}):(\d{2})\s*$/.exec(String(value ?? ""));
  if (!match)
    return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59)
    return null;
  return String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
}
function validateGameStartPayload(payload) {
  const errors = [];
  if (!normalizeClock(payload.time))
    errors.push("Time must use a valid 24-hour H:MM or HH:MM value");
  if (!Number.isInteger(payload.charisma) || payload.charisma < 80 || payload.charisma > 100)
    errors.push("Charisma must be an integer from 80 to 100");
  if (!Number.isInteger(payload.level) || payload.level < 1 || payload.level > 140)
    errors.push("Level must be an integer from 1 to 140");
  if (!Number.isInteger(payload.exp) || payload.exp < 0)
    errors.push("EXP must be a non-negative integer");
  if (!Number.isInteger(payload.core) || payload.core < 0)
    errors.push("Core points must be a non-negative integer");
  const values = [payload.stats.str, payload.stats.agi, payload.stats.con, payload.stats.int, payload.stats.wis];
  if (values.some((value) => !Number.isInteger(value) || value < 5))
    errors.push("Core attributes must be integers >= 5");
  const spent = values.reduce((sum, value) => sum + (value - 5), 0);
  if (spent > 50)
    errors.push("Core attribute budget exceeded");
  return errors;
}
function tupleSet(object, key, value, label) {
  const current = object[key];
  if (!Array.isArray(current) || current.length < 2)
    object[key] = [value, label];
  else
    current[0] = value;
}
function applyGameStartPayload(inputState, payloadInput) {
  const errors = validateGameStartPayload(payloadInput);
  if (errors.length)
    throw new Error(errors.join("; "));
  const payload = { ...payloadInput, time: normalizeClock(payloadInput.time) ?? payloadInput.time };
  const state = clone(inputState);
  const world = state.World;
  const mc = state.Mainchar;
  tupleSet(world, "Date", payload.date, "Date");
  const calendar = normalizeCalendar({ ...asRecord(world.Calendar), Anchor: void 0, Today: void 0 });
  const era = findEra(calendar, payload.date);
  if (era)
    calendar.Era = era;
  const start = parseDate(calendar, payload.date);
  if (start) {
    calendar.Today = start;
    const weekday = Math.trunc(Number(payload.weekday) || 0);
    calendar.Anchor = { ...start, Weekday: weekday >= 0 && weekday < calendar.Weekdays.length ? weekday : 0 };
  }
  world.Calendar = calendarRecord(calendar);
  tupleSet(world, "Time", payload.time, "Time");
  tupleSet(world, "Weather", payload.weather, "Weather");
  tupleSet(world, "Location", payload.location, "Location");
  const physiology = mc.Physiology;
  if (physiology && typeof physiology === "object" && !Array.isArray(physiology)) {
    physiology.LastPhysAt = { Date: payload.date, Time: payload.time };
  }
  tupleSet(mc, "Name", payload.name, "Name");
  tupleSet(mc, "Age", payload.age, "Age");
  tupleSet(mc, "Gender", payload.gender, "Gender");
  tupleSet(mc, "Race", payload.race, "Race");
  tupleSet(mc, "Occupation", payload.occupation, "Occupation");
  const level = Math.max(1, Math.min(140, Number(payload.level) || 1));
  const str = Math.max(5, Number(payload.stats.str) || 5);
  const agi = Math.max(5, Number(payload.stats.agi) || 5);
  const con = Math.max(5, Number(payload.stats.con) || 5);
  const intel = Math.max(5, Number(payload.stats.int) || 5);
  const wis = Math.max(5, Number(payload.stats.wis) || 5);
  const cha = Math.max(80, Math.min(100, Number(payload.charisma) || 80));
  tupleSet(mc, "Level", level, "Level");
  tupleSet(mc, "Exp", Math.max(0, Number(payload.exp) || 0), "Experience");
  tupleSet(mc, "Core-points", Math.max(0, Number(payload.core) || 0), "Unassigned Points");
  tupleSet(mc, "Strength", str, "Strength");
  tupleSet(mc, "Agility", agi, "Agility");
  tupleSet(mc, "Constitution", con, "Constitution");
  tupleSet(mc, "Intelligence", intel, "Intelligence");
  tupleSet(mc, "Wisdom", wis, "Wisdom");
  tupleSet(mc, "Charisma", cha, "Charisma");
  const hp = Math.floor(20 + con * 3 + level * 6);
  const stamina = Math.floor(50 + con * 3 + agi * 2 + Math.floor(level * 5 / 3));
  const mp = Math.floor((50 + intel * 4 + wis * 2 + level * 5) / 3);
  tupleSet(mc, "Hp_max", hp, "Max HP");
  tupleSet(mc, "Hp_curr", hp, "Current HP");
  tupleSet(mc, "Sta_max", stamina, "Max Stamina");
  tupleSet(mc, "Sta_curr", stamina, "Current Stamina");
  tupleSet(mc, "Mp_max", mp, "Max MP");
  tupleSet(mc, "Mp_curr", mp, "Current MP");
  tupleSet(mc, "Physical_attack", Math.floor(str * 2 + level * 2), "Physical Attack");
  tupleSet(mc, "Magic_attack", Math.floor(intel * 2 + level * 2), "Magic Attack");
  tupleSet(mc, "Physical_defense", Math.floor(con / 2 + level * 3), "Physical Defense");
  tupleSet(mc, "Magic_defense", Math.floor(wis / 2 + level * 3), "Magic Defense");
  tupleSet(mc, "Magic_assist", Math.floor(wis * 1.5 + intel * 0.5 + level * 1.5), "Magic Support");
  delete state.Mainchar.Inventory["Beginner Sword"];
  delete state.Mainchar.Inventory["Beginner Staff"];
  delete state.Mainchar.Equipment["Beginner Sword"];
  delete state.Mainchar.Equipment["Beginner Staff"];
  const request = String(payload.weaponRequest || "").trim();
  tupleSet(mc, "Starting_weapon_request", request, "One-shot starting weapon preference");
  tupleSet(mc, "Starting_weapon_status", request ? "pending" : "none", "none | pending | fulfilled");
  state.GameStarted = true;
  return state;
}

// dist/src/shared/domain/snapshot.js
async function extractLegacyImport(input) {
  if (!isRecord(input))
    throw new Error("LEGACY_IMPORT_NOT_OBJECT");
  if (input.format === PORTABLE_SNAPSHOT_FORMAT)
    throw new Error("LEGACY_IMPORT_PORTABLE_SNAPSHOT_USE_NATIVE_IMPORT");
  const wrappedState = isRecord(input.stat_data) ? input.stat_data : input;
  const state = normalizeStateV158(wrappedState);
  const errors = validateStateV158(state);
  if (errors.length)
    throw new Error("LEGACY_IMPORT_INVALID_STATE: " + errors.join("; "));
  let projectionSeed;
  if (isRecord(input.ff_mvu_prompt_view)) {
    const projection = structuredClone(input.ff_mvu_prompt_view);
    projectionSeed = {
      projectionVersion: LEGACY_PROJECTION_VERSION,
      promptProtocolVersion: "ffmvu-model-state-v1",
      projection,
      promptViewHash: await canonicalHash(projection),
      provenance: "legacy-exact"
    };
  }
  const provenance = {
    source: "legacy-mvu-import",
    importedVersion: String(wrappedState.MVUStatMenu_DB_Ver ?? "")
  };
  if (isRecord(input.ff_mvu_snapshot_meta))
    provenance.legacySnapshotMeta = structuredClone(input.ff_mvu_snapshot_meta);
  if (input.initialized_lorebooks !== void 0)
    provenance.initializedLorebooksPresent = true;
  return { state, ...projectionSeed ? { projectionSeed } : {}, provenance };
}

// dist/src/shared/domain/equipment-rules.js
var EQUIPMENT_RECONCILIATION_VERSION = "equipment-derived-v1";
var EQUIP_STAT_MAP = {
  StrBonus: "Strength",
  AgiBonus: "Agility",
  IntBonus: "Intelligence",
  ConBonus: "Constitution",
  WisBonus: "Wisdom",
  ChaBonus: "Charisma"
};
var SLOT_LIMITS = {
  Hand: 2,
  Body: 1,
  Finger: 2,
  Wrist: 2,
  Ankle: 2,
  Neck: 1,
  Misc: 10
};
var ACCESSORY_SLOTS = /* @__PURE__ */ new Set(["Finger", "Wrist", "Ankle", "Neck"]);
var ATTRIBUTE_SHORT_NAMES = {
  Strength: ["str"],
  Agility: ["agi"],
  Constitution: ["con"],
  Intelligence: ["int"],
  Wisdom: ["wis"],
  Charisma: ["cha"],
  "Core-points": ["core_points", "corepoints", "core points", "core"]
};
var ATTRIBUTE_GROUP = /^(core[_ -]?)?(attributes?|attrs?|stats?)$/i;
function numberHome(owner, key) {
  const short = ATTRIBUTE_SHORT_NAMES[key];
  if (!short || owner[key] !== void 0)
    return [owner, key];
  const groups = Object.entries(owner).filter(([name, value]) => ATTRIBUTE_GROUP.test(name) && isRecord(value)).map(([, value]) => value);
  for (const home of [owner, ...groups]) {
    for (const name of Object.keys(home)) {
      if (name.toLowerCase() === key.toLowerCase() || short.includes(name.toLowerCase()))
        return [home, name];
    }
  }
  return [owner, key];
}
function attributeValue(owner, key) {
  const [home, name] = numberHome(owner, key);
  const raw = tupleValue(home[name]);
  if (raw === void 0 || raw === null || raw === "" || typeof raw === "object")
    return null;
  return Number.isFinite(Number(raw)) ? Number(raw) : null;
}
function numericValue(owner, key, fallback = 0) {
  const [home, name] = numberHome(owner, key);
  const n = Number(tupleValue(home[name]));
  return Number.isFinite(n) ? n : fallback;
}
function setNumeric(owner, key, value) {
  const [home, name] = numberHome(owner, key);
  const current = home[name];
  if (Array.isArray(current) && current.length >= 2 && typeof current[1] === "string")
    current[0] = value;
  else
    home[name] = value;
}
function applyEquipmentItemStatDelta(owner, item, direction) {
  for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
    if (item[itemKey] === void 0)
      continue;
    const bonus = Number(item[itemKey]) || 0;
    if (!bonus)
      continue;
    setNumeric(owner, statKey, numericValue(owner, statKey, 0) + direction * bonus);
  }
}
function aggregateEquipmentStatBonuses(equipmentValue) {
  const totals = {};
  for (const itemKey of Object.keys(EQUIP_STAT_MAP))
    totals[itemKey] = 0;
  for (const raw of Object.values(asRecord(equipmentValue))) {
    if (!isRecord(raw))
      continue;
    for (const itemKey of Object.keys(EQUIP_STAT_MAP)) {
      const n = Number(raw[itemKey] ?? 0);
      if (Number.isFinite(n))
        totals[itemKey] += n;
    }
  }
  return totals;
}
function applyEquipmentAggregateStatDelta(owner, beforeEquipment, afterEquipment) {
  const before = aggregateEquipmentStatBonuses(beforeEquipment);
  const after = aggregateEquipmentStatBonuses(afterEquipment);
  for (const [itemKey, statKey] of Object.entries(EQUIP_STAT_MAP)) {
    const delta = (after[itemKey] ?? 0) - (before[itemKey] ?? 0);
    if (delta)
      setNumeric(owner, statKey, numericValue(owner, statKey, 0) + delta);
  }
}
function assertEquipmentCapacity(owner) {
  const equipment = asRecord(owner.Equipment);
  let accessoryCount2 = 0;
  const ordinaryCounts = /* @__PURE__ */ new Map();
  for (const [key, raw] of Object.entries(equipment)) {
    if (!isRecord(raw))
      throw new Error("EQUIPMENT_RECONCILIATION_INVALID_ITEM: " + key);
    const slot = text(raw.Slot || raw.slot).trim();
    if (!slot || SLOT_LIMITS[slot] === void 0)
      throw new Error("EQUIPMENT_RECONCILIATION_INVALID_SLOT: " + (slot || "<empty>"));
    if (ACCESSORY_SLOTS.has(slot))
      accessoryCount2 += 1;
    else
      ordinaryCounts.set(slot, (ordinaryCounts.get(slot) ?? 0) + 1);
  }
  if (accessoryCount2 > 3)
    throw new Error("EQUIPMENT_RECONCILIATION_ACCESSORY_LIMIT");
  for (const [slot, count] of ordinaryCounts) {
    if (count > SLOT_LIMITS[slot])
      throw new Error("EQUIPMENT_RECONCILIATION_SLOT_LIMIT: " + slot);
  }
}
var DERIVED_STATS = ["Hp_max", "Mp_max", "Sta_max", "Physical_attack", "Physical_defense", "Magic_attack", "Magic_defense", "Magic_assist"];
function equipmentDerivedBonus(owner) {
  const bonus = { Hp_max: 0, Mp_max: 0, Sta_max: 0, Physical_attack: 0, Physical_defense: 0, Magic_attack: 0, Magic_defense: 0, Magic_assist: 0 };
  for (const raw of Object.values(asRecord(owner.Equipment))) {
    if (!isRecord(raw))
      continue;
    bonus.Hp_max += Number(raw.MaxHPBonus || 0);
    bonus.Mp_max += Number(raw.MaxMPBonus || 0);
    bonus.Physical_attack += Number(raw.WeaponDamage || 0);
    bonus.Magic_attack += Number(raw.WeaponMagDamage || 0);
    bonus.Physical_defense += Number(raw.ArmorPDefBonus || 0);
    bonus.Magic_defense += Number(raw.ArmorMDefBonus || 0);
  }
  return bonus;
}
function derivedStats(owner) {
  const level = numericValue(owner, "Level", 1);
  const con = numericValue(owner, "Constitution", 0);
  const str = numericValue(owner, "Strength", 0);
  const agi = numericValue(owner, "Agility", 0);
  const intel = numericValue(owner, "Intelligence", 0);
  const wis = numericValue(owner, "Wisdom", 0);
  const worn = equipmentDerivedBonus(owner);
  return {
    Hp_max: Math.floor(20 + con * 3 + level * 6) + worn.Hp_max,
    Mp_max: Math.floor((50 + intel * 4 + wis * 2 + level * 5) / 3) + worn.Mp_max,
    Sta_max: Math.floor(50 + con * 3 + agi * 2 + Math.floor(level * 5 / 3)),
    Physical_attack: Math.floor(str * 2 + level * 2) + worn.Physical_attack,
    Physical_defense: Math.floor(con / 2 + level * 3) + worn.Physical_defense,
    Magic_attack: Math.floor(intel * 2 + level * 2) + worn.Magic_attack,
    Magic_defense: Math.floor(wis / 2 + level * 3) + worn.Magic_defense,
    Magic_assist: Math.floor(wis * 1.5 + intel * 0.5 + level * 1.5)
  };
}
var CORE_POINT_ATTRIBUTES = ["Strength", "Agility", "Constitution", "Intelligence", "Wisdom"];
function spendCorePoint(owner, attribute) {
  const free = numericValue(owner, "Core-points", 0);
  if (free < 1)
    throw new Error("GUI_NO_CORE_POINTS");
  const before = derivedStats(owner);
  setNumeric(owner, "Core-points", free - 1);
  setNumeric(owner, attribute, numericValue(owner, attribute, 0) + 1);
  const after = derivedStats(owner);
  for (const stat of DERIVED_STATS) {
    const gain = after[stat] - before[stat];
    if (!gain)
      continue;
    setNumeric(owner, stat, numericValue(owner, stat, before[stat]) + gain);
    const current = { Hp_max: "Hp_curr", Mp_max: "Mp_curr", Sta_max: "Sta_curr" }[stat];
    if (current)
      setNumeric(owner, current, numericValue(owner, current, 0) + gain);
  }
}
function recalculateEquipmentDerivedStats(owner) {
  if (CORE_POINT_ATTRIBUTES.every((key) => attributeValue(owner, key) === null))
    return;
  const oldMaxHp = numericValue(owner, "Hp_max", 0);
  const oldMaxMp = numericValue(owner, "Mp_max", 0);
  const oldMaxSta = numericValue(owner, "Sta_max", 0);
  const rules = derivedStats(owner);
  const effects = effectStatBonus(owner);
  const next = Object.fromEntries(DERIVED_STATS.map((stat) => [stat, rules[stat] + effects[stat]]));
  const { Hp_max: hpMax, Mp_max: mpMax, Sta_max: staMax } = next;
  for (const stat of DERIVED_STATS)
    setNumeric(owner, stat, next[stat]);
  if (oldMaxHp > 0)
    setNumeric(owner, "Hp_curr", Math.max(0, numericValue(owner, "Hp_curr", 0) + (hpMax - oldMaxHp)));
  if (oldMaxMp > 0)
    setNumeric(owner, "Mp_curr", Math.max(0, numericValue(owner, "Mp_curr", 0) + (mpMax - oldMaxMp)));
  if (oldMaxSta > 0)
    setNumeric(owner, "Sta_curr", Math.max(0, numericValue(owner, "Sta_curr", 0) + (staMax - oldMaxSta)));
  if (numericValue(owner, "Hp_curr", 0) > hpMax)
    setNumeric(owner, "Hp_curr", hpMax);
  if (numericValue(owner, "Mp_curr", 0) > mpMax)
    setNumeric(owner, "Mp_curr", mpMax);
  if (numericValue(owner, "Sta_curr", 0) > staMax)
    setNumeric(owner, "Sta_curr", staMax);
}

// dist/src/shared/domain/gui-intents/equipment.js
function ownerRecord(state, owner) {
  if (owner.kind === "player")
    return state.Mainchar;
  const familiar = asRecord(state.Familiar)[owner.id];
  if (!isRecord(familiar))
    throw new Error("GUI_OWNER_NOT_FOUND: familiar " + owner.id);
  return familiar;
}
function requireCollection(owner, key, create = false) {
  if (isRecord(owner[key]))
    return owner[key];
  if (!create)
    throw new Error("GUI_COLLECTION_NOT_FOUND: " + key);
  owner[key] = {};
  return owner[key];
}
function uniqueKey(record, preferred, separator) {
  if (!Object.prototype.hasOwnProperty.call(record, preferred))
    return preferred;
  let index = 2;
  while (Object.prototype.hasOwnProperty.call(record, preferred + separator + index))
    index += 1;
  return preferred + separator + index;
}
function equippedInSlot(equipment, slot) {
  const out = [];
  for (const [key, raw] of Object.entries(equipment)) {
    if (isRecord(raw) && raw.Slot === slot)
      out.push({ key, item: raw });
  }
  return out;
}
function accessoryCount(equipment) {
  let count = 0;
  for (const raw of Object.values(equipment)) {
    if (isRecord(raw) && ACCESSORY_SLOTS.has(text(raw.Slot)))
      count += 1;
  }
  return count;
}
function reverseEquipAndReturn(owner, equipment, equipKey, equipData, inventory) {
  applyEquipmentItemStatDelta(owner, equipData, -1);
  delete equipment[equipKey];
  recalculateEquipmentDerivedStats(owner);
  const invItem = clone(equipData);
  invItem.Qty = 1;
  if (isRecord(inventory[equipKey])) {
    const existing = inventory[equipKey];
    existing.Qty = (Number(existing.Qty) || 0) + 1;
  } else {
    inventory[equipKey] = invItem;
  }
}
function equipmentEquip(state, intent) {
  const sourceOwner = ownerRecord(state, intent.sourceOwner);
  const targetOwner = ownerRecord(state, intent.targetOwner);
  const sourceInventory = requireCollection(sourceOwner, "Inventory", false);
  const rawItem = sourceInventory[intent.itemKey];
  if (!isRecord(rawItem))
    throw new Error("GUI_INVENTORY_ITEM_NOT_FOUND: " + intent.itemKey);
  const item = clone(rawItem);
  const equipment = requireCollection(targetOwner, "Equipment", true);
  const slot = text(item.Slot || item.slot).trim();
  if (!slot)
    throw new Error("GUI_EQUIP_MISSING_SLOT");
  const autoUnequip = [];
  if (ACCESSORY_SLOTS.has(slot)) {
    if (accessoryCount(equipment) >= 3)
      throw new Error("GUI_ACCESSORY_LIMIT_REACHED");
  } else if (SLOT_LIMITS[slot] !== void 0) {
    const current = equippedInSlot(equipment, slot);
    const limit = SLOT_LIMITS[slot];
    if (current.length >= limit)
      autoUnequip.push(...current.slice(0, current.length - limit + 1));
  } else {
    throw new Error("GUI_EQUIP_INVALID_SLOT: " + slot);
  }
  for (const old of autoUnequip) {
    reverseEquipAndReturn(targetOwner, equipment, old.key, old.item, sourceInventory);
  }
  applyEquipmentItemStatDelta(targetOwner, item, 1);
  const finalEquipData = clone(item);
  delete finalEquipData.Qty;
  delete finalEquipData.$key;
  delete finalEquipData.$raw;
  const finalItemKey = uniqueKey(equipment, intent.itemKey, " ");
  equipment[finalItemKey] = finalEquipData;
  const sourceRaw = sourceInventory[intent.itemKey];
  if (isRecord(sourceRaw) && sourceRaw.Qty) {
    const qty = Number(sourceRaw.Qty);
    if (qty > 1)
      sourceRaw.Qty = qty - 1;
    else
      delete sourceInventory[intent.itemKey];
  } else {
    delete sourceInventory[intent.itemKey];
  }
  recalculateEquipmentDerivedStats(targetOwner);
}
function equipmentUnequip(state, intent) {
  const owner = ownerRecord(state, intent.owner);
  const equipment = requireCollection(owner, "Equipment", false);
  const raw = equipment[intent.equipmentKey];
  if (!isRecord(raw))
    throw new Error("GUI_EQUIPMENT_ITEM_NOT_FOUND: " + intent.equipmentKey);
  const inventory = requireCollection(owner, "Inventory", true);
  reverseEquipAndReturn(owner, equipment, intent.equipmentKey, clone(raw), inventory);
}
function applyEquipmentIntent(inputState, intent) {
  const state = clone(inputState);
  if (intent.type === "equipment.equip")
    equipmentEquip(state, intent);
  else
    equipmentUnequip(state, intent);
  return state;
}

// dist/src/shared/domain/gui-variable-policy.js
var VARIABLE_DYNAMIC_COLLECTION_PATTERNS = [
  ["World_Calc", "Factions"],
  ["World_Calc", "Locations"],
  ["World_Calc", "Ruins"],
  ["World_Calc", "Events"],
  ["Mainchar", "Inventory"],
  ["Mainchar", "Quests"],
  ["Mainchar", "Skills"],
  ["Mainchar", "Talents"],
  ["Mainchar", "Buffs"],
  ["Mainchar", "Ailments"],
  ["Mainchar", "Conditions"],
  ["Mainchar", "Outfit"],
  ["Mainchar", "Outfit", "*"],
  ["Mainchar", "Real_estate", "Estates"],
  ["Mainchar", "Real_estate", "Buildings"],
  ["Mainchar", "Real_estate", "Assets"],
  ["Familiar", "*", "Inventory"],
  ["Familiar", "*", "Quests"],
  ["Familiar", "*", "Skills"],
  ["Familiar", "*", "Talents"],
  ["Familiar", "*", "Buffs"],
  ["Familiar", "*", "Ailments"],
  ["Familiar", "*", "Conditions"],
  ["Familiar", "*", "MentalStates"],
  ["Familiar", "*", "InnerThreads"],
  ["Familiar", "*", "Spells"],
  ["Familiar", "*", "Outfit"],
  ["Familiar", "*", "Outfit", "*"],
  ["Narrative", "GM_Notes", "Active"],
  ["Narrative", "GM_Notes", "Archive"],
  // 1.9: who is here; the retired collections above stay editable for chats not yet upgraded.
  ["Narrative", "Scene", "Focus"],
  ["Narrative", "WorldSim", "Threads"],
  ["Narrative", "WorldSim", "Pressures"],
  ["Narrative", "WorldSim", "Archive"]
];
function isGuiVariableDynamicCollectionPath(path2) {
  return VARIABLE_DYNAMIC_COLLECTION_PATTERNS.some((pattern) => pattern.length === path2.length && pattern.every((segment, index) => segment === "*" || segment === path2[index]));
}
function isGuiVariableCoupledDomainPath(path2) {
  return path2.length >= 2 && path2[0] === "Mainchar" && path2[1] === "Equipment" || path2.length >= 3 && path2[0] === "Familiar" && path2[2] === "Equipment";
}

// dist/src/shared/domain/gui-intents.js
function validImageUrl(value) {
  if (!value)
    return true;
  if (value.length > 4096)
    return false;
  const lower2 = value.toLowerCase();
  return lower2.startsWith("http://") || lower2.startsWith("https://");
}
var PROTECTED_ROOT_KEYS = /* @__PURE__ */ new Set([
  "World_Calc",
  "World",
  "Mainchar",
  "Familiar",
  "Narrative",
  "MVUStatMenu_DB_Ver",
  "GameStarted"
]);
var LEGACY_EDIT_HIDDEN_FIELDS = /* @__PURE__ */ new Set(["$meta", "$key", "template", "name"]);
function same(a, b) {
  if (a === void 0 || b === void 0)
    return a === b;
  return canonicalStringify(a) === canonicalStringify(b);
}
function ownerRecord2(state, owner) {
  if (owner.kind === "player")
    return state.Mainchar;
  const familiar = asRecord(state.Familiar)[owner.id];
  if (!isRecord(familiar))
    throw new Error("GUI_OWNER_NOT_FOUND: familiar " + owner.id);
  return familiar;
}
function requireCollection2(owner, key, create = false) {
  if (isRecord(owner[key]))
    return owner[key];
  if (!create)
    throw new Error("GUI_COLLECTION_NOT_FOUND: " + key);
  owner[key] = {};
  return owner[key];
}
function setScalarPreservingTuple(owner, key, value) {
  const current = owner[key];
  if (Array.isArray(current) && current.length >= 2 && typeof current[1] === "string")
    current[0] = value;
  else
    owner[key] = value;
}
function imageSet(state, intent) {
  const value = intent.value.trim();
  if (!validImageUrl(value))
    throw new Error("GUI_IMAGE_URL_INVALID");
  if (intent.target.kind === "player-avatar") {
    setScalarPreservingTuple(state.Mainchar, "Image", value);
    return;
  }
  if (intent.target.kind === "world-map") {
    setScalarPreservingTuple(state.World, "MapImage", value);
    return;
  }
  const familiar = ownerRecord2(state, { kind: "familiar", id: intent.target.id });
  setScalarPreservingTuple(familiar, "Image", value);
}
function familiarFlagSet(state, intent) {
  const familiar = ownerRecord2(state, { kind: "familiar", id: intent.familiarId });
  setScalarPreservingTuple(familiar, intent.field, intent.value);
  if (intent.field === "Is_present") {
    const scene = state.Narrative.Scene;
    const focus = isRecord(scene.Focus) ? scene.Focus : {};
    if (intent.value && !(intent.familiarId in focus))
      focus[intent.familiarId] = "";
    if (!intent.value)
      delete focus[intent.familiarId];
    scene.Focus = focus;
  }
}
function wearOutfit(state, intent) {
  const item = asRecord(ownerRecord2(state, intent.owner).Outfit)[intent.itemKey];
  if (!isRecord(item))
    throw new Error("GUI_OUTFIT_ITEM_NOT_FOUND: " + intent.itemKey);
  item.Worn = intent.worn;
}
function inventoryDelete(state, intent) {
  const inventory = requireCollection2(ownerRecord2(state, intent.owner), "Inventory", false);
  if (!Object.prototype.hasOwnProperty.call(inventory, intent.itemKey)) {
    throw new Error("GUI_INVENTORY_ITEM_NOT_FOUND: " + intent.itemKey);
  }
  delete inventory[intent.itemKey];
}
function mergeExistingEditableFields(current, fields, label) {
  for (const [key, value] of Object.entries(fields)) {
    if (LEGACY_EDIT_HIDDEN_FIELDS.has(key))
      throw new Error("GUI_" + label + "_FIELD_PROTECTED: " + key);
    if (!Object.prototype.hasOwnProperty.call(current, key))
      throw new Error("GUI_" + label + "_FIELD_NOT_FOUND: " + key);
    current[key] = clone(value);
  }
}
function updateMaincharEditableEntry(state, collectionKey, itemKey, fields) {
  const collection = requireCollection2(state.Mainchar, collectionKey, false);
  const current = collection[itemKey];
  if (!isRecord(current))
    throw new Error("GUI_" + collectionKey.toUpperCase() + "_ITEM_NOT_EDITABLE: " + itemKey);
  mergeExistingEditableFields(current, fields, collectionKey.toUpperCase());
}
function deleteMaincharEditableEntry(state, collectionKey, itemKey) {
  const collection = requireCollection2(state.Mainchar, collectionKey, false);
  if (!Object.prototype.hasOwnProperty.call(collection, itemKey)) {
    throw new Error("GUI_" + collectionKey.toUpperCase() + "_ITEM_NOT_FOUND: " + itemKey);
  }
  delete collection[itemKey];
}
function talentCollection(state, key) {
  const talents = state.Mainchar.Talents;
  return isRecord(talents) && Object.prototype.hasOwnProperty.call(talents, key) ? "Talents" : "Skills";
}
function worldCalcCollection(state, section) {
  const collection = asRecord(state.World_Calc[section === "Ruins" ? "Locations" : section]);
  if (!isRecord(collection))
    throw new Error("GUI_WORLDCALC_COLLECTION_NOT_FOUND: " + section);
  return collection;
}
function worldCalcUpdate(state, intent) {
  const collection = worldCalcCollection(state, intent.section);
  const current = collection[intent.itemKey];
  if (!isRecord(current))
    throw new Error("GUI_WORLDCALC_ITEM_NOT_EDITABLE: " + intent.section + "/" + intent.itemKey);
  mergeExistingEditableFields(current, intent.fields, "WORLDCALC");
}
function worldCalcDelete(state, intent) {
  const collection = worldCalcCollection(state, intent.section);
  if (!Object.prototype.hasOwnProperty.call(collection, intent.itemKey)) {
    throw new Error("GUI_WORLDCALC_ITEM_NOT_FOUND: " + intent.section + "/" + intent.itemKey);
  }
  delete collection[intent.itemKey];
}
function realEstateSection(state, section) {
  const realEstate = requireCollection2(state.Mainchar, "Real_estate", false);
  return requireCollection2(realEstate, section, false);
}
function realEstateUpdate(state, intent) {
  const section = realEstateSection(state, intent.section);
  mergeExistingEditableFields(section, intent.fields, "REALESTATE");
}
function realEstateClear(state, intent) {
  const realEstate = requireCollection2(state.Mainchar, "Real_estate", false);
  if (!isRecord(realEstate[intent.section]))
    throw new Error("GUI_REALESTATE_SECTION_NOT_FOUND: " + intent.section);
  realEstate[intent.section] = {};
}
function pathParent(root, path2) {
  if (!path2.length)
    throw new Error("GUI_VARIABLE_ROOT_MUTATION_FORBIDDEN");
  let current = root;
  for (const segment of path2.slice(0, -1)) {
    if (Array.isArray(current)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= current.length)
        throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
      current = current[index];
      continue;
    }
    if (!isRecord(current) || !Object.prototype.hasOwnProperty.call(current, segment))
      throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
    current = current[segment];
  }
  if (!isRecord(current) && !Array.isArray(current))
    throw new Error("GUI_VARIABLE_PARENT_NOT_CONTAINER");
  return { parent: current, key: path2[path2.length - 1] };
}
function hasContainerKey(parent, key) {
  if (Array.isArray(parent)) {
    const index = Number(key);
    return Number.isInteger(index) && index >= 0 && index < parent.length;
  }
  return Object.prototype.hasOwnProperty.call(parent, key);
}
function protectedRootMutation(path2) {
  return path2.length === 1 && PROTECTED_ROOT_KEYS.has(path2[0]);
}
function assertVariablePathNotCoupled(path2) {
  if (isGuiVariableCoupledDomainPath(path2))
    throw new Error("GUI_VARIABLE_COUPLED_DOMAIN");
}
function variableSet(state, intent) {
  if (protectedRootMutation(intent.path))
    throw new Error("GUI_VARIABLE_PROTECTED_ROOT");
  assertVariablePathNotCoupled(intent.path);
  const { parent, key } = pathParent(state, intent.path);
  if (!hasContainerKey(parent, key))
    throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
  if (Array.isArray(parent)) {
    const index = Number(key);
    if (!Number.isInteger(index))
      throw new Error("GUI_VARIABLE_ARRAY_INDEX_INVALID");
    parent[index] = clone(intent.value);
  } else {
    parent[key] = clone(intent.value);
  }
}
function variableRename(state, intent) {
  if (protectedRootMutation(intent.path))
    throw new Error("GUI_VARIABLE_PROTECTED_ROOT");
  assertVariablePathNotCoupled(intent.path);
  if (!isGuiVariableDynamicCollectionPath(intent.path.slice(0, -1)))
    throw new Error("GUI_VARIABLE_STRUCTURAL_KEY");
  const { parent, key } = pathParent(state, intent.path);
  if (Array.isArray(parent))
    throw new Error("GUI_VARIABLE_RENAME_ARRAY_UNSUPPORTED");
  if (!Object.prototype.hasOwnProperty.call(parent, key))
    throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
  if (key === intent.newKey)
    throw new Error("GUI_INTENT_NO_CHANGE");
  if (Object.prototype.hasOwnProperty.call(parent, intent.newKey))
    throw new Error("GUI_VARIABLE_KEY_EXISTS");
  parent[intent.newKey] = parent[key];
  delete parent[key];
}
function variableDelete(state, intent) {
  if (protectedRootMutation(intent.path))
    throw new Error("GUI_VARIABLE_PROTECTED_ROOT");
  assertVariablePathNotCoupled(intent.path);
  if (!isGuiVariableDynamicCollectionPath(intent.path.slice(0, -1)))
    throw new Error("GUI_VARIABLE_STRUCTURAL_KEY");
  const { parent, key } = pathParent(state, intent.path);
  if (!hasContainerKey(parent, key))
    throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
  if (Array.isArray(parent)) {
    const index = Number(key);
    if (!Number.isInteger(index))
      throw new Error("GUI_VARIABLE_ARRAY_INDEX_INVALID");
    parent.splice(index, 1);
  } else {
    delete parent[key];
  }
}
function variableAdd(state, intent) {
  assertVariablePathNotCoupled(intent.parentPath);
  if (!isGuiVariableDynamicCollectionPath(intent.parentPath))
    throw new Error("GUI_VARIABLE_STRUCTURAL_CONTAINER");
  let parent = state;
  for (const segment of intent.parentPath) {
    if (Array.isArray(parent)) {
      const index = Number(segment);
      if (!Number.isInteger(index) || index < 0 || index >= parent.length)
        throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
      parent = parent[index];
      continue;
    }
    if (!isRecord(parent) || !Object.prototype.hasOwnProperty.call(parent, segment))
      throw new Error("GUI_VARIABLE_PATH_NOT_FOUND");
    parent = parent[segment];
  }
  if (!isRecord(parent))
    throw new Error("GUI_VARIABLE_ADD_PARENT_NOT_OBJECT");
  if (Object.prototype.hasOwnProperty.call(parent, intent.key))
    throw new Error("GUI_VARIABLE_KEY_EXISTS");
  parent[intent.key] = clone(intent.value);
}
function applyGuiIntent(input, intent) {
  if (intent.type === "equipment.equip" || intent.type === "equipment.unequip")
    return applyEquipmentIntent(input, intent);
  const state = clone(input);
  if (intent.type === "outfit.wear")
    wearOutfit(state, intent);
  else if (intent.type === "attribute.spend")
    spendCorePoint(ownerRecord2(state, intent.owner), intent.attribute);
  else if (intent.type === "inventory.delete")
    inventoryDelete(state, intent);
  else if (intent.type === "image.set")
    imageSet(state, intent);
  else if (intent.type === "familiar.flag.set")
    familiarFlagSet(state, intent);
  else if (intent.type === "skill.update")
    updateMaincharEditableEntry(state, "Skills", intent.skillKey, intent.fields);
  else if (intent.type === "skill.delete")
    deleteMaincharEditableEntry(state, "Skills", intent.skillKey);
  else if (intent.type === "talent.update")
    updateMaincharEditableEntry(state, talentCollection(state, intent.talentKey), intent.talentKey, intent.fields);
  else if (intent.type === "talent.delete")
    deleteMaincharEditableEntry(state, talentCollection(state, intent.talentKey), intent.talentKey);
  else if (intent.type === "worldcalc.update")
    worldCalcUpdate(state, intent);
  else if (intent.type === "worldcalc.delete")
    worldCalcDelete(state, intent);
  else if (intent.type === "realestate.update")
    realEstateUpdate(state, intent);
  else if (intent.type === "realestate.clear")
    realEstateClear(state, intent);
  else if (intent.type === "variable.set")
    variableSet(state, intent);
  else if (intent.type === "variable.rename")
    variableRename(state, intent);
  else if (intent.type === "variable.delete")
    variableDelete(state, intent);
  else if (intent.type === "variable.add")
    variableAdd(state, intent);
  else {
    const neverIntent = intent;
    throw new Error("GUI_INTENT_UNSUPPORTED: " + JSON.stringify(neverIntent));
  }
  return state;
}
function escapePointerToken(value) {
  return value.replace(/~/g, "~0").replace(/\//g, "~1");
}
function diffValue(before, after, path2, out) {
  if (same(before, after))
    return;
  if (before === void 0) {
    out.push({ op: "add", path: path2, value: clone(after) });
    return;
  }
  if (after === void 0) {
    out.push({ op: "remove", path: path2 });
    return;
  }
  if (isRecord(before) && isRecord(after)) {
    const beforeKeys = Object.keys(before);
    const afterKeys = Object.keys(after);
    for (const key of beforeKeys) {
      if (!Object.prototype.hasOwnProperty.call(after, key)) {
        out.push({ op: "remove", path: path2 + "/" + escapePointerToken(key) });
      }
    }
    for (const key of afterKeys) {
      const childPath = path2 + "/" + escapePointerToken(key);
      if (!Object.prototype.hasOwnProperty.call(before, key))
        out.push({ op: "add", path: childPath, value: clone(after[key]) });
      else
        diffValue(before[key], after[key], childPath, out);
    }
    return;
  }
  out.push({ op: "replace", path: path2, value: clone(after) });
}
function buildStatePatch(before, after) {
  const out = [];
  diffValue(before, after, "", out);
  return out;
}
function buildGuiIntentPatch(before, after) {
  return buildStatePatch(before, after);
}

// dist/src/shared/domain/turn-reconciliation.js
var TURN_RECONCILIATION_VERSION = "turn-reconciliation-v1";
var MAX_LEVEL = 140;
var NEEDS = ["Hunger", "Thirst", "Bladder"];
function touched(patch) {
  return { paths: patch.map((operation) => operation.path) };
}
function wrote(t, path2) {
  return t.paths.some((written) => written === path2 || written === path2 + "/0" || path2.startsWith(written + "/"));
}
function num(owner, key) {
  const value = Number(tupleValue(owner[key]));
  return owner[key] === void 0 || !Number.isFinite(value) ? null : value;
}
function setNum(owner, key, value) {
  if (Array.isArray(owner[key]))
    owner[key][0] = value;
  else
    owner[key] = value;
}
var round = (value, digits = 3) => Math.round(value * 10 ** digits) / 10 ** digits;
function readClock(state) {
  const world = state.World;
  const calendar = normalizeCalendar(world.Calendar);
  const time = parseClock(tupleValue(world.Time));
  if (!calendar.Today)
    return { calendar: null, minutes: time };
  return { calendar, minutes: time === null ? null : dayNumber(calendar, calendar.Today) * 1440 + time };
}
function advanceClock(before, next, t) {
  const world = next.World;
  const start = readClock(before);
  const wroteDate = wrote(t, "/World/Date");
  const wroteTime = wrote(t, "/World/Time");
  const now = readClock(next);
  const startTime = parseClock(tupleValue(before.World.Time));
  const nowTime = parseClock(tupleValue(world.Time));
  if (!now.calendar || !start.calendar || start.minutes === null) {
    if (startTime === null)
      return 0;
    let elapsed = wroteTime && nowTime !== null ? nowTime - startTime : 1;
    if (elapsed < 0 && !wroteDate)
      elapsed += 1440;
    if (!wroteTime && nowTime !== null)
      setTime(world, formatClock(startTime + 1));
    return Math.max(0, elapsed);
  }
  let target;
  if (!wroteDate && !wroteTime)
    target = start.minutes + 1;
  else {
    const day = wroteDate ? dayNumber(now.calendar, now.calendar.Today) : Math.floor(start.minutes / 1440);
    const clock = wroteTime && nowTime !== null ? nowTime : start.minutes % 1440;
    target = day * 1440 + clock;
    if (!wroteDate && target < start.minutes)
      target += 1440;
  }
  const calendar = now.calendar;
  const today = dateFromDayNumber(calendar, Math.floor(target / 1440));
  const record = asRecord(world.Calendar);
  record.Today = { ...today };
  world.Calendar = record;
  setTuple2(world, "Date", formatDate(calendar, today));
  setTime(world, formatClock(target % 1440));
  return Math.max(0, target - start.minutes);
}
function setTuple2(owner, key, value) {
  if (Array.isArray(owner[key]))
    owner[key][0] = value;
  else
    owner[key] = [value, key];
}
function setTime(world, value) {
  setTuple2(world, "Time", value);
}
function nowStamp(state) {
  return { Date: text(tupleValue(state.World.Date)), Time: text(tupleValue(state.World.Time)) };
}
function expireEffects(owner, state) {
  const clock = readClock(state);
  if (!clock.calendar || clock.minutes === null)
    return;
  const buffs = asRecord(owner.Buffs);
  for (const [key, raw] of Object.entries(buffs)) {
    const until = asRecord(asRecord(raw).Until);
    if (!until.Date && !until.Time)
      continue;
    const date = until.Date ? parseDate(clock.calendar, text(until.Date), clock.calendar.Today) : clock.calendar.Today;
    const time = parseClock(until.Time) ?? 0;
    if (!date)
      continue;
    if (dayNumber(clock.calendar, date) * 1440 + time <= clock.minutes)
      delete buffs[key];
  }
}
function levelUp(owner, basePath2, t) {
  const exp = num(owner, "Exp");
  const level = num(owner, "Level");
  if (exp === null || level === null || exp < 1e3 || level >= MAX_LEVEL)
    return false;
  if (wrote(t, basePath2 + "/Level"))
    return false;
  const gained = Math.min(Math.floor(exp / 1e3), MAX_LEVEL - level);
  setNum(owner, "Level", level + gained);
  setNum(owner, "Exp", exp - gained * 1e3);
  const points = num(owner, "Core-points");
  if (points !== null || basePath2 === "/Mainchar") {
    if (owner["Core-points"] === void 0)
      owner["Core-points"] = [0, "Unassigned Points"];
    setNum(owner, "Core-points", (points ?? 0) + gained * 5);
  }
  return true;
}
function rate(physiology, mods, field, base, key) {
  const own = Number(asRecord(physiology.Rates)[field]);
  const value = Number.isFinite(own) && asRecord(physiology.Rates)[field] !== void 0 ? own : base;
  return Math.max(0, value * mods[key].times + mods[key].add);
}
function tickBody(owner, basePath2, hours, t) {
  const physiology = asRecord(owner.Physiology);
  if (!Object.keys(physiology).length)
    return;
  const slept = Math.min(hours, Math.max(0, Number(physiology.Slept) || 0));
  const awake = Math.max(0, hours - slept);
  delete physiology.Slept;
  const mods = effectRateMods(owner);
  const at2 = basePath2 + "/Physiology/";
  for (const need of NEEDS) {
    if (wrote(t, at2 + need))
      continue;
    const awakeRate = rate(physiology, mods, need, DEFAULT_RATES[need], need);
    const sleepRate = rate(physiology, mods, need + "Sleep", DEFAULT_RATES[need + "Sleep"], need);
    const current = Number(physiology[need]) || 0;
    physiology[need] = round(Math.min(10, Math.max(0, current + awakeRate * awake + sleepRate * slept)));
  }
  const reproductive = asRecord(physiology.Reproductive);
  const capacity = Number(reproductive.SemenCapacityMl);
  if (reproductive.SemenCapacityMl !== null && Number.isFinite(capacity) && capacity > 0 && !wrote(t, at2 + "Reproductive/SemenMl")) {
    const perHour = rate(physiology, mods, "SemenMl", capacity / 24, "SemenMl");
    const current = Number(reproductive.SemenMl);
    reproductive.SemenMl = round(Math.min(capacity, (Number.isFinite(current) ? current : capacity) + perHour * hours), 2);
  }
  const staMax = num(owner, "Sta_max");
  const staNow = num(owner, "Sta_curr");
  if (staMax !== null && staNow !== null && !wrote(t, basePath2 + "/Sta_curr")) {
    const share = rate(physiology, mods, "Stamina", DEFAULT_RATES.Stamina, "Stamina");
    const next = slept >= 6 ? staMax : staNow + staMax * share * hours;
    setNum(owner, "Sta_curr", Math.round(Math.min(staMax, next)));
  }
  const mpMax = num(owner, "Mp_max");
  const mpNow = num(owner, "Mp_curr");
  if (mpMax !== null && mpNow !== null && slept > 0 && !wrote(t, basePath2 + "/Mp_curr")) {
    setNum(owner, "Mp_curr", Math.round(Math.min(mpMax, slept >= 6 ? mpMax : mpNow + mpMax * slept / 6)));
  }
  owner.Physiology = physiology;
}
function restoreFully(owner) {
  for (const [current, maximum] of [["Hp_curr", "Hp_max"], ["Mp_curr", "Mp_max"], ["Sta_curr", "Sta_max"]]) {
    const top = num(owner, maximum);
    if (top !== null && owner[current] !== void 0)
      setNum(owner, current, top);
  }
}
function stampTouched(next, patch, turn) {
  for (const operation of patch) {
    if (operation.op === "remove")
      continue;
    const parts = pointerParts(operation.path);
    let record;
    if (parts[0] === "Mainchar" && parts[1] === "Conditions" && parts[2])
      record = asRecord(next.Mainchar.Conditions)[parts[2]];
    else if (parts[0] === "Familiar" && ["Conditions", "MentalStates", "InnerThreads"].includes(parts[2]) && parts[3])
      record = asRecord(asRecord(asRecord(next.Familiar)[parts[1]])[parts[2]])[parts[3]];
    else if (parts[0] === "Narrative" && parts[1] === "GM_Notes" && parts[2] === "Active" && parts[3])
      record = asRecord(next.Narrative.GM_Notes.Active)[parts[3]];
    if (isRecord(record))
      record.LastTouchedTurn = turn;
  }
}
function syncPresence(before, next, t) {
  const ids = actorIds(next);
  const was = new Set(Object.keys(asRecord(before.Narrative.Scene.Focus)).filter((key) => ids.has(key)));
  const now = new Set(Object.keys(asRecord(next.Narrative.Scene.Focus)).filter((key) => ids.has(key)));
  const place = text(tupleValue(next.World.Location));
  const stamp = nowStamp(next);
  const npcs = asRecord(next.Narrative.NPCs);
  const familiar = asRecord(next.Familiar);
  for (const id of ids) {
    const npc = asRecord(npcs[id]);
    const member = asRecord(familiar[id]);
    const isFamiliar = isRecord(familiar[id]);
    const base = isFamiliar ? "/Familiar/" + id : "/Narrative/NPCs/" + id;
    if (now.has(id)) {
      if (place && !wrote(t, base + "/Location")) {
        if (isFamiliar)
          setTuple2(member, "Location", place);
        if (isRecord(npcs[id]))
          npc.Location = place;
      }
    } else if (was.has(id) && isRecord(npcs[id]) && !wrote(t, "/Narrative/NPCs/" + id + "/LastSeenAt")) {
      npc.LastSeenAt = { ...stamp };
    }
    if (isFamiliar) {
      if (Array.isArray(member.Is_present))
        setTuple2(member, "Is_present", now.has(id));
      else
        member.Is_present = now.has(id);
    }
  }
}
function reconcileTurn(before, afterModel, patch) {
  const next = clone(afterModel);
  const t = touched(patch);
  const minutes = advanceClock(before, next, t);
  const hours = minutes / 60;
  const turn = (Number(before.Narrative.Turn) || 0) + 1;
  const owners = [[next.Mainchar, "/Mainchar", before.Mainchar]];
  for (const [id, member] of Object.entries(asRecord(next.Familiar)))
    if (isRecord(member))
      owners.push([member, "/Familiar/" + id, asRecord(asRecord(before.Familiar)[id])]);
  for (const [owner, basePath2, previous] of owners) {
    dropGarmentStates(owner);
    expireEffects(owner, next);
    const levelled = levelUp(owner, basePath2, t);
    const effectsMoved = JSON.stringify(effectStatBonus(owner)) !== JSON.stringify(effectStatBonus(previous));
    if (levelled || effectsMoved)
      recalculateEquipmentDerivedStats(owner);
    if (levelled)
      restoreFully(owner);
    if (hours > 0)
      tickBody(owner, basePath2, hours, t);
    else
      delete asRecord(owner.Physiology).Slept;
    const physiology = asRecord(owner.Physiology);
    if (Object.keys(physiology).length)
      physiology.LastPhysAt = nowStamp(next);
  }
  syncPresence(before, next, t);
  stampTouched(next, patch, turn);
  next.Narrative.Turn = turn;
  return next;
}

// dist/src/shared/domain/equipment-reconciliation.js
var DERIVED_INPUT_FIELDS = /* @__PURE__ */ new Set([
  "Level",
  "Strength",
  "Agility",
  "Constitution",
  "Intelligence",
  "Wisdom",
  "Equipment",
  ...Object.entries(ATTRIBUTE_SHORT_NAMES).filter(([key]) => key !== "Charisma" && key !== "Core-points").flatMap(([, short]) => short.map((name) => name.toUpperCase()))
]);
function mergeTarget(targets, target) {
  const key = target.kind === "player" ? "player" : "familiar:" + target.id;
  const existing = targets.get(key);
  if (!existing) {
    targets.set(key, target);
    return;
  }
  existing.equipmentTouched = existing.equipmentTouched || target.equipmentTouched;
}
function allFamiliarIds(before, after) {
  return [.../* @__PURE__ */ new Set([...Object.keys(asRecord(before.Familiar)), ...Object.keys(asRecord(after.Familiar))])];
}
function collectTargets(before, after, patch) {
  const targets = /* @__PURE__ */ new Map();
  for (const operation of patch) {
    const parts = pointerParts(operation.path);
    if (!parts.length)
      continue;
    if (parts[0] === "Mainchar") {
      if (parts.length === 1) {
        mergeTarget(targets, { kind: "player", equipmentTouched: true });
        continue;
      }
      if (DERIVED_INPUT_FIELDS.has(parts[1])) {
        mergeTarget(targets, { kind: "player", equipmentTouched: parts[1] === "Equipment" });
      }
      continue;
    }
    if (parts[0] !== "Familiar")
      continue;
    if (parts.length === 1) {
      for (const id2 of allFamiliarIds(before, after)) {
        mergeTarget(targets, { kind: "familiar", id: id2, equipmentTouched: true });
      }
      continue;
    }
    const id = parts[1];
    if (parts.length === 2) {
      mergeTarget(targets, { kind: "familiar", id, equipmentTouched: true });
      continue;
    }
    if (DERIVED_INPUT_FIELDS.has(parts[2])) {
      mergeTarget(targets, { kind: "familiar", id, equipmentTouched: parts[2] === "Equipment" });
    }
  }
  return [...targets.values()];
}
function familiarOwner(state, id) {
  const owner = asRecord(state.Familiar)[id];
  return isRecord(owner) ? owner : null;
}
function reconcileModelEquipmentState(before, afterModel, canonicalPatch) {
  const next = clone(afterModel);
  for (const target of collectTargets(before, afterModel, canonicalPatch)) {
    const beforeOwner = target.kind === "player" ? before.Mainchar : familiarOwner(before, target.id);
    const nextOwner = target.kind === "player" ? next.Mainchar : familiarOwner(next, target.id);
    if (!nextOwner)
      continue;
    if (target.equipmentTouched) {
      assertEquipmentCapacity(nextOwner);
      applyEquipmentAggregateStatDelta(nextOwner, beforeOwner?.Equipment, nextOwner.Equipment);
    }
    recalculateEquipmentDerivedStats(nextOwner);
  }
  return next;
}

// dist/src/service/state-service.js
var HPH_SCENE_ROOT = "/Narrative/Scene/HPH";
var ModelPatchRejectedError = class extends Error {
  constructor(message2) {
    super(message2);
    this.name = "ModelPatchRejectedError";
  }
};
function withRequiredModelStructuralParents(state, patch) {
  const scene = state.Narrative.Scene;
  const hphMissing = !Object.prototype.hasOwnProperty.call(scene, "HPH");
  if (!hphMissing)
    return [...patch];
  const writesHphRoot = patch.some((operation) => operation.path === HPH_SCENE_ROOT);
  const writesHphDescendant = patch.some((operation) => operation.path.startsWith(HPH_SCENE_ROOT + "/"));
  if (!writesHphDescendant || writesHphRoot)
    return [...patch];
  return [{ op: "add", path: HPH_SCENE_ROOT, value: {} }, ...patch];
}
var StateService = class {
  storage;
  reducers;
  projections;
  store;
  materializer;
  anchors;
  mutex = new ScopeMutex();
  constructor(storage, reducers, projections) {
    this.storage = storage;
    this.reducers = reducers;
    this.projections = projections;
    this.store = new EventStore(storage);
    this.materializer = new Materializer(this.store, reducers);
    this.anchors = new AnchorStore(storage);
  }
  async verifyPortableSnapshot(snapshot) {
    if (!snapshot || snapshot.format !== PORTABLE_SNAPSHOT_FORMAT)
      throw new Error("UNSUPPORTED_PORTABLE_SNAPSHOT_FORMAT");
    const { snapshotHash, ...payload } = snapshot;
    if (await canonicalHash(payload) !== snapshotHash)
      throw new Error("PORTABLE_SNAPSHOT_HASH_MISMATCH");
    const reducer = this.reducers.get(snapshot.reducerVersion);
    this.projections.get(snapshot.projectionSeed.projectionVersion);
    const normalized = reducer.normalize(snapshot.state);
    const errors = reducer.validate(normalized);
    if (errors.length)
      throw new Error("PORTABLE_SNAPSHOT_INVALID_STATE: " + errors.join("; "));
    if (await canonicalHash(normalized) !== snapshot.stateHash)
      throw new Error("PORTABLE_SNAPSHOT_STATE_HASH_MISMATCH");
    if (await canonicalHash(snapshot.projectionSeed.projection) !== snapshot.projectionSeed.promptViewHash) {
      throw new Error("PORTABLE_SNAPSHOT_PROJECTION_HASH_MISMATCH");
    }
    return normalized;
  }
  /**
   * Append a new semantic base to an existing physical journal without binding
   * it to the transcript yet. The backend performs the transcript/head race
   * checks and only then atomically replaces the RootAnchor.
   *
   * The previous physical tip is journal ancestry only; it is never selected
   * as semantic state authority for the new base.
   */
  async stageCheckpointBase(scope, input) {
    return this.mutex.run(scope, async () => {
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== "ok" || !physical.head || !physical.headHash) {
        throw new Error("CHECKPOINT_STORE_NOT_WRITABLE: " + physical.status);
      }
      const reducer = this.reducers.get(input.reducerVersion);
      const state = reducer.normalize(input.state);
      const errors = reducer.validate(state);
      if (errors.length)
        throw new Error("Invalid checkpoint state: " + errors.join("; "));
      const stateHash = await canonicalHash(state);
      const baseId = createId("base");
      const transactionId = createId("tx");
      const defaultView = this.projections.get(input.projectionVersion).build(state);
      const defaultPromptViewHash = await canonicalHash(defaultView);
      let projectionBinding;
      let projectionSeed;
      if (input.projectionSeed) {
        const seed = structuredClone(input.projectionSeed);
        this.projections.get(seed.projectionVersion);
        const seedHash = await canonicalHash(seed.projection);
        if (seedHash !== seed.promptViewHash)
          throw new Error("CHECKPOINT_PROJECTION_SEED_HASH_MISMATCH");
        projectionSeed = seed;
        projectionBinding = {
          sourceKind: "base-seed",
          sourceBaseId: baseId,
          projectionVersion: seed.projectionVersion,
          promptProtocolVersion: seed.promptProtocolVersion,
          promptViewHash: seed.promptViewHash
        };
      } else {
        projectionBinding = {
          sourceKind: "node",
          sourceNodeId: baseId,
          sourceStateHash: stateHash,
          projectionVersion: input.projectionVersion,
          promptProtocolVersion: input.promptProtocolVersion,
          promptViewHash: defaultPromptViewHash
        };
      }
      const base = {
        eventFormatVersion: EVENT_FORMAT_VERSION,
        id: baseId,
        scope,
        kind: "fork",
        stateSchemaVersion: input.stateSchemaVersion,
        reducerVersion: input.reducerVersion,
        state,
        stateHash,
        projectionBinding,
        ...projectionSeed ? { projectionSeed } : {},
        ...input.transcriptBoundary ? { transcriptBoundary: structuredClone(input.transcriptBoundary) } : {},
        provenance: structuredClone(input.provenance),
        createdAt: isoNow()
      };
      const baseArtifactHash = await this.store.writeBase(base);
      await this.store.writeRevision({
        eventFormatVersion: EVENT_FORMAT_VERSION,
        revisionId: createId("rev"),
        scope,
        previousStoreRevisionId: physical.head.revisionId,
        previousStoreRevisionHash: physical.headHash,
        transactionId,
        committedArtifacts: [{ type: "base", id: baseId, hash: baseArtifactHash }],
        semanticTipNodeId: baseId,
        semanticTipStateHash: stateHash,
        createdAt: isoNow()
      });
      const result = { nodeId: baseId, stateHash, state };
      return result;
    });
  }
  async createGenesis(scope, input = {}) {
    return this.mutex.run(scope, async () => {
      const head = await this.store.resolveStoreHead(scope);
      if (head.status !== "empty")
        throw new Error("GENESIS_ALREADY_EXISTS_OR_STORE_UNHEALTHY: " + head.status);
      const reducerVersion = input.reducerVersion ?? CURRENT_REDUCER_VERSION;
      const projectionVersion = input.projectionVersion ?? CURRENT_PROJECTION_VERSION;
      const promptProtocolVersion = input.promptProtocolVersion ?? "ffmvu-model-state-v1";
      const stateSchemaVersion = input.stateSchemaVersion ?? reducerVersion;
      const reducer = this.reducers.get(reducerVersion);
      const state = reducer.normalize(input.state ?? (reducerVersion === LEGACY_REDUCER_VERSION ? createLegacyDefaultState() : createDefaultState()));
      const errors = reducer.validate(state);
      if (errors.length)
        throw new Error("Invalid genesis state: " + errors.join("; "));
      const stateHash = await canonicalHash(state);
      const baseId = createId("base");
      const transactionId = createId("tx");
      const defaultView = this.projections.get(projectionVersion).build(state);
      const defaultPromptViewHash = await canonicalHash(defaultView);
      let projectionBinding;
      let projectionSeed;
      if (input.projectionSeed) {
        const seed = structuredClone(input.projectionSeed);
        this.projections.get(seed.projectionVersion);
        const seedHash = await canonicalHash(seed.projection);
        if (seedHash !== seed.promptViewHash)
          throw new Error("GENESIS_PROJECTION_SEED_HASH_MISMATCH");
        projectionSeed = seed;
        projectionBinding = {
          sourceKind: "base-seed",
          sourceBaseId: baseId,
          projectionVersion: seed.projectionVersion,
          promptProtocolVersion: seed.promptProtocolVersion,
          promptViewHash: seed.promptViewHash
        };
      } else {
        projectionBinding = {
          sourceKind: "node",
          sourceNodeId: baseId,
          sourceStateHash: stateHash,
          projectionVersion,
          promptProtocolVersion,
          promptViewHash: defaultPromptViewHash
        };
      }
      const base = {
        eventFormatVersion: EVENT_FORMAT_VERSION,
        id: baseId,
        scope,
        kind: input.kind ?? "genesis",
        stateSchemaVersion,
        reducerVersion,
        state,
        stateHash,
        projectionBinding,
        ...projectionSeed ? { projectionSeed } : {},
        ...input.transcriptBoundary ? { transcriptBoundary: structuredClone(input.transcriptBoundary) } : {},
        ...input.provenance ? { provenance: structuredClone(input.provenance) } : {},
        createdAt: isoNow()
      };
      const baseArtifactHash = await this.store.writeBase(base);
      const revision = { eventFormatVersion: EVENT_FORMAT_VERSION, revisionId: createId("rev"), scope, previousStoreRevisionId: null, previousStoreRevisionHash: null, transactionId, committedArtifacts: [{ type: "base", id: baseId, hash: baseArtifactHash }], semanticTipNodeId: baseId, semanticTipStateHash: stateHash, createdAt: isoNow() };
      await this.store.writeRevision(revision);
      const result = { nodeId: baseId, stateHash, state };
      await this.anchors.putRoot({ anchorId: "root", scope, baseNodeId: baseId, tipNodeId: baseId, updatedAt: isoNow() });
      return result;
    });
  }
  async startNewGame(scope, payload, transcriptBoundary) {
    const state = applyGameStartPayload(createDefaultState(), payload);
    return this.createGenesis(scope, {
      state,
      kind: "genesis",
      ...transcriptBoundary ? { transcriptBoundary } : {},
      provenance: { source: "gamestart-v1.4", gameStarted: true }
    });
  }
  async importLegacyState(scope, input, transcriptBoundary) {
    const extracted = await extractLegacyImport(input);
    return this.createGenesis(scope, {
      state: extracted.state,
      kind: "legacy-import",
      reducerVersion: LEGACY_REDUCER_VERSION,
      projectionVersion: extracted.projectionSeed?.projectionVersion ?? LEGACY_PROJECTION_VERSION,
      promptProtocolVersion: extracted.projectionSeed?.promptProtocolVersion ?? "ffmvu-model-state-v1",
      stateSchemaVersion: LEGACY_REDUCER_VERSION,
      ...extracted.projectionSeed ? { projectionSeed: extracted.projectionSeed } : {},
      ...transcriptBoundary ? { transcriptBoundary } : {},
      provenance: extracted.provenance
    });
  }
  async exportPortableSnapshot(scope, nodeId) {
    if (!await this.store.isNodeCommitted(scope, nodeId))
      throw new Error("SNAPSHOT_NODE_NOT_COMMITTED");
    const materialized = await this.materializer.materialize(scope, nodeId);
    const artifact = await this.store.readNode(scope, nodeId);
    const projection = await this.getProjectionForNode(scope, nodeId);
    const portableWithoutHash = {
      format: PORTABLE_SNAPSHOT_FORMAT,
      createdAt: isoNow(),
      source: {
        chatId: scope.chatId,
        nodeId,
        stateHash: materialized.stateHash,
        turn: Number(materialized.state.Narrative.Turn) || 0,
        gameDate: String(materialized.state.World.Date?.[0] ?? ""),
        gameTime: String(materialized.state.World.Time?.[0] ?? "")
      },
      stateSchemaVersion: artifact.value.reducerVersion,
      reducerVersion: artifact.value.reducerVersion,
      state: structuredClone(materialized.state),
      stateHash: materialized.stateHash,
      projectionSeed: {
        projectionVersion: projection.projectionVersion,
        promptProtocolVersion: projection.promptProtocolVersion,
        projection: structuredClone(projection.view),
        promptViewHash: projection.viewHash,
        provenance: "fork-exact"
      }
    };
    const snapshotHash = await canonicalHash(portableWithoutHash);
    return { ...portableWithoutHash, snapshotHash };
  }
  /**
   * Seed a Lumiverse chat branch (CHAT_FORKED) from the source chat's state at
   * the fork point. Unlike a portable-snapshot import, the copied transcript is
   * the same story, so earlier messages stay in model history.
   */
  async importChatFork(scope, snapshot, transcriptBoundary, fork) {
    return this.importPortableSnapshot(scope, snapshot, transcriptBoundary, {
      source: "chat-fork",
      sourceChatId: fork.sourceChatId,
      forkedAtMessageId: fork.forkedAtMessageId
    });
  }
  async importPortableSnapshot(scope, snapshot, transcriptBoundary, provenanceOverride) {
    const normalized = await this.verifyPortableSnapshot(snapshot);
    return this.createGenesis(scope, {
      state: normalized,
      kind: "fork",
      reducerVersion: snapshot.reducerVersion,
      projectionVersion: snapshot.projectionSeed.projectionVersion,
      promptProtocolVersion: snapshot.projectionSeed.promptProtocolVersion,
      stateSchemaVersion: snapshot.stateSchemaVersion,
      projectionSeed: {
        ...structuredClone(snapshot.projectionSeed),
        provenance: "fork-exact"
      },
      ...transcriptBoundary ? { transcriptBoundary } : {},
      provenance: {
        source: "portable-snapshot",
        sourceChatId: snapshot.source.chatId,
        sourceNodeId: snapshot.source.nodeId,
        sourceStateHash: snapshot.source.stateHash,
        sourceSnapshotHash: snapshot.snapshotHash,
        sourceCreatedAt: snapshot.createdAt,
        ...provenanceOverride ?? {}
      }
    });
  }
  /**
   * Verify a portable snapshot exactly as exported, then stage it as a new
   * current-chat checkpoint. Pre-current snapshots are upgraded deterministically
   * to the current schema before staging; their original hashes remain
   * provenance and are never rewritten.
   */
  async stagePortableSnapshotCheckpoint(scope, snapshot, transcriptBoundary, requestId) {
    const normalized = await this.verifyPortableSnapshot(snapshot);
    if (snapshot.reducerVersion !== CURRENT_REDUCER_VERSION) {
      const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
      const migrated = reducer.normalize(normalized);
      const errors = reducer.validate(migrated);
      if (errors.length)
        throw new Error("PORTABLE_SNAPSHOT_MIGRATION_INVALID: " + errors.join("; "));
      return this.stageCheckpointBase(scope, {
        state: migrated,
        ...transcriptBoundary ? { transcriptBoundary } : {},
        reducerVersion: CURRENT_REDUCER_VERSION,
        projectionVersion: CURRENT_PROJECTION_VERSION,
        promptProtocolVersion: "ffmvu-model-state-v1",
        stateSchemaVersion: STATE_SCHEMA_VERSION,
        provenance: {
          source: "portable-snapshot-checkpoint",
          sourceChatId: snapshot.source.chatId,
          sourceNodeId: snapshot.source.nodeId,
          sourceStateHash: snapshot.source.stateHash,
          sourceSnapshotHash: snapshot.snapshotHash,
          sourceCreatedAt: snapshot.createdAt,
          sourceReducerVersion: snapshot.reducerVersion,
          migratedToReducerVersion: CURRENT_REDUCER_VERSION,
          ...requestId ? { requestId } : {}
        }
      });
    }
    return this.stageCheckpointBase(scope, {
      state: normalized,
      ...transcriptBoundary ? { transcriptBoundary } : {},
      reducerVersion: snapshot.reducerVersion,
      projectionVersion: snapshot.projectionSeed.projectionVersion,
      promptProtocolVersion: snapshot.projectionSeed.promptProtocolVersion,
      stateSchemaVersion: snapshot.stateSchemaVersion,
      projectionSeed: {
        ...structuredClone(snapshot.projectionSeed),
        provenance: "fork-exact"
      },
      provenance: {
        source: "portable-snapshot-checkpoint",
        sourceChatId: snapshot.source.chatId,
        sourceNodeId: snapshot.source.nodeId,
        sourceStateHash: snapshot.source.stateHash,
        sourceSnapshotHash: snapshot.snapshotHash,
        sourceCreatedAt: snapshot.createdAt,
        ...requestId ? { requestId } : {}
      }
    });
  }
  /**
   * Stage an active pre-current semantic state as a current-schema checkpoint.
   * The source node is semantic authority; the latest physical journal tip is
   * used only as the previous StoreRevision link.
   */
  async stageLegacyMigrationCheckpoint(scope, input) {
    if (!await this.store.isNodeCommitted(scope, input.parentNodeId))
      throw new Error("CHECKPOINT_MIGRATION_SOURCE_NOT_COMMITTED");
    const parent = await this.materializer.materialize(scope, input.parentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash)
      throw new Error("CHECKPOINT_MIGRATION_STALE_HEAD");
    const artifact = await this.store.readNode(scope, input.parentNodeId);
    if (artifact.value.reducerVersion === CURRENT_REDUCER_VERSION)
      throw new Error("CHECKPOINT_MIGRATION_NOT_REQUIRED");
    const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
    const migrated = reducer.normalize(parent.state);
    const errors = reducer.validate(migrated);
    if (errors.length)
      throw new Error("CHECKPOINT_MIGRATION_TARGET_INVALID: " + errors.join("; "));
    return this.stageCheckpointBase(scope, {
      state: migrated,
      ...input.transcriptBoundary ? { transcriptBoundary: input.transcriptBoundary } : {},
      reducerVersion: CURRENT_REDUCER_VERSION,
      projectionVersion: CURRENT_PROJECTION_VERSION,
      promptProtocolVersion: "ffmvu-model-state-v1",
      stateSchemaVersion: STATE_SCHEMA_VERSION,
      provenance: {
        source: "schema-migration-checkpoint",
        sourceNodeId: parent.nodeId,
        sourceStateHash: parent.stateHash,
        sourceReducerVersion: artifact.value.reducerVersion,
        migratedToReducerVersion: CURRENT_REDUCER_VERSION,
        requestId: input.requestId
      }
    });
  }
  /**
   * Upgrade one pre-current head to the current schema without involving the UI,
   * a copied snapshot, or an LLM. The resulting migration commit preserves
   * the existing transcript/variant lineage just like any other system state
   * transition.
   */
  async autoMigrateLegacyState(scope, input) {
    if (!await this.store.isNodeCommitted(scope, input.parentNodeId))
      throw new Error("AUTO_MIGRATION_SOURCE_NOT_COMMITTED");
    const parent = await this.materializer.materialize(scope, input.parentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash)
      throw new Error("AUTO_MIGRATION_STALE_HEAD");
    const artifact = await this.store.readNode(scope, input.parentNodeId);
    if (artifact.value.reducerVersion === CURRENT_REDUCER_VERSION)
      throw new Error("AUTO_MIGRATION_NOT_REQUIRED");
    const reducer = this.reducers.get(CURRENT_REDUCER_VERSION);
    const target = reducer.normalize(parent.state);
    const errors = reducer.validate(target);
    if (errors.length)
      throw new Error("AUTO_MIGRATION_TARGET_INVALID: " + errors.join("; "));
    const patch = buildStatePatch(parent.state, target);
    assertPatchResourceLimits(patch);
    return this.commitPatch(scope, {
      parentNodeId: parent.nodeId,
      expectedParentStateHash: parent.stateHash,
      patch,
      kind: "migration",
      anchor: structuredClone(input.anchor),
      requestId: input.requestId,
      note: "automatic-schema-upgrade-v1.9",
      reducerVersion: CURRENT_REDUCER_VERSION,
      projectionVersion: CURRENT_PROJECTION_VERSION,
      promptProtocolVersion: "ffmvu-model-state-v1",
      requireCurrentPhysicalTip: true
    });
  }
  async commitGuiIntent(scope, input) {
    if (!input.anchor.lineageAnchorId)
      throw new Error("GUI_LINEAGE_ANCHOR_REQUIRED");
    const parent = await this.materializer.materialize(scope, input.expectedParentNodeId);
    if (parent.stateHash !== input.expectedParentStateHash) {
      throw new Error("GUI_COMMIT_CONFLICT: expected parent state hash mismatch");
    }
    const rawNext = applyGuiIntent(parent.state, input.intent);
    const reducerArtifact = await this.store.readNode(scope, input.expectedParentNodeId);
    const reducer = this.reducers.get(reducerArtifact.value.reducerVersion);
    const next = reducer.normalize(rawNext);
    const errors = reducer.validate(next);
    if (errors.length)
      throw new Error("Invalid GUI intent result: " + errors.join("; "));
    const patch = buildGuiIntentPatch(parent.state, next);
    if (!patch.length)
      throw new Error("GUI_INTENT_NO_CHANGE");
    return this.commitPatch(scope, {
      parentNodeId: input.expectedParentNodeId,
      expectedParentStateHash: input.expectedParentStateHash,
      patch,
      kind: "gui",
      anchor: structuredClone(input.anchor),
      requestId: input.requestId,
      note: "gui-intent:" + input.intent.type
    });
  }
  async commitPatch(scope, input) {
    return this.mutex.run(scope, async () => {
      assertPatchResourceLimits(input.patch);
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== "ok" || !physical.head || !physical.headHash)
        throw new Error("STORE_NOT_WRITABLE: " + physical.status);
      if (input.requireCurrentPhysicalTip && (physical.head.semanticTipNodeId !== input.parentNodeId || input.expectedParentStateHash !== void 0 && physical.head.semanticTipStateHash !== input.expectedParentStateHash))
        throw new Error("COMMIT_STALE_HEAD");
      if (!await this.store.isNodeCommitted(scope, input.parentNodeId))
        throw new Error("PARENT_NOT_COMMITTED");
      const parentArtifact = await this.store.readNode(scope, input.parentNodeId);
      const parent = await this.materializer.materialize(scope, input.parentNodeId);
      if (input.expectedParentStateHash && parent.stateHash !== input.expectedParentStateHash) {
        throw new Error("COMMIT_CONFLICT: expected parent state hash mismatch");
      }
      const reducerVersion = input.reducerVersion ?? parentArtifact.value.reducerVersion;
      const reducer = this.reducers.get(reducerVersion);
      const nextState = reducer.normalize(applyJsonPatch(parent.state, input.patch));
      const errors = reducer.validate(nextState);
      if (errors.length)
        throw new Error("Invalid commit result: " + errors.join("; "));
      const resultStateHash = await canonicalHash(nextState);
      const commitId = createId("node");
      const transactionId = createId("tx");
      const projectionVersion = input.projectionVersion ?? parentArtifact.value.projectionBinding.projectionVersion;
      const promptProtocolVersion = input.promptProtocolVersion ?? parentArtifact.value.projectionBinding.promptProtocolVersion;
      const projection = this.projections.get(projectionVersion).build(nextState);
      const promptViewHash = await canonicalHash(projection);
      const patchHash = await canonicalHash(input.patch);
      const commit = {
        eventFormatVersion: EVENT_FORMAT_VERSION,
        id: commitId,
        scope,
        kind: input.kind,
        anchor: structuredClone(input.anchor ?? {}),
        parentNodeId: parent.nodeId,
        parentStateHash: parent.stateHash,
        patch: structuredClone(input.patch),
        patchHash,
        reducerVersion,
        resultStateHash,
        projectionBinding: { sourceKind: "node", sourceNodeId: commitId, sourceStateHash: resultStateHash, projectionVersion, promptProtocolVersion, promptViewHash },
        transactionId,
        previousStoreRevisionId: physical.head.revisionId,
        previousStoreRevisionHash: physical.headHash,
        ...input.requestId ? { requestId: input.requestId } : {},
        ...input.note ? { note: input.note } : {},
        createdAt: isoNow()
      };
      const commitArtifactHash = await this.store.writeCommit(commit);
      const revision = { eventFormatVersion: EVENT_FORMAT_VERSION, revisionId: createId("rev"), scope, previousStoreRevisionId: physical.head.revisionId, previousStoreRevisionHash: physical.headHash, transactionId, committedArtifacts: [{ type: "commit", id: commitId, hash: commitArtifactHash }], semanticTipNodeId: commitId, semanticTipStateHash: resultStateHash, createdAt: isoNow() };
      await this.store.writeRevision(revision);
      const result = { nodeId: commitId, stateHash: resultStateHash, state: nextState };
      return result;
    });
  }
  async finalizeModelAttempt(scope, input) {
    return this.mutex.run(scope, async () => {
      const physical = await this.store.resolveStoreHead(scope);
      if (physical.status !== "ok" || !physical.head || !physical.headHash)
        throw new Error("STORE_NOT_WRITABLE: " + physical.status);
      if (!await this.store.isNodeCommitted(scope, input.expectedParentNodeId))
        throw new Error("PARENT_NOT_COMMITTED");
      const parentArtifact = await this.store.readNode(scope, input.expectedParentNodeId);
      const parent = await this.materializer.materialize(scope, input.expectedParentNodeId);
      if (parent.stateHash !== input.expectedParentStateHash)
        throw new Error("MODEL_COMMIT_CONFLICT: frozen parent state hash mismatch");
      const reducer = this.reducers.get(parentArtifact.value.reducerVersion);
      const rawPatch = input.patch ?? [];
      let canonicalPatch = [];
      let workingState = structuredClone(parent.state);
      let hasModelPatch = false;
      let canonicalPatchHash;
      let skippedOperations = [];
      let r1State;
      try {
        assertPatchResourceLimits(rawPatch);
        const parentVersion = parentArtifact.value.reducerVersion;
        const flatOutfit = parentVersion === CURRENT_REDUCER_VERSION || parentVersion === V180_REDUCER_VERSION;
        const outfitPatch = flatOutfit ? translateOutfitOperations(parent.state, rawPatch) : rawPatch;
        const currentPatch = parentVersion === CURRENT_REDUCER_VERSION ? translateRetiredOperations(parent.state, outfitPatch) : outfitPatch;
        const patchWithStructuralParents = withRequiredModelStructuralParents(parent.state, currentPatch);
        const salvaged = salvageModelPatch(parent.state, patchWithStructuralParents, input.authorization, reducer);
        canonicalPatch = salvaged.canonicalPatch;
        skippedOperations = salvaged.skipped;
        workingState = salvaged.state;
        assertPatchResourceLimits(canonicalPatch);
        hasModelPatch = canonicalPatch.length > 0;
        canonicalPatchHash = hasModelPatch ? await canonicalHash(canonicalPatch) : void 0;
        r1State = hasModelPatch ? reducer.normalize(applyJsonPatch(parent.state, canonicalPatch)) : structuredClone(parent.state);
        const r1Errors = reducer.validate(r1State);
        if (r1Errors.length)
          throw new Error("Invalid model commit result: " + r1Errors.join("; "));
      } catch (error) {
        throw new ModelPatchRejectedError(String(error));
      }
      const r1StateHash = hasModelPatch ? await canonicalHash(r1State) : parent.stateHash;
      const modelCommitId = hasModelPatch ? createId("node") : null;
      const r1NodeId = modelCommitId ?? parent.nodeId;
      const projectionImplementation = this.projections.get(input.projectionVersion);
      const r1Projection = projectionImplementation.build(r1State);
      const r1PromptViewHash = await canonicalHash(r1Projection);
      let reconciledState = r1State;
      let reconciledStateHash = r1StateHash;
      let reconciliationPatch = [];
      let reconciliationCommitId = null;
      let equipmentChanged = false;
      const isTurn = input.patch !== null && input.patch !== void 0;
      if ((hasModelPatch || isTurn) && parentArtifact.value.reducerVersion === CURRENT_REDUCER_VERSION) {
        try {
          const equipped = reducer.normalize(reconcileModelEquipmentState(parent.state, r1State, canonicalPatch));
          equipmentChanged = buildStatePatch(r1State, equipped).length > 0;
          const candidate = isTurn ? reducer.normalize(reconcileTurn(parent.state, equipped, canonicalPatch)) : equipped;
          const errors = reducer.validate(candidate);
          if (errors.length)
            throw new Error("Invalid equipment reconciliation result: " + errors.join("; "));
          reconciliationPatch = buildStatePatch(r1State, candidate);
          assertPatchResourceLimits(reconciliationPatch);
          if (reconciliationPatch.length) {
            reconciledState = candidate;
            reconciledStateHash = await canonicalHash(candidate);
            reconciliationCommitId = createId("node");
          }
        } catch (error) {
          throw new ModelPatchRejectedError("EQUIPMENT_RECONCILIATION_FAILED: " + String(error));
        }
      }
      const preConsumptionNodeId = reconciliationCommitId ?? r1NodeId;
      const preConsumptionState = reconciledState;
      const preConsumptionStateHash = reconciledStateHash;
      const nextProjection = projectionImplementation.build(preConsumptionState);
      const nextPromptViewHash = await canonicalHash(nextProjection);
      const transactionId = createId("tx");
      const commits = [];
      if (modelCommitId) {
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION,
          id: modelCommitId,
          scope,
          kind: "model",
          anchor: structuredClone(input.anchor),
          parentNodeId: parent.nodeId,
          parentStateHash: parent.stateHash,
          patch: structuredClone(canonicalPatch),
          patchHash: canonicalPatchHash,
          reducerVersion: parentArtifact.value.reducerVersion,
          resultStateHash: r1StateHash,
          projectionBinding: { sourceKind: "node", sourceNodeId: modelCommitId, sourceStateHash: r1StateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: r1PromptViewHash },
          transactionId,
          previousStoreRevisionId: physical.head.revisionId,
          previousStoreRevisionHash: physical.headHash,
          requestId: input.requestId,
          ...input.rawGenerationHash ? { rawGenerationHash: input.rawGenerationHash } : {},
          ...input.rawPatchPayloadHash ? { rawPatchPayloadHash: input.rawPatchPayloadHash } : {},
          ...input.storedMessageTextHash ? { storedMessageTextHash: input.storedMessageTextHash } : {},
          ...input.presetVersion ? { presetVersion: input.presetVersion } : {},
          createdAt: isoNow()
        });
      }
      if (reconciliationCommitId) {
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION,
          id: reconciliationCommitId,
          scope,
          kind: "system",
          anchor: structuredClone(input.anchor),
          parentNodeId: r1NodeId,
          parentStateHash: r1StateHash,
          patch: structuredClone(reconciliationPatch),
          patchHash: await canonicalHash(reconciliationPatch),
          reducerVersion: parentArtifact.value.reducerVersion,
          resultStateHash: reconciledStateHash,
          projectionBinding: { sourceKind: "node", sourceNodeId: reconciliationCommitId, sourceStateHash: reconciledStateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
          transactionId,
          previousStoreRevisionId: physical.head.revisionId,
          previousStoreRevisionHash: physical.headHash,
          requestId: input.requestId,
          note: [equipmentChanged ? EQUIPMENT_RECONCILIATION_VERSION : "", isTurn ? TURN_RECONCILIATION_VERSION : ""].filter(Boolean).join("+") || EQUIPMENT_RECONCILIATION_VERSION,
          createdAt: isoNow()
        });
      }
      const consumptionPatch = computeProjectionConsumptionPatchForReducer(parentArtifact.value.reducerVersion, preConsumptionState, nextProjection);
      let finalNodeId = preConsumptionNodeId;
      let finalStateHash = preConsumptionStateHash;
      let finalState = preConsumptionState;
      let systemCommitId = reconciliationCommitId;
      if (consumptionPatch.length) {
        const consumedState = reducer.normalize(applyJsonPatch(preConsumptionState, consumptionPatch));
        const errors = reducer.validate(consumedState);
        if (errors.length)
          throw new Error("Invalid projection consumption result: " + errors.join("; "));
        const consumedStateHash = await canonicalHash(consumedState);
        systemCommitId = createId("node");
        commits.push({
          eventFormatVersion: EVENT_FORMAT_VERSION,
          id: systemCommitId,
          scope,
          kind: "system",
          anchor: structuredClone(input.anchor),
          parentNodeId: preConsumptionNodeId,
          parentStateHash: preConsumptionStateHash,
          patch: structuredClone(consumptionPatch),
          patchHash: await canonicalHash(consumptionPatch),
          reducerVersion: parentArtifact.value.reducerVersion,
          resultStateHash: consumedStateHash,
          projectionBinding: { sourceKind: "node", sourceNodeId: preConsumptionNodeId, sourceStateHash: preConsumptionStateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
          transactionId,
          previousStoreRevisionId: physical.head.revisionId,
          previousStoreRevisionHash: physical.headHash,
          requestId: input.requestId,
          note: "projection-consumption",
          createdAt: isoNow()
        });
        finalNodeId = systemCommitId;
        finalStateHash = consumedStateHash;
        finalState = consumedState;
      } else if (!modelCommitId && !reconciliationCommitId) {
        const binding = parentArtifact.value.projectionBinding;
        const directMatches = binding.sourceKind === "node" && binding.sourceNodeId === parent.nodeId && binding.sourceStateHash === parent.stateHash && binding.projectionVersion === input.projectionVersion && binding.promptProtocolVersion === input.promptProtocolVersion && binding.promptViewHash === nextPromptViewHash;
        if (!directMatches) {
          systemCommitId = createId("node");
          commits.push({
            eventFormatVersion: EVENT_FORMAT_VERSION,
            id: systemCommitId,
            scope,
            kind: "system",
            anchor: structuredClone(input.anchor),
            parentNodeId: parent.nodeId,
            parentStateHash: parent.stateHash,
            patch: [],
            patchHash: await canonicalHash([]),
            reducerVersion: parentArtifact.value.reducerVersion,
            resultStateHash: parent.stateHash,
            projectionBinding: { sourceKind: "node", sourceNodeId: systemCommitId, sourceStateHash: parent.stateHash, projectionVersion: input.projectionVersion, promptProtocolVersion: input.promptProtocolVersion, promptViewHash: nextPromptViewHash },
            transactionId,
            previousStoreRevisionId: physical.head.revisionId,
            previousStoreRevisionHash: physical.headHash,
            requestId: input.requestId,
            note: "projection-refresh",
            createdAt: isoNow()
          });
          finalNodeId = systemCommitId;
        }
      }
      if (commits.length) {
        const committedArtifacts = [];
        for (const commit of commits) {
          const artifactHash = await this.store.writeCommit(commit);
          committedArtifacts.push({ type: "commit", id: commit.id, hash: artifactHash });
        }
        await this.store.writeRevision({
          eventFormatVersion: EVENT_FORMAT_VERSION,
          revisionId: createId("rev"),
          scope,
          previousStoreRevisionId: physical.head.revisionId,
          previousStoreRevisionHash: physical.headHash,
          transactionId,
          committedArtifacts,
          semanticTipNodeId: finalNodeId,
          semanticTipStateHash: finalStateHash,
          createdAt: isoNow()
        });
      }
      return {
        nodeId: finalNodeId,
        stateHash: finalStateHash,
        state: finalState,
        status: hasModelPatch ? "committed" : "no_patch",
        modelCommitId,
        systemCommitId,
        transactionId: commits.length ? transactionId : null,
        committedNodeIds: commits.map((commit) => commit.id),
        nextPromptViewHash,
        ...canonicalPatchHash ? { canonicalPatchHash } : {},
        skippedOperations
      };
    });
  }
  async readLatestCommittedTransactionTip(scope) {
    const revision = await this.store.resolveStoreHead(scope);
    if (revision.status === "empty")
      return null;
    if (revision.status !== "ok" || !revision.head)
      throw new Error("STORE_HEAD_" + revision.status.toUpperCase());
    return this.materializer.materialize(scope, revision.head.semanticTipNodeId);
  }
  async getProjectionForNode(scope, nodeId, session) {
    if (session && (session.scope.userId !== scope.userId || session.scope.chatId !== scope.chatId)) {
      throw new Error("RESOLUTION_SESSION_SCOPE_MISMATCH");
    }
    const isCommitted = (id) => session ? session.isNodeCommitted(id) : this.store.isNodeCommitted(scope, id);
    const materialize = (id) => session ? session.materialize(id) : this.materializer.materialize(scope, id);
    const readNode = (id) => session ? session.readNode(id) : this.store.readNode(scope, id);
    if (!await isCommitted(nodeId))
      throw new Error("NODE_NOT_COMMITTED");
    const target = await materialize(nodeId);
    const artifact = await readNode(nodeId);
    const binding = artifact.value.projectionBinding;
    if (binding.sourceKind === "base-seed") {
      if (artifact.type !== "base" || !artifact.value.projectionSeed)
        throw new Error("BASE_SEED_BINDING_WITHOUT_SEED");
      const seed = artifact.value.projectionSeed;
      if (binding.sourceBaseId !== artifact.value.id || seed.projectionVersion !== binding.projectionVersion || seed.promptProtocolVersion !== binding.promptProtocolVersion)
        throw new Error("BASE_SEED_BINDING_MISMATCH");
      const viewHash2 = await canonicalHash(seed.projection);
      if (viewHash2 !== binding.promptViewHash || viewHash2 !== seed.promptViewHash)
        throw new Error("BASE_SEED_PROJECTION_HASH_MISMATCH");
      return { nodeId: target.nodeId, stateHash: target.stateHash, reducerVersion: artifact.value.reducerVersion, sourceKind: "base-seed", sourceBaseId: artifact.value.id, projectionVersion: binding.projectionVersion, promptProtocolVersion: binding.promptProtocolVersion, view: structuredClone(seed.projection), viewHash: viewHash2 };
    }
    if (!binding.sourceNodeId || !binding.sourceStateHash)
      throw new Error("NODE_PROJECTION_BINDING_INCOMPLETE");
    if (!await isCommitted(binding.sourceNodeId))
      throw new Error("PROJECTION_SOURCE_NOT_COMMITTED");
    const source = await materialize(binding.sourceNodeId);
    if (source.stateHash !== binding.sourceStateHash)
      throw new Error("PROJECTION_SOURCE_STATE_HASH_MISMATCH");
    const view = this.projections.get(binding.projectionVersion).build(source.state);
    const viewHash = await canonicalHash(view);
    if (viewHash !== binding.promptViewHash)
      throw new Error("PROJECTION_BINDING_HASH_MISMATCH");
    return { nodeId: target.nodeId, stateHash: target.stateHash, reducerVersion: artifact.value.reducerVersion, sourceKind: "node", sourceNodeId: source.nodeId, sourceStateHash: source.stateHash, projectionVersion: binding.projectionVersion, promptProtocolVersion: binding.promptProtocolVersion, view, viewHash };
  }
};

// dist/src/persistence/storage-port.js
var MemoryJsonStorage = class {
  files = /* @__PURE__ */ new Map();
  async exists(path2) {
    if (this.files.has(path2))
      return true;
    const prefix = path2.endsWith("/") ? path2 : path2 + "/";
    return [...this.files.keys()].some((key) => key.startsWith(prefix));
  }
  async getJson(path2) {
    const value = this.files.get(path2);
    return value === void 0 ? null : structuredClone(value);
  }
  async setJson(path2, value) {
    this.files.set(path2, structuredClone(value));
  }
  async list(prefix = "") {
    return [...this.files.keys()].filter((path2) => path2.startsWith(prefix)).sort();
  }
  async delete(path2) {
    this.files.delete(path2);
  }
  async mkdir(_path) {
  }
};

// dist/src/tools/snapshot-fix.js
var SnapshotParseError = class extends Error {
};
function firstFault(source) {
  let i = 0;
  const space = () => {
    while (i < source.length && /\s/.test(source[i]))
      i += 1;
  };
  const fail = () => {
    throw i;
  };
  const string = () => {
    i += 1;
    while (i < source.length && source[i] !== '"') {
      if (source[i] === "\\")
        i += 1;
      else if (source[i] < " ")
        fail();
      i += 1;
    }
    if (i >= source.length)
      fail();
    i += 1;
  };
  const value = () => {
    space();
    const char = source[i];
    if (char === "{") {
      i += 1;
      space();
      if (source[i] === "}") {
        i += 1;
        return;
      }
      for (; ; ) {
        space();
        if (source[i] !== '"')
          fail();
        string();
        space();
        if (source[i] !== ":")
          fail();
        i += 1;
        value();
        space();
        if (source[i] === ",") {
          i += 1;
          continue;
        }
        if (source[i] === "}") {
          i += 1;
          return;
        }
        fail();
      }
    }
    if (char === "[") {
      i += 1;
      space();
      if (source[i] === "]") {
        i += 1;
        return;
      }
      for (; ; ) {
        value();
        space();
        if (source[i] === ",") {
          i += 1;
          continue;
        }
        if (source[i] === "]") {
          i += 1;
          return;
        }
        fail();
      }
    }
    if (char === '"')
      return string();
    const literal = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(source.slice(i, i + 40));
    if (!literal)
      fail();
    i += literal[0].length;
  };
  try {
    value();
    space();
    return i < source.length ? i : -1;
  } catch (offset) {
    return Number(offset);
  }
}
function where(source, error) {
  const message2 = String(error instanceof Error ? error.message : error);
  let position = Number((/position (\d+)/.exec(message2) ?? [])[1]);
  if (!Number.isFinite(position))
    position = firstFault(source);
  if (position < 0)
    return message2;
  const before = source.slice(0, position);
  const line = before.split("\n").length;
  const column = position - before.lastIndexOf("\n");
  const shown = (source.split("\n")[line - 1] ?? "").trim().slice(0, 120);
  return "\u0441\u0442\u0440\u043E\u043A\u0430 " + line + ", \u0441\u0438\u043C\u0432\u043E\u043B " + column + ": " + shown;
}
function relaxJson(source, fixes) {
  let out = "";
  let inString = false;
  let comments = 0, commas = 0, breaks = 0;
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (inString) {
      if (char === "\\") {
        out += char + (source[i + 1] ?? "");
        i += 1;
        continue;
      }
      if (char === '"')
        inString = false;
      if (char === "\n") {
        out += "\\n";
        breaks += 1;
        continue;
      }
      if (char === "\r")
        continue;
      if (char === "	") {
        out += "\\t";
        continue;
      }
      out += char;
      continue;
    }
    if (char === '"') {
      inString = true;
      out += char;
      continue;
    }
    if (char === "/" && source[i + 1] === "/") {
      const end = source.indexOf("\n", i);
      i = end < 0 ? source.length : end - 1;
      comments += 1;
      continue;
    }
    if (char === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      i = end < 0 ? source.length : end + 1;
      comments += 1;
      continue;
    }
    if (char === ",") {
      let j = i + 1;
      while (j < source.length && /\s/.test(source[j]))
        j += 1;
      if (source[j] === "}" || source[j] === "]") {
        commas += 1;
        continue;
      }
    }
    out += char;
  }
  if (comments)
    fixes.push("JSON: \u0443\u0431\u0440\u0430\u043D\u044B \u043A\u043E\u043C\u043C\u0435\u043D\u0442\u0430\u0440\u0438\u0438 (" + comments + ")");
  if (commas)
    fixes.push("JSON: \u0443\u0431\u0440\u0430\u043D\u044B \u043B\u0438\u0448\u043D\u0438\u0435 \u0437\u0430\u043F\u044F\u0442\u044B\u0435 \u043F\u0435\u0440\u0435\u0434 } \u0438\u043B\u0438 ] (" + commas + ")");
  if (breaks)
    fixes.push("JSON: \u043F\u0435\u0440\u0435\u043D\u043E\u0441\u044B \u0441\u0442\u0440\u043E\u043A \u0432\u043D\u0443\u0442\u0440\u0438 \u0442\u0435\u043A\u0441\u0442\u0430 \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u044B \u043A\u0430\u043A \\n (" + breaks + ")");
  return out;
}
function parseSnapshotJson(raw) {
  const fixes = [];
  let source = raw.replace(/^\uFEFF/, "").trim();
  if (!source)
    throw new SnapshotParseError("\u0444\u0430\u0439\u043B \u043F\u0443\u0441\u0442\u043E\u0439");
  try {
    return { value: JSON.parse(source), fixes };
  } catch {
  }
  const fence = /```[a-zA-Z]*\s*\n([\s\S]*?)\n?```/.exec(source);
  if (fence) {
    source = fence[1].trim();
    fixes.push("JSON: \u0443\u0431\u0440\u0430\u043D\u0430 \u043E\u0431\u0451\u0440\u0442\u043A\u0430 ```json");
  }
  const first = source.indexOf("{");
  const last = source.lastIndexOf("}");
  if (first > 0 || last >= 0 && last < source.length - 1) {
    if (first < 0 || last < first)
      throw new SnapshotParseError("\u0432 \u0444\u0430\u0439\u043B\u0435 \u043D\u0435\u0442 JSON-\u043E\u0431\u044A\u0435\u043A\u0442\u0430 { \u2026 }");
    source = source.slice(first, last + 1);
    fixes.push("JSON: \u0443\u0431\u0440\u0430\u043D \u0442\u0435\u043A\u0441\u0442 \u0434\u043E \u0438 \u043F\u043E\u0441\u043B\u0435 { \u2026 }");
  }
  try {
    return { value: JSON.parse(source), fixes };
  } catch {
  }
  const relaxed = relaxJson(source, fixes);
  try {
    return { value: JSON.parse(relaxed), fixes };
  } catch (error) {
    throw new SnapshotParseError("JSON \u0441\u043B\u043E\u043C\u0430\u043D, " + where(relaxed, error));
  }
}
function locate(node, parts) {
  if (!isRecord(node) || !parts.length)
    return null;
  const whole = parts.join(".");
  if (whole in node)
    return { parent: node, key: whole };
  for (let j = parts.length - 1; j >= 1; j -= 1) {
    const found = locate(node[parts.slice(0, j).join(".")], parts.slice(j));
    if (found)
      return found;
  }
  return parts.length === 1 ? { parent: node, key: whole } : null;
}
var at = (state, path2) => locate(state, path2.split("."));
function preview(value) {
  const shown = typeof value === "string" ? value : JSON.stringify(value);
  return shown.length > 60 ? shown.slice(0, 57) + "\u2026" : shown;
}
function tupleLabel(path2) {
  const parts = path2.split(".");
  const fallback = parts[parts.length - 1];
  const found = locate(createDefaultState(), parts);
  const value = found ? found.parent[found.key] : void 0;
  return Array.isArray(value) && typeof value[1] === "string" ? value[1] : fallback;
}
function worldNow(state) {
  const world = asRecord(state.World);
  const first = (value) => text(Array.isArray(value) ? value[0] : value).trim();
  return { Date: first(world.Date), Time: first(world.Time) };
}
var SEVERITY = [
  [/^(low|mild|minor|light|weak|слаб|лёгк|легк|низк|незнач)/, "low"],
  [/^(moderate|medium|mid|average|средн|умерен)/, "moderate"],
  [/^(high|severe|major|strong|serious|critical|сильн|тяжел|тяжёл|высок|серьёзн|серьезн|критич)/, "high"]
];
var REPAIRS = [
  [/^NextNpcId was not advanced atomically$/, (state) => {
    const narrative = asRecord(state.Narrative);
    const highest = Math.max(0, ...Object.keys(asRecord(narrative.NPCs)).map((id) => Number(id.slice(4))).filter(Number.isFinite));
    const before = narrative.NextNpcId;
    narrative.NextNpcId = highest + 1;
    return "Narrative.NextNpcId: " + preview(before) + " \u2192 " + (highest + 1) + " (\u0441\u043B\u0435\u0434\u0443\u044E\u0449\u0438\u0439 \u043D\u043E\u043C\u0435\u0440 \u043F\u043E\u0441\u043B\u0435 npc_" + String(highest).padStart(4, "0") + ")";
  }],
  [/^NPC ID mismatch: (.+)$/, (state, m) => {
    const npc = asRecord(asRecord(asRecord(state.Narrative).NPCs)[m[1]]);
    const before = npc.ID;
    npc.ID = m[1];
    return "Narrative.NPCs." + m[1] + ".ID: " + preview(before) + " \u2192 " + m[1];
  }],
  [/^PresentNPCs references a missing actor: (.*)$/, (state, m) => {
    const scene = asRecord(asRecord(state.Narrative).Scene);
    scene.PresentNPCs = asArray(scene.PresentNPCs).filter((id) => text(id) !== m[1]);
    return "Narrative.Scene.PresentNPCs: \u0443\u0431\u0440\u0430\u043D " + m[1] + " (\u0442\u0430\u043A\u043E\u0433\u043E \u043F\u0435\u0440\u0441\u043E\u043D\u0430\u0436\u0430 \u043D\u0435\u0442)";
  }],
  [/^(.+)\.Status must be active$/, (state, m) => {
    const found = at(state, m[1]);
    if (!found || !isRecord(found.parent[found.key]))
      return null;
    const entry = found.parent[found.key];
    const status = lower(entry.Status);
    if (/актив|^active|^current|^ongoing|^on$|^yes$/.test(status) && !/inactive|неактив/.test(status)) {
      entry.Status = "active";
      return m[1] + ".Status: \xAB" + text(entry.Status) + "\xBB \u2192 active";
    }
    delete found.parent[found.key];
    return m[1] + ": \u0443\u0431\u0440\u0430\u043D\u043E, \u0441\u0442\u0430\u0442\u0443\u0441 \xAB" + text(entry.Status) + "\xBB \u0437\u043D\u0430\u0447\u0438\u0442, \u0447\u0442\u043E \u044D\u0442\u043E \u0437\u0430\u043A\u043E\u043D\u0447\u0438\u043B\u043E\u0441\u044C (\u0434\u0432\u0438\u0436\u043E\u043A \u0434\u0435\u0440\u0436\u0438\u0442 \u0442\u043E\u043B\u044C\u043A\u043E \u0430\u043A\u0442\u0438\u0432\u043D\u043E\u0435)";
  }],
  [/^(.+)\.Severity is invalid$/, (state, m) => {
    const found = at(state, m[1]);
    const entry = found ? asRecord(found.parent[found.key]) : null;
    if (!entry)
      return null;
    const before = lower(entry.Severity).trim();
    const mapped = SEVERITY.find(([pattern]) => pattern.test(before))?.[1];
    if (!mapped)
      return null;
    entry.Severity = mapped;
    return m[1] + ".Severity: \xAB" + before + "\xBB \u2192 " + mapped;
  }],
  [/^(.+) must be a finite 0–(\d+) number$/, (state, m) => {
    const found = at(state, m[1]);
    if (!found)
      return null;
    const number = Number(String(found.parent[found.key] ?? "").replace(",", "."));
    if (!Number.isFinite(number))
      return null;
    const fixed = Math.min(Number(m[2]), Math.max(0, number));
    const before = found.parent[found.key];
    found.parent[found.key] = fixed;
    return m[1] + ": " + preview(before) + " \u2192 " + fixed + " (\u0448\u043A\u0430\u043B\u0430 0\u2013" + m[2] + ")";
  }],
  [/^(.+)\.LastPhysAt must contain Date and Time$/, (state, m) => {
    const found = at(state, m[1]);
    const physiology = found ? asRecord(found.parent[found.key]) : null;
    const now = worldNow(state);
    if (!physiology || !now.Date || !now.Time)
      return null;
    const last = isRecord(physiology.LastPhysAt) ? physiology.LastPhysAt : {};
    physiology.LastPhysAt = { ...last, Date: text(last.Date).trim() || now.Date, Time: text(last.Time).trim() || now.Time };
    return m[1] + ".LastPhysAt: \u0432\u0437\u044F\u0442\u043E \u0442\u0435\u043A\u0443\u0449\u0435\u0435 \u0432\u0440\u0435\u043C\u044F \u043C\u0438\u0440\u0430 (" + now.Date + ", " + now.Time + ")";
  }],
  [/^(.+)\.Reproductive\.SemenMl cannot exceed SemenCapacityMl$/, (state, m) => {
    const found = at(state, m[1] + ".Reproductive");
    const reproductive = found ? asRecord(found.parent[found.key]) : null;
    if (!reproductive)
      return null;
    const before = reproductive.SemenMl;
    reproductive.SemenMl = Number(reproductive.SemenCapacityMl);
    return m[1] + ".Reproductive.SemenMl: " + preview(before) + " \u2192 " + reproductive.SemenMl + " (\u043D\u0435 \u0431\u043E\u043B\u044C\u0448\u0435 SemenCapacityMl)";
  }],
  [/^(.+) must be null or a non-negative number$/, (state, m) => {
    const found = at(state, m[1]);
    if (!found)
      return null;
    const before = found.parent[found.key];
    const number = Number(String(before ?? "").replace(",", "."));
    found.parent[found.key] = before === void 0 || before === "" || !Number.isFinite(number) ? null : Math.max(0, number);
    return m[1] + ": " + preview(before) + " \u2192 " + preview(found.parent[found.key]);
  }],
  [/^(.+)\.Worn must be true or false$/, (state, m) => {
    const found = at(state, m[1]);
    const item = found ? asRecord(found.parent[found.key]) : null;
    if (!item)
      return null;
    const value = lower(item.Worn).trim();
    const worn = /^(true|yes|1|да|надет|надето|надета|on)$/.test(value) ? true : /^(false|no|0|нет|снят|снято|снята|off|)$/.test(value) ? false : null;
    if (worn === null)
      return null;
    item.Worn = worn;
    return m[1] + ".Worn: \xAB" + value + "\xBB \u2192 " + worn;
  }],
  [/^(.+) is not a labeled tuple$/, (state, m) => {
    const found = at(state, m[1]);
    if (!found)
      return null;
    const value = found.parent[found.key];
    const label = tupleLabel(m[1]);
    let fixed = null;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
      fixed = [value, label];
    else if (Array.isArray(value) && value.length >= 1)
      fixed = [value[0], label];
    if (!fixed)
      return null;
    found.parent[found.key] = fixed;
    return m[1] + ": " + preview(value) + " \u2192 [" + preview(fixed[0]) + ', "' + label + '"]';
  }],
  [/^(.+?) (?:is retired(?:[:;].*)?|is not a supported persistent field|is deprecated; use .+)$/, (state, m) => {
    const found = at(state, m[1]);
    if (!found || !(found.key in found.parent))
      return null;
    const value = found.parent[found.key];
    delete found.parent[found.key];
    return m[1] + ": \u043F\u043E\u043B\u0435 \u0443\u0431\u0440\u0430\u043D\u043E, \u0434\u0432\u0438\u0436\u043E\u043A \u0435\u0433\u043E \u0431\u043E\u043B\u044C\u0448\u0435 \u043D\u0435 \u0445\u0440\u0430\u043D\u0438\u0442 (\u0431\u044B\u043B\u043E " + preview(value) + ")";
  }],
  [/^Narrative\.Scene\.Focus must be a record of who is here$/, (state) => {
    const scene = asRecord(asRecord(state.Narrative).Scene);
    const before = scene.Focus;
    scene.Focus = Object.fromEntries(asArray(before).filter((item) => typeof item === "string" && item.trim()).map((name) => [name, ""]));
    return "Narrative.Scene.Focus: " + preview(before ?? "\u043D\u0435\u0442") + " \u2192 " + preview(scene.Focus);
  }],
  [/^Narrative\.Scene\.Focus\.(.+) must be text$/, (state, m) => {
    const focus = asRecord(asRecord(asRecord(state.Narrative).Scene).Focus);
    const value = focus[m[1]];
    focus[m[1]] = Array.isArray(value) ? value.map(text).join("; ") : isRecord(value) ? JSON.stringify(value) : text(value);
    return "Narrative.Scene.Focus." + m[1] + ": \u0437\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0442\u0435\u043A\u0441\u0442\u043E\u043C";
  }]
];
function tryRepair(state, error) {
  for (const [pattern, repair] of REPAIRS) {
    const match = pattern.exec(error);
    if (match)
      return repair(state, match);
  }
  return null;
}
function explainProblem(error) {
  const rules = [
    [/^Invalid NPC ID: (.+)$/, (m) => "Narrative.NPCs." + m[1] + ": \u043A\u043B\u044E\u0447 NPC \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u0432\u0438\u0434\u0430 npc_0001"],
    [/^(.+)\.State is empty$/, (m) => m[1] + ": \u043F\u0443\u0441\u0442\u043E\u0435 \u043E\u043F\u0438\u0441\u0430\u043D\u0438\u0435 (State) \u2014 \u0434\u043E\u043F\u0438\u0448\u0438 \u0438\u043B\u0438 \u0443\u0434\u0430\u043B\u0438 \u0437\u0430\u043F\u0438\u0441\u044C"],
    [/^(.+) exceeds its active-entry limit of (\d+)$/, (m) => m[1] + ": \u0430\u043A\u0442\u0438\u0432\u043D\u044B\u0445 \u0437\u0430\u043F\u0438\u0441\u0435\u0439 \u0431\u043E\u043B\u044C\u0448\u0435 " + m[2] + ", \u043B\u0438\u0448\u043D\u0438\u0435 \u043D\u0430\u0434\u043E \u0443\u0431\u0440\u0430\u0442\u044C"],
    [/^(.+) has no subject or tension$/, (m) => m[1] + ": \u043D\u0435\u0442 \u043D\u0438 Subject, \u043D\u0438 Tension"],
    [/^(.+) has no actionable field$/, (m) => m[1] + ": \u0432 \u043F\u043E\u0432\u0435\u0441\u0442\u043A\u0435 \u043F\u0443\u0441\u0442\u043E \u2014 \u043D\u0443\u0436\u043D\u043E \u0445\u043E\u0442\u044C \u043E\u0434\u043D\u043E \u0438\u0437 CurrentGoal, NextAction, Deadline, Location, Pressure"],
    [/^Relationship (.+) has an empty (A|B)$/, (m) => "Narrative.Relationships." + m[1] + ": \u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u043E, \u0441 \u043A\u0435\u043C \u043E\u0442\u043D\u043E\u0448\u0435\u043D\u0438\u044F (" + m[2] + ")"],
    [/^Relationship is not an object: (.+)$/, (m) => "Narrative.Relationships." + m[1] + ": \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442 { A, B, \u2026 }"],
    [/^World\.Calendar needs months and weekdays$/, () => "World.Calendar: \u043D\u0435\u0442 \u043C\u0435\u0441\u044F\u0446\u0435\u0432 \u0438\u043B\u0438 \u0434\u043D\u0435\u0439 \u043D\u0435\u0434\u0435\u043B\u0438"],
    [/^(.+)\.Name is empty$/, (m) => m[1] + ": \u0443 \u0432\u0435\u0449\u0438 \u043D\u0435\u0442 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F (Name)"],
    [/^(.+)\.Worn must be true or false$/, (m) => m[1] + ".Worn: \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C true \u0438\u043B\u0438 false"],
    [/^(.+) is not a labeled tuple$/, (m) => m[1] + ': \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C [\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u0435, "\u043F\u043E\u0434\u043F\u0438\u0441\u044C"]'],
    [/^(.+)\.Severity is invalid$/, (m) => m[1] + ".Severity: \u0434\u043E\u043B\u0436\u043D\u043E \u0431\u044B\u0442\u044C low, moderate \u0438\u043B\u0438 high"],
    [/^(.+) must be a finite 0–(\d+) number$/, (m) => m[1] + ": \u043D\u0443\u0436\u043D\u043E \u0447\u0438\u0441\u043B\u043E \u043E\u0442 0 \u0434\u043E " + m[2]],
    [/^(.+)\.LastPhysAt must contain Date and Time$/, (m) => m[1] + ".LastPhysAt: \u043D\u0443\u0436\u043D\u044B Date \u0438 Time"],
    [/^(.+) is not an object$/, (m) => m[1] + ": \u0434\u043E\u043B\u0436\u0435\u043D \u0431\u044B\u0442\u044C \u043E\u0431\u044A\u0435\u043A\u0442 { \u2026 }"],
    [/^Narrative is missing$/, () => "Narrative: \u0440\u0430\u0437\u0434\u0435\u043B\u0430 \u043D\u0435\u0442 \u0441\u043E\u0432\u0441\u0435\u043C"],
    [/^stat_data is not an object$/, () => "\u0441\u0442\u0435\u0439\u0442 \u2014 \u043D\u0435 \u043E\u0431\u044A\u0435\u043A\u0442 { \u2026 }"]
  ];
  for (const [pattern, say2] of rules) {
    const match = pattern.exec(error);
    if (match)
      return say2(match);
  }
  return error;
}
var scalar = (value) => value === null || ["string", "number", "boolean"].includes(typeof value);
var empty = (value) => value === void 0 || value === null || Array.isArray(value) && !value.length || isRecord(value) && !Object.keys(value).length;
function compare(before, after, path2, lost, changed) {
  if (!isRecord(before))
    return;
  for (const [key, value] of Object.entries(before)) {
    const child = path2 ? path2 + "." + key : key;
    if (!isRecord(after) || !(key in after)) {
      if (!empty(value))
        lost.push(child + " (\u0431\u044B\u043B\u043E " + preview(value) + ")");
      continue;
    }
    const next = after[key];
    if (scalar(value) && scalar(next) && String(value) !== String(next))
      changed.push(child + ": " + preview(value) + " \u2192 " + preview(next));
    else
      compare(value, next, child, lost, changed);
  }
}
function engineReason(error) {
  return String(error instanceof Error ? error.message : error).replace(/^Error:\s*/, "");
}
async function engineRejects(snapshot) {
  const service = new StateService(new MemoryJsonStorage(), createReducerRegistry(), createProjectionRegistry());
  const failures = [];
  try {
    const scope = { userId: "snapshot-fix", chatId: "new-chat" };
    const node = await service.importPortableSnapshot(scope, structuredClone(snapshot));
    await service.getProjectionForNode(scope, node.nodeId);
  } catch (error) {
    failures.push("\u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430 \u0432 \u043D\u043E\u0432\u044B\u0439 \u0447\u0430\u0442: " + engineReason(error));
  }
  try {
    const scope = { userId: "snapshot-fix", chatId: "running-chat" };
    await service.createGenesis(scope);
    const node = await service.stagePortableSnapshotCheckpoint(scope, structuredClone(snapshot));
    await service.getProjectionForNode(scope, node.nodeId);
  } catch (error) {
    failures.push("\u0437\u0430\u043C\u0435\u043D\u0430 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F \u0432 \u0438\u0434\u0443\u0449\u0435\u043C \u0447\u0430\u0442\u0435: " + engineReason(error));
  }
  return failures;
}
var looksLikeState = (value) => isRecord(value) && ["Mainchar", "World", "Narrative"].filter((key) => isRecord(value[key])).length >= 2;
async function fixSnapshot(input, jsonFixes = []) {
  const report = { ok: false, changed: jsonFixes.length > 0, fixes: [...jsonFixes], dropped: [], problems: [] };
  const reducers = createReducerRegistry();
  const projections = createProjectionRegistry();
  let shell;
  let rawState;
  if (isRecord(input) && looksLikeState(input.state)) {
    shell = input;
    rawState = input.state;
  } else if (isRecord(input) && looksLikeState(input.stat_data)) {
    report.problems.push("\u044D\u0442\u043E \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0441\u0442\u0430\u0440\u043E\u0433\u043E FF+MVU \u0438\u0437 SillyTavern (stat_data), \u0430 \u043D\u0435 \u0441\u043D\u0430\u043F\u0448\u043E\u0442: \u0435\u0433\u043E \u0437\u0430\u0433\u0440\u0443\u0436\u0430\u044E\u0442 \u0447\u0435\u0440\u0435\u0437 \xABImport Legacy Save\xBB \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435 \u043D\u043E\u0432\u043E\u0439 \u0438\u0433\u0440\u044B");
    return report;
  } else if (looksLikeState(input)) {
    shell = {};
    rawState = input;
    report.fixes.push("\u0432 \u0444\u0430\u0439\u043B\u0435 \u043E\u0434\u0438\u043D \u0441\u0442\u0435\u0439\u0442 \u0431\u0435\u0437 \u043E\u0431\u0451\u0440\u0442\u043A\u0438 \u0441\u043D\u0430\u043F\u0448\u043E\u0442\u0430: \u043E\u0431\u0451\u0440\u0442\u043A\u0430 \u0441\u043E\u0431\u0440\u0430\u043D\u0430 \u0437\u0430\u043D\u043E\u0432\u043E");
  } else {
    report.problems.push("\u044D\u0442\u043E \u043D\u0435 \u0441\u043D\u0430\u043F\u0448\u043E\u0442 FFMVU: \u043D\u0435\u0442 \u0440\u0430\u0437\u0434\u0435\u043B\u0430 state \u0441 Mainchar, World \u0438 Narrative");
    return report;
  }
  if (!jsonFixes.length && shell.format === PORTABLE_SNAPSHOT_FORMAT && !(await engineRejects(shell)).length) {
    report.ok = true;
    report.reducerVersion = text(shell.reducerVersion);
    report.snapshot = shell;
    return report;
  }
  let reducerVersion = text(shell.reducerVersion);
  let reducer;
  try {
    reducer = reducers.get(reducerVersion);
  } catch {
    const newer = /^FFMVU-(\d+)\.(\d+)/.exec(reducerVersion);
    const current = /^FFMVU-(\d+)\.(\d+)/.exec(CURRENT_REDUCER_VERSION);
    if (newer && (Number(newer[1]) > Number(current[1]) || newer[1] === current[1] && Number(newer[2]) > Number(current[2]))) {
      report.problems.push("\u0441\u043D\u0430\u043F\u0448\u043E\u0442 \u0441\u0445\u0435\u043C\u044B " + reducerVersion + ", \u0430 \u044D\u0442\u043E\u0442 \u0441\u043A\u0440\u0438\u043F\u0442 \u0437\u043D\u0430\u0435\u0442 \u0441\u0445\u0435\u043C\u044B \u0434\u043E " + CURRENT_REDUCER_VERSION + ": \u0432\u043E\u0437\u044C\u043C\u0438 \u0441\u043A\u0440\u0438\u043F\u0442 \u0438\u0437 \u0441\u0432\u0435\u0436\u0435\u0439 \u0432\u0435\u0440\u0441\u0438\u0438 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u044F");
      return report;
    }
    report.fixes.push("\u0432\u0435\u0440\u0441\u0438\u044F \u0441\u0445\u0435\u043C\u044B " + (reducerVersion ? "\xAB" + reducerVersion + "\xBB \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430" : "\u043D\u0435 \u0443\u043A\u0430\u0437\u0430\u043D\u0430") + ": \u0431\u0435\u0440\u0443 \u0442\u0435\u043A\u0443\u0449\u0443\u044E " + CURRENT_REDUCER_VERSION);
    reducerVersion = CURRENT_REDUCER_VERSION;
    reducer = reducers.get(reducerVersion);
  }
  report.reducerVersion = reducerVersion;
  let state;
  try {
    state = reducer.normalize(structuredClone(rawState));
  } catch (error) {
    report.problems.push("\u0434\u0432\u0438\u0436\u043E\u043A \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0441\u0442\u0435\u0439\u0442: " + engineReason(error));
    return report;
  }
  const lost = [];
  const adjusted = [];
  compare(rawState, state, "", lost, adjusted);
  report.fixes.push(...adjusted.map((line) => "\u0434\u0432\u0438\u0436\u043E\u043A \u043F\u043E\u043F\u0440\u0430\u0432\u0438\u043B \u0441\u0430\u043C: " + line));
  const seen = /* @__PURE__ */ new Set();
  for (let round2 = 0; round2 < 6; round2 += 1) {
    const errors = reducer.validate(state);
    if (!errors.length)
      break;
    let progressed = false;
    for (const error of errors) {
      const note = tryRepair(state, error);
      if (note && !seen.has(note)) {
        seen.add(note);
        report.fixes.push(note);
        progressed = true;
      }
    }
    if (!progressed)
      break;
    try {
      state = reducer.normalize(state);
    } catch (error) {
      report.problems.push("\u043F\u043E\u0441\u043B\u0435 \u0438\u0441\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0439 \u0434\u0432\u0438\u0436\u043E\u043A \u043D\u0435 \u043C\u043E\u0436\u0435\u0442 \u043F\u0440\u043E\u0447\u0438\u0442\u0430\u0442\u044C \u0441\u0442\u0435\u0439\u0442: " + engineReason(error));
      return report;
    }
  }
  const left = reducer.validate(state);
  if (left.length) {
    report.problems.push(...left.map(explainProblem));
    return report;
  }
  report.dropped = lost;
  const engineState = reducer.normalize(structuredClone(state));
  const stateHash = await canonicalHash(engineState);
  const seed = asRecord(shell.projectionSeed);
  let projectionVersion = text(seed.projectionVersion);
  try {
    projections.get(projectionVersion);
  } catch {
    if (projectionVersion)
      report.fixes.push("\u0432\u0435\u0440\u0441\u0438\u044F \u0432\u0438\u0434\u0430 \u0434\u043B\u044F \u043C\u043E\u0434\u0435\u043B\u0438 \xAB" + projectionVersion + "\xBB \u043D\u0435\u0438\u0437\u0432\u0435\u0441\u0442\u043D\u0430: \u0431\u0435\u0440\u0443 " + reducerVersion);
    projectionVersion = reducerVersion;
  }
  const seedIntact = isRecord(seed.projection) && text(seed.projectionVersion) === projectionVersion && await canonicalHash(seed.projection) === text(seed.promptViewHash);
  let projectionSeed = seed;
  if (!(seedIntact && stateHash === text(shell.stateHash))) {
    const projection = projections.get(projectionVersion).build(engineState);
    projectionSeed = {
      projectionVersion,
      promptProtocolVersion: text(seed.promptProtocolVersion) || "ffmvu-model-state-v1",
      projection,
      promptViewHash: await canonicalHash(projection),
      provenance: reducerVersion === LEGACY_REDUCER_VERSION && seed.provenance === "legacy-exact" ? "legacy-exact" : "fork-exact"
    };
    report.fixes.push("\u0442\u043E, \u0447\u0442\u043E \u0432\u0438\u0434\u0438\u0442 \u043C\u043E\u0434\u0435\u043B\u044C, \u043F\u0435\u0440\u0435\u0441\u043E\u0431\u0440\u0430\u043D\u043E \u0438\u0437 \u0441\u0442\u0435\u0439\u0442\u0430");
  }
  const source = asRecord(shell.source);
  const now = worldNow(engineState);
  const payload = {
    format: PORTABLE_SNAPSHOT_FORMAT,
    createdAt: text(shell.createdAt) || (/* @__PURE__ */ new Date()).toISOString(),
    source: {
      chatId: text(source.chatId) || "snapshot-fix",
      nodeId: text(source.nodeId) || "snapshot-fix",
      stateHash: text(source.stateHash) || stateHash,
      turn: Number(asRecord(engineState.Narrative).Turn) || 0,
      gameDate: now.Date,
      gameTime: now.Time
    },
    stateSchemaVersion: reducerVersion,
    reducerVersion,
    state,
    stateHash,
    projectionSeed
  };
  if (shell.format !== PORTABLE_SNAPSHOT_FORMAT && shell !== input)
    report.fixes.push("\u0444\u043E\u0440\u043C\u0430\u0442 \u0441\u043D\u0430\u043F\u0448\u043E\u0442\u0430: " + PORTABLE_SNAPSHOT_FORMAT);
  if (stateHash !== text(shell.stateHash))
    report.fixes.push("\u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044C\u043D\u0430\u044F \u0441\u0443\u043C\u043C\u0430 \u0441\u0442\u0435\u0439\u0442\u0430 \u043F\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u043D\u0430");
  const snapshot = { ...payload, snapshotHash: await canonicalHash(payload) };
  if (snapshot.snapshotHash !== text(shell.snapshotHash))
    report.fixes.push("\u043A\u043E\u043D\u0442\u0440\u043E\u043B\u044C\u043D\u0430\u044F \u0441\u0443\u043C\u043C\u0430 \u0444\u0430\u0439\u043B\u0430 \u043F\u0435\u0440\u0435\u0441\u0447\u0438\u0442\u0430\u043D\u0430");
  const failures = await engineRejects(snapshot);
  if (failures.length) {
    report.problems.push(...failures);
    return report;
  }
  report.ok = true;
  report.changed = true;
  report.snapshot = snapshot;
  return report;
}
async function fixSnapshotText(raw) {
  let parsed;
  try {
    parsed = parseSnapshotJson(raw);
  } catch (error) {
    return { ok: false, changed: false, fixes: [], dropped: [], problems: [engineReason(error)] };
  }
  return fixSnapshot(parsed.value, parsed.fixes);
}

// tools/snapshot-fix/cli.mjs
if (!globalThis.crypto?.subtle) Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
var VERSION = true ? "0.15.0" : "dev";
var say = (line = "") => process.stdout.write(line + "\n");
var list = (title, lines, limit = 25) => {
  if (!lines.length) return;
  say("  " + title);
  for (const line of lines.slice(0, limit)) say("    - " + line);
  if (lines.length > limit) say("    \u2026 \u0438 \u0435\u0449\u0451 " + (lines.length - limit));
};
var outputName = (file) => file.replace(/\.json$/i, "") + "-ok.json";
async function handle(file, checkOnly) {
  say("");
  say("=== " + path.basename(file));
  let raw;
  try {
    raw = readFileSync(file, "utf8");
  } catch (error) {
    say("  \u041D\u0415 \u041F\u0420\u041E\u0427\u0418\u0422\u0410\u0422\u042C: " + error.message);
    return false;
  }
  const report = await fixSnapshotText(raw);
  if (report.ok && !report.changed) {
    say("  \u041E\u041A: \u0434\u0432\u0438\u0436\u043E\u043A \u043F\u0440\u0438\u043D\u0438\u043C\u0430\u0435\u0442 \u0444\u0430\u0439\u043B \u043A\u0430\u043A \u0435\u0441\u0442\u044C, \u0447\u0438\u043D\u0438\u0442\u044C \u043D\u0435\u0447\u0435\u0433\u043E (\u0441\u0445\u0435\u043C\u0430 " + report.reducerVersion + ").");
    return true;
  }
  list("\u0418\u0441\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u043E:", report.fixes);
  list("\u042D\u0442\u043E\u0433\u043E \u0434\u0432\u0438\u0436\u043E\u043A \u043D\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0438\u0442 (\u0430\u0433\u0435\u043D\u0442 \u0437\u0430\u043F\u0438\u0441\u0430\u043B \u043F\u043E\u043B\u0435, \u043A\u043E\u0442\u043E\u0440\u043E\u0433\u043E \u043D\u0435\u0442 \u0432 \u0441\u0445\u0435\u043C\u0435, \u0438\u043B\u0438 \u0437\u0430\u043F\u0438\u0441\u044C \u0443\u0436\u0435 \u043D\u0435 \u043D\u0443\u0436\u043D\u0430):", report.dropped);
  if (!report.ok) {
    list("\u041D\u0415 \u041F\u041E\u0427\u0418\u041D\u0418\u0422\u042C \u0431\u0435\u0437 \u0442\u0435\u0431\u044F \u0438\u043B\u0438 \u0430\u0433\u0435\u043D\u0442\u0430:", report.problems);
    say("  \u0424\u0430\u0439\u043B \u043D\u0435 \u0437\u0430\u043F\u0438\u0441\u0430\u043D.");
    return false;
  }
  if (checkOnly) {
    say("  \u041C\u043E\u0436\u043D\u043E \u043F\u043E\u0447\u0438\u043D\u0438\u0442\u044C: \u0437\u0430\u043F\u0443\u0441\u0442\u0438 \u0431\u0435\u0437 --check.");
    return true;
  }
  const target = outputName(file);
  writeFileSync(target, JSON.stringify(report.snapshot, null, 2) + "\n", "utf8");
  say("  \u0413\u041E\u0422\u041E\u0412\u041E: " + path.basename(target) + " (\u0441\u0445\u0435\u043C\u0430 " + report.reducerVersion + ", \u0434\u0432\u0438\u0436\u043E\u043A \u0435\u0433\u043E \u043F\u0440\u0438\u043D\u0438\u043C\u0430\u0435\u0442)");
  say("  \u0417\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044C: \u043F\u0430\u043D\u0435\u043B\u044C FFMVU \u2192 Variables \u2192 Import JSON.");
  return true;
}
async function main() {
  if (typeof structuredClone !== "function") {
    say("Node.js \u0441\u043B\u0438\u0448\u043A\u043E\u043C \u0441\u0442\u0430\u0440\u044B\u0439: \u043D\u0443\u0436\u0435\u043D 18 \u0438\u043B\u0438 \u043D\u043E\u0432\u0435\u0435 (\u0438\u043B\u0438 Bun).");
    return 1;
  }
  const args = process.argv.slice(2);
  const checkOnly = args.includes("--check");
  let files = args.filter((arg) => arg !== "--check");
  say("FFMVU \xB7 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u0438 \u043F\u043E\u0447\u0438\u043D\u043A\u0430 \u0441\u043D\u0430\u043F\u0448\u043E\u0442\u0430 \xB7 \u0434\u0432\u0438\u0436\u043E\u043A " + VERSION);
  if (!files.length) {
    const here = path.dirname(fileURLToPath(import.meta.url));
    files = readdirSync(here).filter((name) => /\.json$/i.test(name) && !/-ok\.json$/i.test(name) && !/^package(-lock)?\.json$/i.test(name)).map((name) => path.join(here, name)).filter((file) => statSync(file).isFile());
    if (!files.length) {
      say("");
      say("\u0420\u044F\u0434\u043E\u043C \u0441\u043E \u0441\u043A\u0440\u0438\u043F\u0442\u043E\u043C \u043D\u0435\u0442 .json. \u041F\u043E\u043B\u043E\u0436\u0438 \u0444\u0430\u0439\u043B \u0441\u043D\u0430\u043F\u0448\u043E\u0442\u0430 \u0432 \u044D\u0442\u0443 \u043F\u0430\u043F\u043A\u0443 \u0438 \u0437\u0430\u043F\u0443\u0441\u0442\u0438 \u0435\u0449\u0451 \u0440\u0430\u0437,");
      say("\u0438\u043B\u0438 \u043F\u0435\u0440\u0435\u0442\u0430\u0449\u0438 \u0444\u0430\u0439\u043B \u043F\u0440\u044F\u043C\u043E \u043D\u0430 \xAB\u041F\u043E\u0447\u0438\u043D\u0438\u0442\u044C \u0441\u043D\u0430\u043F\u0448\u043E\u0442.cmd\xBB.");
      return 1;
    }
  }
  let failed = 0;
  for (const file of files) if (!await handle(path.resolve(file), checkOnly)) failed += 1;
  say("");
  if (failed) say("\u041D\u0435 \u043F\u043E\u043B\u0443\u0447\u0438\u043B\u043E\u0441\u044C: " + failed + " \u0438\u0437 " + files.length + ". \u0427\u0442\u043E \u043D\u0435 \u0442\u0430\u043A \u2014 \u043D\u0430\u043F\u0438\u0441\u0430\u043D\u043E \u0432\u044B\u0448\u0435.");
  return failed ? 1 : 0;
}
process.exitCode = await main();
