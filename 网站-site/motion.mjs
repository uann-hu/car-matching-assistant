const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const header = document.getElementById('site-header');
let frame = null;
let heroHeight = hero.offsetHeight;

const revealObserver = 'IntersectionObserver' in window
  ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove('is-pending');
        revealObserver.unobserve(entry.target);
      }
    }, {threshold: 0, rootMargin: '0px 0px -35px 0px'})
  : null;

export function observeReveal(root) {
  if (!revealObserver || reducedMotion.matches) return;
  const nodes = root.querySelectorAll('.reveal, .car-card, .series-result');
  for (const [index, node] of [...nodes].entries()) {
    if (node.dataset.revealObserved || !node.getClientRects().length) continue;
    node.dataset.revealObserved = 'true';
    node.classList.add('reveal');
    node.style.setProperty('--reveal-delay', `${Math.min(index % 3, 2) * 85}ms`);
    if (node.getBoundingClientRect().top < window.innerHeight - 35) continue;
    node.classList.add('is-pending');
    revealObserver.observe(node);
  }
}

function updateScroll() {
  frame = null;
  const scroll = window.scrollY;
  header.classList.toggle('scrolled',scroll > 45);
  if (reducedMotion.matches) {
    hero.style.removeProperty('--hero-shift');
    hero.style.removeProperty('--hero-scale');
    return;
  }
  const progress = Math.min(Math.max(scroll / heroHeight,0),1);
  hero.style.setProperty('--hero-shift',`${progress * heroHeight * .14}px`);
  hero.style.setProperty('--hero-scale',String(1.04 + progress * .045));
}

function scheduleScroll() {
  if (frame === null) frame = window.requestAnimationFrame(updateScroll);
}

function updateMotionPreference() {
  document.documentElement.classList.toggle('motion-enabled',!reducedMotion.matches && Boolean(revealObserver));
  if (reducedMotion.matches) {
    for (const node of document.querySelectorAll('.is-pending')) node.classList.remove('is-pending');
    revealObserver?.disconnect();
  }
  scheduleScroll();
}

window.addEventListener('scroll',scheduleScroll,{passive:true});
window.addEventListener('resize',()=>{heroHeight=hero.offsetHeight;scheduleScroll();},{passive:true});
reducedMotion.addEventListener('change',updateMotionPreference);
document.addEventListener('focusin',event=>{
  const hiddenReveal = event.target.closest('.is-pending');
  if (hiddenReveal) {
    hiddenReveal.classList.remove('is-pending');
    revealObserver?.unobserve(hiddenReveal);
  }
});
updateMotionPreference();
observeReveal(document);
updateScroll();

// Native adaptations of React Bits Blur Text, Spotlight Card and Fade Content.
// Source links and implementation choices: ANIMATIONS.md.
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const titleLines = [];
const title = document.getElementById('hero-title');
if (title && typeof title.animate === 'function') {
  // Keep the existing heading text and line breaks for assistive technology.
  for (const child of [...title.childNodes]) {
    if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim()) continue;
    const line = document.createElement('span');
    line.className = 'blur-text-line';
    child.replaceWith(line);
    line.append(child);
    titleLines.push(line);
  }
}
let titleAnimations = [];
function syncTitleMotion() {
  for (const animation of titleAnimations) animation.cancel();
  titleAnimations = [];
  if (reducedMotion.matches) return;
  titleAnimations = titleLines.map((line, index) => line.animate([
    {opacity: 0, filter: 'blur(10px)', transform: 'translateY(18px)'},
    {opacity: .65, filter: 'blur(4px)', transform: 'translateY(-2px)', offset: .55},
    {opacity: 1, filter: 'blur(0px)', transform: 'translateY(0)'}
  ], {duration: 1000, delay: 180 + index * 180, easing: 'cubic-bezier(.2,.65,.3,1)', fill: 'backwards'}));
}
syncTitleMotion();

for (const card of document.querySelectorAll('.feature-choice')) {
  const light = document.createElement('span');
  light.className = 'card-spotlight';
  light.setAttribute('aria-hidden', 'true');
  card.append(light);
  let pointerFrame = null;
  let x = 0, y = 0;
  const clearLight = () => {
    if (pointerFrame !== null) cancelAnimationFrame(pointerFrame);
    pointerFrame = null;
    card.classList.remove('spotlight-active');
  };
  card.addEventListener('pointermove', event => {
    if (reducedMotion.matches || !finePointer.matches || event.pointerType === 'touch') return;
    const bounds = card.getBoundingClientRect();
    x = event.clientX - bounds.left;
    y = event.clientY - bounds.top;
    if (pointerFrame !== null) return;
    pointerFrame = requestAnimationFrame(() => {
      pointerFrame = null;
      card.style.setProperty('--spotlight-x', `${x}px`);
      card.style.setProperty('--spotlight-y', `${y}px`);
      card.classList.add('spotlight-active');
    });
  }, {passive: true});
  card.addEventListener('pointerleave', clearLight);
  card.addEventListener('pointercancel', clearLight);
  reducedMotion.addEventListener('change', clearLight);
  finePointer.addEventListener('change', clearLight);
}
reducedMotion.addEventListener('change', syncTitleMotion);
