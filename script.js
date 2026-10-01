const reveals = document.querySelectorAll('.reveal, .featured-project, .project-card, .timeline-item');
const menuButton = document.querySelector('#menuToggle');
const sidebar = document.querySelector('#sidebar');
const portrait = document.querySelector('.portrait');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Indice de cada filho para a cascata via CSS (--i)
document.querySelectorAll('.profile-card, .hero-panel, .chips').forEach((group) => {
  Array.from(group.children).forEach((child, i) => child.style.setProperty('--i', i));
});

const observer = new IntersectionObserver(
  (entries) => {
    // O atraso conta so dentro do lote que entrou junto (ex.: dois cards lado
    // a lado), em vez da posicao na pagina inteira, que daria segundos de
    // espera para o que esta no fim.
    entries
      .filter((entry) => entry.isIntersecting)
      .forEach((entry, i) => {
        const el = entry.target;
        el.style.transitionDelay = `${i * 90}ms`;
        el.classList.add('show');
        observer.unobserve(el);
        // Depois de entrar, o atraso sairia tambem no hover do card
        el.addEventListener('transitionend', function clear(event) {
          if (event.target !== el) return;
          el.style.transitionDelay = '';
          el.removeEventListener('transitionend', clear);
        });
      });
  },
  // threshold em fracao nao serve aqui: o painel de projetos passa de 3000px e
  // nunca chega a 20% visivel em telas baixas, ficando preso em opacity 0.
  // threshold 0 dispara com qualquer pixel visivel; o rootMargin so atrasa um
  // pouco para a animacao ainda ser percebida.
  { threshold: 0, rootMargin: '0px 0px -80px 0px' }
);

reveals.forEach((item) => observer.observe(item));

/* ---------- Navegacao: secao atual ---------- */

// Faixa no meio da tela (30% a 70%); entre as secoes que tocam a faixa, vale
// a ultima na ordem do documento, assim o Contato curto do fim tambem acende.
const navLinks = new Map(
  Array.from(document.querySelectorAll('.side-nav a')).map((link) => [link.hash.slice(1), link])
);
const visibleSections = new Set();

const spy = new IntersectionObserver(
  (entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) visibleSections.add(entry.target.id);
      else visibleSections.delete(entry.target.id);
    });
    const current = Array.from(navLinks.keys()).filter((id) => visibleSections.has(id)).pop();
    if (!current) return;
    navLinks.forEach((link, id) => {
      if (id === current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  },
  { rootMargin: '-30% 0px -30% 0px' }
);

navLinks.forEach((_, id) => {
  const section = document.getElementById(id);
  if (section) spy.observe(section);
});

/* ---------- Spotlight nos cards ---------- */

if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
  document.querySelectorAll('.featured-project, .project-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });
}

/* ---------- Contagem dos indicadores ---------- */

// O HTML ja traz o numero final (sem JS ou com movimento reduzido, fica ele).
// Mantem casas decimais e sufixo: "1.0" conta em 0.0..1.0 e "100%" fica com %.
function countUp(el) {
  const match = el.textContent.trim().match(/^(\d+(?:\.(\d+))?)(.*)$/);
  if (!match) return;
  const target = parseFloat(match[1]);
  const decimals = match[2]?.length ?? 0;
  const suffix = match[3];
  const duration = 1400;
  const start = performance.now();

  function tick(now) {
    const t = Math.min((now - start) / duration, 1);
    const eased = 1 - Math.pow(1 - t, 4);
    el.textContent = (target * eased).toFixed(decimals) + suffix;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

if (!reduceMotion) {
  const statsObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.querySelectorAll('strong').forEach(countUp);
        statsObserver.unobserve(entry.target);
      });
    },
    { threshold: 0.6 }
  );
  document.querySelectorAll('.featured-stats').forEach((stats) => statsObserver.observe(stats));
}

if (menuButton && sidebar) {
  menuButton.addEventListener('click', () => {
    sidebar.classList.toggle('open');
  });

  sidebar.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => sidebar.classList.remove('open'));
  });
}

if (portrait) {
  portrait.addEventListener('error', () => {
    portrait.closest('.portrait-shell')?.classList.add('no-image');
  });
}

/* ---------- Galeria de telas ---------- */

document.querySelectorAll('[data-gallery]').forEach((gallery) => {
  const slides = Array.from(gallery.querySelectorAll('.gallery-slide'));
  if (slides.length < 2) return;

  const caption = gallery.querySelector('[data-gallery-caption]');
  const counter = gallery.querySelector('[data-gallery-counter]');
  const dotsBox = gallery.querySelector('[data-gallery-dots]');
  let index = slides.findIndex((slide) => slide.classList.contains('is-active'));
  if (index < 0) index = 0;

  const dots = slides.map((slide, i) => {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'gallery-dot';
    dot.setAttribute('aria-label', `Go to image ${i + 1} of ${slides.length}`);
    dot.addEventListener('click', () => show(i));
    dotsBox?.appendChild(dot);
    return dot;
  });

  function show(next) {
    // modulo com length somado antes: em JS, -1 % 6 da -1, entao voltar da
    // primeira imagem cairia fora do array em vez de ir para a ultima.
    index = (next + slides.length) % slides.length;

    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === index);
      // as inativas saem da ordem de leitura para o leitor de tela nao
      // anunciar as seis capturas de uma vez
      slide.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });

    dots.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === index);
      dot.setAttribute('aria-current', i === index ? 'true' : 'false');
    });

    if (caption) {
      caption.textContent = slides[index].dataset.caption ?? '';
      if (!reduceMotion) {
        caption.animate(
          [{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }],
          { duration: 450, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
        );
      }
    }
    if (counter) counter.textContent = `${index + 1} / ${slides.length}`;
  }

  gallery.querySelector('[data-gallery-prev]')?.addEventListener('click', () => show(index - 1));
  gallery.querySelector('[data-gallery-next]')?.addEventListener('click', () => show(index + 1));

  gallery.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      show(index - 1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      show(index + 1);
    }
  });

  // Arrastar no celular, onde as setas sao pequenas: so conta como swipe o
  // gesto mais horizontal que vertical, para nao roubar a rolagem da pagina.
  let startX = 0;
  let startY = 0;

  gallery.addEventListener(
    'touchstart',
    (event) => {
      startX = event.changedTouches[0].clientX;
      startY = event.changedTouches[0].clientY;
    },
    { passive: true }
  );

  gallery.addEventListener(
    'touchend',
    (event) => {
      const dx = event.changedTouches[0].clientX - startX;
      const dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) show(dx < 0 ? index + 1 : index - 1);
    },
    { passive: true }
  );

  show(index);
});
