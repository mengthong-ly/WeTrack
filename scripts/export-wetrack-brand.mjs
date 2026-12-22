// Exports the approved geometric wordmark and icon; no framework dependencies.
// Requirements: Node.js, librsvg (rsvg-convert), ImageMagick (magick).
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "public/brand/geometric/wordmark.svg");
const out = join(root, "public/brand/wetrack");
const sourceSvg = readFileSync(source, "utf8");
const match = sourceSvg.match(/<g[^>]*><path d="([^"]+)"\/><\/g><g[^>]*>([\s\S]*?)<\/g>/);
if (!match) throw new Error("Approved source geometry was not found.");
const [, w, rest] = match;
const colors = { blue: "#2360e6", lightBlue: "#6ea1ff", ink: "#161616", white: "#ffffff", snow: "#f5f5f5", dark: "#0e0e0e" };
const {blue, lightBlue, ink, white, snow, dark} = colors;

function write(path, content) {
  const dest = join(out, path);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, content);
  return dest;
}
function svg(W, H, body, title = "wetrack") {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img"><title>${title}</title>${body}</svg>\n`;
}
function stroke(color, width=6.6) {
  return `fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"`;
}
const bg = (W,H,color,rx=0) => color ? `<rect width="${W}" height="${H}" rx="${rx}" fill="${color}"/>` : "";
const word = (a,b) => `<g ${stroke(a)}><path d="${w}"/></g><g ${stroke(b)}>${rest}</g>`;
const mark = (color, transform="translate(8 11) scale(.8)") => `<g transform="${transform}" ${stroke(color,7.2)}><path d="${w}"/></g>`;
function tile(color, background, rx=14, transform) {
  return bg(64,64,background,rx) + mark(color,transform);
}
function vector(dir,name,content) {
  return write(`${dir}/${name}.svg`,content);
}
function raster(src, path, width, height) {
  const dest = join(out,path);
  mkdirSync(dirname(dest),{recursive:true});
  execFileSync("rsvg-convert",["-w",String(width),...(height?["-h",String(height)]:[]),src,"-o",dest]);
  return dest;
}
const themes = {
  light: [blue,ink], dark: [lightBlue,snow], black: [ink,ink], white: [white,white],
  blue: [blue,blue], "on-blue": [white,white]
};
for (const [name,[a,b]] of Object.entries(themes)) {
  const src = vector("wordmarks",`wordmark-${name}`,svg(260,57,word(a,b)));
  for (const width of [260,520,1040]) raster(src,`wordmarks/png/wordmark-${name}-${width}w.png`,width);
  // A generous clear-space version for hero sections, slides and partner lockups.
  vector("wordmarks",`wordmark-${name}-padded`,svg(300,97,`<g transform="translate(20 20)">${word(a,b)}</g>`));
}
for (const [name,color] of Object.entries({blue, "light-blue":lightBlue,black:ink,white,snow})) {
  const src = vector("marks",`mark-${name}`, svg(64,64,mark(color),"WeTrack mark"));
  for (const size of [32,64,128,256,512]) raster(src,`marks/png/mark-${name}-${size}.png`,size,size);
}
for (const [name,fg,background] of [
  ["blue",white,blue], ["dark",lightBlue,dark], ["light",blue,white], ["black",white,ink], ["white",ink,white]
]) {
  const src = vector("icons",`icon-${name}`,svg(64,64,tile(fg,background),"WeTrack app icon"));
  for (const size of [16,24,32,48,64,96,128,152,167,180,192,256,512,1024])
    raster(src,`icons/png/icon-${name}-${size}.png`,size,size);
}

