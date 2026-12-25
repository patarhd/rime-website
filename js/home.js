/* Rime website, home page: the list of switches with their real settings, and the sun you can drag. */

(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));
  const all = window.RIME_MODULES || [];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Switches: a group, its names, and the settings sheet of the one picked ---- */

  const tabs = $('#tabs');
  const names = $('#names');
  const sheet = $('#sheet');
  let group = 'HUD';

  const button = (label, on) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    return b;
  };

  const show = (id) => {
    const m = all.find((x) => x.id === id);
    const name = document.createElement('b');
    name.textContent = m.name;
    $('#say').replaceChildren(name, m.say);
    $('#try').href = 'menu.html#' + id;

    const pic = new Image(524, 934);
    pic.className = 'off';
    pic.alt = 'The settings of ' + m.name + " in Rime's menu";
    pic.src = 'img/s-' + (m.pic || id) + '.webp?' + window.RIME_VERSION;      // (asked for anew with every version: a browser keeps pictures for a month)
    const put = () => {
      const before = $$('#sheet img');
      sheet.append(pic);
      pic.getBoundingClientRect();          // so that it slides in from where it starts
      pic.classList.remove('off');
      before.forEach((old) => { old.style.opacity = 0; setTimeout(() => old.remove(), 500); });
    };
    pic.decode().then(put, put);
    Array.from(names.children).forEach((b) => {
      const on = b.dataset.id === id;
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  };

  const list = () => {
    tabs.replaceChildren(...['HUD', 'Visual', 'Utility'].map((g) => {
      const b = button(g + ' ' + all.filter((m) => m.group === g).length, g === group);
      b.dataset.group = g;
      return b;
    }));
    names.replaceChildren(...all.filter((m) => m.group === group).map((m) => {
      const b = button(m.name, false);
      b.dataset.id = m.id;
      return b;
    }));
  };

  if (tabs && all.length) {
    tabs.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      group = b.dataset.group;
      list();
      show(all.find((m) => m.group === group).id);
    });
    names.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      show(b.dataset.id);
      if (innerWidth <= 1020) sheet.scrollIntoView({ block: 'center' });
    });
  }

  /* ---- The sun: the same beach from day to night. It goes down once by itself. ---- */

  const sun = $('#sun');
  const pics = $$('#time img');
  if (sun) {
    const set = () => {
      const v = sun.value / 100;
      pics[1].style.opacity = Math.min(1, v);
      pics[2].style.opacity = Math.max(0, v - 1);
    };
    let going = 0;
    sun.addEventListener('input', () => { cancelAnimationFrame(going); set(); });
    set();
    if (!still) {
      sun.closest('.rise').addEventListener('seen', () => {
        const begin = performance.now();
        const step = (now) => {
          const t = Math.min(1, (now - begin) / 15000);
          sun.value = 100 - Math.cos(t * Math.PI * 2) * 100;
          set();
          if (t < 1) going = requestAnimationFrame(step);
        };
        going = requestAnimationFrame(step);
      });
    }
  }
})();
