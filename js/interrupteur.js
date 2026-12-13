// L'interrupteur jour / nuit : une lentille de verre qui glisse sur une piste de verre fumé.
// Nuit → jour : la lentille glisse jusqu'au centre, la lune s'amincit puis disparaît (éclipse : disque noir cerclé d'or),
// l'éclipse tient un instant, les rayons du soleil jaillissent, la lumière du cahier change, et la lentille repart au bout.
// Jour → nuit : le même chemin à l'envers. On peut aussi la faire glisser au doigt.
// Le dessin est en CSS (matieres.css, « 13. L'interrupteur ») ; ici, seulement le balisage et la chronologie.

const RAYONS = Array.from({ length: 8 }, (_, k) => {
  const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
  return `<line x1="${(20 + c * 11).toFixed(2)}" y1="${(20 + s * 11).toFixed(2)}" x2="${(20 + c * 14.5).toFixed(2)}" y2="${(20 + s * 14.5).toFixed(2)}"/>`;
}).join("");

// taille : "barre" (barre du bas), "signets" (ordinateur), "vitrine" (Ajustes, sur le satin)
export const interrupteurHTML = (taille = "barre") => `
  <button type="button" class="verre verre-${taille}" data-interrupteur role="switch" aria-checked="false" aria-label="Mode nuit">
    <span class="verre-piste" aria-hidden="true">
      <svg class="verre-repere repere-soleil" viewBox="0 0 40 40"><circle cx="20" cy="20" r="6"/><g>${RAYONS}</g></svg>
      <svg class="verre-repere repere-lune" viewBox="0 0 40 40"><path d="M25.5 11.5a9.5 9.5 0 1 0 4 12.8A7.6 7.6 0 0 1 25.5 11.5z"/></svg>
      <span class="verre-lentille">
        <svg class="astre" viewBox="0 0 40 40">
          <defs><filter id="flou-${taille}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>
          <circle class="astre-halo" cx="20" cy="20" r="9.4" filter="url(#flou-${taille})"/>
          <g class="astre-rayons">${RAYONS}</g>
          <circle class="astre-lumiere" cx="20" cy="20" r="8.4"/>
          <circle class="astre-ombre" cx="20" cy="20" r="7.9"/>
        </svg>
      </span>
    </span>
  </button>`;

const nuitActuelle = () => document.documentElement.dataset.nuit === "1";
const doux = () => !matchMedia("(prefers-reduced-motion: reduce)").matches;
// window.__ralenti : pour filmer image par image dans les tests, avec les animations ralenties par le navigateur (10 = dix fois plus lent). Jamais utilisé dans l'appli.
const ralenti = () => window.__ralenti || 1;
const attendre = (ms) => new Promise((r) => setTimeout(r, ms * ralenti()));

// La place de la lentille : 0 = côté jour (gauche), 1 = côté nuit (droite).
function course(b) {
  const piste = b.querySelector(".verre-piste"), lentille = b.querySelector(".verre-lentille");
  const marge = parseFloat(getComputedStyle(lentille).left) || 0;
  return Math.max(0, piste.clientWidth - lentille.offsetWidth - 2 * marge);
}
const placer = (b, pos) => { b.querySelector(".verre-lentille").style.transform = `translateX(${(course(b) * pos).toFixed(1)}px)`; };
const position = (b) => {
  const m = new DOMMatrix(getComputedStyle(b.querySelector(".verre-lentille")).transform);
  const c = course(b);
  return c ? Math.min(1, Math.max(0, m.m41 / c)) : 0;
};
function glisser(b, vers, duree, courbe) {
  const l = b.querySelector(".verre-lentille");
  const de = l.style.transform || "translateX(0px)";
  const a = `translateX(${(course(b) * vers).toFixed(1)}px)`;
  l.style.transform = a;
  if (!duree) return Promise.resolve();
  return l.animate([{ transform: de }, { transform: a }], { duration: duree, easing: courbe }).finished.catch(() => {});
}

// Tous les interrupteurs de la page montrent le même état (barre du bas et Ajustes).
export function synchroniser() {
  document.querySelectorAll("[data-interrupteur]").forEach((b) => {
    if (b.dataset.anim) return;
    const nuit = nuitActuelle();
    b.setAttribute("aria-checked", String(nuit));
    b.title = nuit ? "Passer en mode jour" : "Passer en mode nuit";
    b.dataset.phase = nuit ? "lune" : "soleil";
    placer(b, nuit ? 1 : 0);
  });
}

// La chronologie complète. changer(vers) applique le thème (le voile de lumière part de l'interrupteur).
async function basculer(b, changer, depuis = null) {
  if (b.dataset.anim) return;
  const versNuit = !nuitActuelle();
  if (!doux()) { changer(versNuit ? "sombre" : "clair", b); return; }
  b.dataset.anim = "1";
  // 1. Vers le centre : l'astre se fait avaler (la lune s'amincit, ou les rayons du soleil rentrent).
  //    Vers la nuit, l'obscurité tombe sur tout le cahier pendant que la lune couvre le soleil.
  b.dataset.phase = versNuit ? "couvre-soleil" : "couvre-lune";
  if (versNuit) { b.setAttribute("aria-checked", "true"); changer("sombre", b); }
  await glisser(b, .5, 520 * Math.abs(.5 - (depuis ?? (versNuit ? 0 : 1))) * 2 + 80, "cubic-bezier(.45, 0, .25, 1)");
  // 2. L'éclipse tient un instant.
  b.dataset.phase = "eclipse";
  await attendre(520);
  // 3. L'éclat : l'astre d'arrivée apparaît. Vers le jour, c'est là que la lumière revient.
  b.dataset.phase = versNuit ? "lune" : "soleil";
  if (!versNuit) { b.setAttribute("aria-checked", "false"); changer("clair", b); }
  await attendre(160);
  // 4. La lentille repart au bout, avec un petit rebond
  await glisser(b, versNuit ? 1 : 0, 560, "cubic-bezier(.3, 1.45, .45, 1)");
  delete b.dataset.anim;
  synchroniser();
}

// Toucher = basculer ; glisser la lentille au doigt = elle suit, puis bascule si on a passé le milieu.
export function brancher(b, changer) {
  let depart = null, pos0 = 0, bouge = false;
  b.addEventListener("pointerdown", (ev) => {
    if (b.dataset.anim || (ev.pointerType === "mouse" && ev.button !== 0)) return;
    depart = ev.clientX; pos0 = position(b); bouge = false;
    b.setPointerCapture?.(ev.pointerId);
  });
  b.addEventListener("pointermove", (ev) => {
    if (depart === null) return;
    const dx = ev.clientX - depart;
    if (!bouge && Math.abs(dx) < 6) return;
    bouge = true;
    b.dataset.tenu = "1";
    placer(b, Math.min(1, Math.max(0, pos0 + dx / (course(b) || 1))));
  });
  const lacher = () => {
    if (depart === null) return;
    depart = null;
    delete b.dataset.tenu;
    if (!bouge) return;                    // un simple toucher : c'est le « click » qui s'en charge
    b.dataset.glisse = "1";
    const p = position(b), nuit = nuitActuelle();
    if (nuit ? p < .5 : p > .5) basculer(b, changer, p);
    else glisser(b, nuit ? 1 : 0, 260, "cubic-bezier(.3, 1.3, .5, 1)");
  };
  b.addEventListener("pointerup", lacher);
  b.addEventListener("pointercancel", lacher);
  b.addEventListener("click", () => {
    if (b.dataset.glisse) { delete b.dataset.glisse; return; }   // le glissé vient d'être traité
    basculer(b, changer);
  });
}
