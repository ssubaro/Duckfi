import { THEME_COLORS, THEME_COOKIE } from "@/lib/prefs";

// Corre en el <head> antes del primer pintado. Con light/dark fija data-theme y deja una sola
// <meta name="theme-color">; con auto (o sin cookie) no toca data-theme y pone las dos metas por
// prefers-color-scheme. Las metas de theme-color son solo de este script (el viewport de Next ya
// no las declara): si React las administrara, al hidratar volvería a meter las que se quitaron.
export const THEME_SCRIPT = [
  "(function(){try{",
  `var m=/(?:^|; )${THEME_COOKIE}=(light|dark)(?:;|$)/.exec(document.cookie),t=m&&m[1],h=document.head;`,
  "if(t)document.documentElement.dataset.theme=t;",
  "h.querySelectorAll('meta[name=\"theme-color\"]').forEach(function(e){e.remove()});",
  'var a=function(c,q){var e=document.createElement("meta");e.name="theme-color";e.content=c;if(q)e.setAttribute("media",q);h.appendChild(e)};',
  `if(t)a(t==="dark"?"${THEME_COLORS.dark}":"${THEME_COLORS.light}");`,
  `else{a("${THEME_COLORS.light}","(prefers-color-scheme: light)");a("${THEME_COLORS.dark}","(prefers-color-scheme: dark)")}`,
  "}catch(e){}})()",
].join("");

export function ThemeScript() {
  return <script id="duckfi-theme" dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />;
}
