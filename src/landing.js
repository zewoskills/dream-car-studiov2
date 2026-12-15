// Управление стартовым экраном (Landing Page), выбором автомобиля и переходом в 3D-шоурум.

const MODAL_CONTENT = {
  about: {
    title: 'О студии ZDW Tuning',
    body: 'ZDW Tuning (Beyond Stock) — интерактивное 3D-ателье для виртуального тюнинга. Подбирайте цвет кузова, тип покрытия, диски, тонировку и подсветку в реальном времени без лишних затрат.',
  },
  contacts: {
    title: 'Контакты',
    body: 'Учебный проект ZDW Tuning · 2026. По вопросам сотрудничества, добавления новых 3D-моделей и идей для тюнинга обращайтесь к автору проекта.',
  },
};

export function initLanding(onEnterStudio) {
  const splash = document.querySelector('#splash-intro');
  if (splash) {
    const hideSplash = () => {
      if (splash.classList.contains('is-done')) return;
      splash.classList.add('is-done');
      setTimeout(() => { splash.hidden = true; }, 680);
    };
    setTimeout(hideSplash, 1750);
    splash.addEventListener('click', hideSplash);
  }

  const landing = document.querySelector('#landing-screen');
  const garage = document.querySelector('#garage-screen');
  const startBtn = document.querySelector('#btn-start-tuning');
  const garageBackBtn = document.querySelector('#btn-garage-home');
  const studioBackBtn = document.querySelector('#btn-studio-back');
  const selectR8Btn = document.querySelector('#btn-select-r8');
  const selectR8Card = document.querySelector('#card-audi-r8');
  const navLinks = [...document.querySelectorAll('[data-nav]')];

  const infoModal = document.querySelector('#info-modal');
  const infoTitle = document.querySelector('#info-modal-title');
  const infoBody = document.querySelector('#info-modal-body');
  const infoClose = document.querySelector('#info-modal-close');

  const showLanding = () => {
    garage.classList.remove('open');
    garage.hidden = true;
    landing.hidden = false;
    requestAnimationFrame(() => landing.classList.remove('is-leaving'));
  };

  const showGarage = () => {
    garage.hidden = false;
    requestAnimationFrame(() => garage.classList.add('open'));
  };

  const enterStudio = () => {
    garage.classList.remove('open');
    landing.classList.add('is-leaving');
    onEnterStudio?.();
    setTimeout(() => {
      garage.hidden = true;
      landing.hidden = true;
    }, 320);
  };

  const openInfo = (key) => {
    const data = MODAL_CONTENT[key];
    if (!data) return;
    infoTitle.textContent = data.title;
    infoBody.textContent = data.body;
    infoModal.hidden = false;
  };

  startBtn?.addEventListener('click', showGarage);
  garageBackBtn?.addEventListener('click', () => {
    garage.classList.remove('open');
    setTimeout(() => { garage.hidden = true; }, 260);
  });

  studioBackBtn?.addEventListener('click', () => {
    landing.hidden = false;
    landing.classList.remove('is-leaving');
    showGarage();
  });

  selectR8Btn?.addEventListener('click', (e) => {
    e.stopPropagation();
    enterStudio();
  });
  selectR8Card?.addEventListener('click', enterStudio);

  navLinks.forEach((link) => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const target = link.dataset.nav;
      if (target === 'home') showLanding();
      else if (target === 'fleet') showGarage();
      else if (target === 'about' || target === 'contacts') openInfo(target);
    });
  });

  infoClose?.addEventListener('click', () => { infoModal.hidden = true; });
  infoModal?.addEventListener('click', (e) => {
    if (e.target === infoModal) infoModal.hidden = true;
  });
}
