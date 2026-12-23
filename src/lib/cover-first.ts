export const COVERED_KEY = "unnati:covered";

/** Runs in the page itself, before the first paint, so nothing of his flashes by. */
export const COVER_FIRST = `try{if(localStorage.getItem("${COVERED_KEY}"))document.documentElement.dataset.covered=""}catch{}`;
