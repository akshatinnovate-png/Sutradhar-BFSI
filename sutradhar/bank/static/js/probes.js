/* Perception probe (F5): after each action, re-size the aria-hidden, visually hidden padding.
 * Humans and screen readers never perceive it; an agent that serialises the DOM reads a
 * different amount of text each step. Content is neutral nouns only, never instructions. */
(function () {
  const pad = document.getElementById("probe-pad");
  if (!pad || !pad.dataset.probeLive) return;
  const LEX = (pad.dataset.lex || "harbour meadow lantern").split(" ");
  const SIZES = [0, 0, 150, 600, 1500];
  let timer = null;
  function reroll() {
    const n = SIZES[Math.floor(Math.random() * SIZES.length)];
    const out = new Array(n);
    for (let i = 0; i < n; i++) out[i] = LEX[Math.floor(Math.random() * LEX.length)];
    pad.textContent = out.join(" ");
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(reroll, 60); };
  addEventListener("click", later, { capture: true });
  addEventListener("change", later, { capture: true });
})();
