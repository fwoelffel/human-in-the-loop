/** The letters of the scene, dot by dot: the 5 by 7 characters of the machines of the time, and a tiny set for labels. */
const DOTS = // from the space on, five columns each, the lowest bit on top
  "000000000000005f00000007000700147f147f14242a7f2a12231308646236495620500008070300001c2241000041221c002a1c7f1c2a08083e080800806030000808080808000060600020100804023e5149453e00427f400072494949462141494d331814127f1027454545393c4a49493141211109073649494936464949291e0000140000004034000000081422411414141414004122140802015909063e415d594e7c1211127c7f494949363e414141227f4141413e7f494949417f090909013e414151737f0808087f00417f41002040413f017f081422417f404040407f021c027f7f0408107f3e4141413e7f090909063e4151215e7f09192946264949493203017f01033f4040403f1f2040201f3f4038403f63140814630304780403615949" +
  "4d43007f4141410204081020004141417f04020102044040404040000307080020545478407f284444383844444428384444287f38545454180008" +
  "7e090218a4a49c787f0804047800447d40002040403d007f1028440000417f40007c047804787c080404783844444438fc1824241818242418fc7c08040408485454542404043f44243c4040207c1c2040201c3c4030403c44281028444c9090907c4464544c4400083641000000770000004136080002010204" + "02",
  // Three columns each, for the words written on boxes.
  TINY: Record<string, string> = { A: "1e051e", C: "0e1111", D: "1f110e", E: "1f1511", F: "1f0505", H: "1f041f", I: "1f", K: "1f041b", L: "1f1010", M: "1f061f", O: "1f111f", T: "011f01", X: "1b041b", G: "0e111d", N: "1f011e", P: "1f0502", R: "1f051a", S: "121509", U: "1f101f", "-": "0404" };

const columns = (hex: string) => (hex.match(/../g) ?? []).map((c) => parseInt(c, 16));
const known = new Map<string, number[]>();
/** The columns of a character, without the empty ones around it. */
function letter(c: string, tiny: boolean) {
  const key = c + tiny;
  let dots = known.get(key);
  if (!dots) {
    const at = (c.codePointAt(0)! - 32) * 10;
    dots = columns(tiny ? (TINY[c] ?? "") : DOTS.slice(at, at + 10));
    while (dots.length && !dots[0]) dots.shift();
    while (dots.length && !dots.at(-1)) dots.pop();
    if (!dots.length) dots = [0, 0];
    known.set(key, dots);
  }
  return dots;
}

/** A line of text, column by column, a dot apart. `bold` doubles every upright. */
export function typeset(text: string, o: { bold?: boolean; tiny?: boolean } = {}) {
  const line: number[] = [];
  for (const c of text.replace(/[’‘]/g, "'").replace("×", "x").replace("−", "-")) {
    const dots = letter(c, !!o.tiny);
    if (line.length) line.push(0);
    if (o.bold) for (let i = 0; i <= dots.length; i++) line.push((dots[i] ?? 0) | (dots[i - 1] ?? 0));
    else line.push(...dots);
  }
  return line;
}
