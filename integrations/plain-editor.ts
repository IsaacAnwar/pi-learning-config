import { Editor } from "@earendil-works/pi-tui";

const JOINER = "‍";
const CONCEAL = "\x1b[8m";
const REVEAL = "\x1b[28m";
const FAKE_CURSOR_START = "\x1b_pi:fc\x07";
const FAKE_CURSOR_END = "\x1b_pi:/fc\x07";
const MATH_CHAR = /[\\$()[\]{}^_=<>+*/|&~-]|[\p{Sm}²³¹·Ͱ-Ͽἀ-῿⁰-₟℀-⅏\u{1d400}-\u{1d7ff}]/u;
const PICTOGRAPHIC = /\p{Extended_Pictographic}/u;

function escapeLength(line: string, start: number) {
  const kind = line[start + 1];
  if (kind === "[") {
    let index = start + 2;
    while (index < line.length) {
      const code = line.charCodeAt(index++);
      if (code >= 0x40 && code <= 0x7e) return index - start;
    }
    return line.length - start;
  }
  if (kind === "]" || kind === "_" || kind === "P" || kind === "^") {
    for (let index = start + 2; index < line.length; index++) {
      if (line[index] === "\x07") return index + 1 - start;
      if (line[index] === "\x1b" && line[index + 1] === "\\") return index + 2 - start;
    }
    return line.length - start;
  }
  return kind === undefined ? 1 : 2;
}

export function shieldEditorLine(line: string) {
  let output = "";
  let inFakeCursor = false;
  let index = 0;
  while (index < line.length) {
    if (line[index] === "\x1b") {
      const sequence = line.slice(index, index + escapeLength(line, index));
      if (sequence === FAKE_CURSOR_START) inFakeCursor = true;
      else if (sequence === FAKE_CURSOR_END) inFakeCursor = false;
      output += sequence;
      index += sequence.length;
      continue;
    }

    if (line[index] === " " && !inFakeCursor) {
      let end = index;
      while (line[end] === " ") end++;
      output += CONCEAL + line.slice(index, end) + REVEAL;
      index = end;
      continue;
    }

    const char = String.fromCodePoint(line.codePointAt(index)!);
    index += char.length;
    output += char;
    if (MATH_CHAR.test(char) && !PICTOGRAPHIC.test(char)) output += JOINER;
  }
  return output;
}

export default function () {
  const prototype = Editor.prototype as typeof Editor.prototype & Record<symbol, boolean>;
  const marker = Symbol.for("pi-learn.tformula.plainEditor");
  if (prototype[marker]) return;

  const render = prototype.render;
  prototype.render = function (width: number) {
    return render.call(this, width).map(shieldEditorLine);
  };
  prototype[marker] = true;
}
