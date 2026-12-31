const buttons = document.querySelectorAll("button");
const cards = [...document.querySelectorAll("article")];
const search = document.querySelector("input");
function filter(active) {
  buttons.forEach((button) =>
    button.setAttribute("aria-pressed", String(button === active)),
  );
  const query = search.value.trim().toLowerCase();
  for (const card of cards) {
    card.hidden =
      (active !== buttons[0] && card.dataset.group !== active.textContent) ||
      !(card.querySelector("h2").textContent+" "+card.querySelector("b").textContent).toLowerCase().includes(query);
  }
  document.querySelector("output").textContent =
    cards.filter((c) => !c.hidden).length + " / " + cards.length;
}
buttons.forEach((button) => (button.onclick = () => filter(button)));
search.oninput = () => filter(document.querySelector('[aria-pressed="true"]'));
document.querySelector("section a").onclick = () => {
  search.value = "";
  filter(buttons[0]);
};
filter(buttons[0]);