// The standard brand icon, plus full-bleed assets for platforms that apply their own mask.
const favicon = vector("web","favicon",svg(64,64,tile(white,blue),"WeTrack favicon"));
for (const size of [16,32,48]) raster(favicon,`web/favicon-${size}.png`,size,size);
execFileSync("magick", [16,32,48].map(s=>join(out,`web/favicon-${s}.png`)).concat(join(out,"web/favicon.ico")));
const autoWord = `<style>.accent{stroke:${blue}}.letters{stroke:${ink}}@media(prefers-color-scheme:dark){.accent{stroke:${lightBlue}}.letters{stroke:${snow}}}</style><g class="accent" ${stroke("currentColor")}><path d="${w}"/></g><g class="letters" ${stroke("currentColor")}>${rest}</g>`;
vector("web","wordmark-auto",svg(260,57,autoWord));
vector("web","mark-auto",svg(64,64,`<style>g{stroke:${blue}}@media(prefers-color-scheme:dark){g{stroke:${lightBlue}}}</style>${mark("currentColor")}`,"WeTrack mark"));
vector("web","wordmark-currentcolor",svg(260,57,word("currentColor","currentColor")));
vector("web","mark-currentcolor",svg(64,64,mark("currentColor"),"WeTrack mark"));

// Keep native icons opaque so the operating system can apply its own shape.
const full = vector("app","app-icon",svg(64,64,tile(white,blue,0),"WeTrack app icon"));
for (const size of [48,72,96,120,144,152,167,180,192,256,384,512,1024])
  raster(full,`app/app-icon-${size}.png`,size,size);
raster(full,"web/apple-touch-icon.png",180,180);
raster(full,"web/pwa-192.png",192,192);
raster(full,"web/pwa-512.png",512,512);
const mask = vector("app","app-icon-maskable",svg(64,64,tile(white,blue,0,"translate(12 16.5) scale(.65)"),"WeTrack maskable app icon"));
for (const size of [192,512]) raster(mask,`web/pwa-maskable-${size}.png`,size,size);
const mono = vector("app","app-icon-monochrome",svg(64,64,mark(ink,"translate(12 16.5) scale(.65)"),"WeTrack monochrome app icon"));
raster(mono,"app/app-icon-monochrome-512.png",512,512);
raster(mono,"web/pwa-monochrome-512.png",512,512);

// Secondary lockup for places with ample vertical space.
for (const [name,[a,b]] of Object.entries({light:[blue,ink],dark:[lightBlue,snow],black:[ink,ink],white:[white,white]})) {
  const content = `<g transform="translate(82 0) scale(1.5)">${mark(a)}</g><g transform="translate(10 102) scale(.92)">${word(a,b)}</g>`;
  const src = vector("wordmarks",`stacked-${name}`,svg(260,164,content));
  raster(src,`wordmarks/png/stacked-${name}-520w.png`,520);
}

// Social crops are deliberately text-free apart from the brand; the logo is centered for platform cropping.
function social(name,W,H,theme,logoWidth) {
  const [a,b,background] = theme==="light"?[blue,ink,white]:[lightBlue,snow,dark];
  const s=logoWidth/260, x=(W-logoWidth)/2, y=(H-57*s)/2;
  const src=vector("social",name,svg(W,H,bg(W,H,background)+`<g transform="translate(${x} ${y}) scale(${s})">${word(a,b)}</g>`));
  raster(src,`social/${name}.png`,W,H);
}
for(const [name,W,H,logoWidth] of [
  ["open-graph",1200,630,660],["x-card",1200,675,660],["x-header",1500,500,800],
  ["linkedin-cover",1584,396,700],["youtube-banner",2560,1440,1000]
]) for (const theme of ["light","dark"]) social(`${name}-${theme}`,W,H,theme,logoWidth);
const profile = vector("social","profile",svg(64,64,tile(white,blue,0,"translate(12 16.5) scale(.65)"),"WeTrack social profile"));
for (const size of [400,800,1080]) raster(profile,`social/profile-${size}.png`,size,size);

write("web/manifest-icons.json", JSON.stringify([
  {src:"/brand/wetrack/web/pwa-192.png",sizes:"192x192",type:"image/png",purpose:"any"},
  {src:"/brand/wetrack/web/pwa-512.png",sizes:"512x512",type:"image/png",purpose:"any"},
  {src:"/brand/wetrack/web/pwa-maskable-192.png",sizes:"192x192",type:"image/png",purpose:"maskable"},
  {src:"/brand/wetrack/web/pwa-maskable-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"},
  {src:"/brand/wetrack/web/pwa-monochrome-512.png",sizes:"512x512",type:"image/png",purpose:"monochrome"}
],null,2)+"\n");

console.log("Exported approved logo geometry to",out);
