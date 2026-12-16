const changes = {
  fc: (el) => { F.cat = el.value; render(); },
  ft: (el) => { F.type = el.value; render(); },
  stype: (el) => { S.cfg.type = el.value; settingsModal(); },
  async fcat(el) {
    const { value, dataset: { rel } } = el;
    fileByRel(rel).it.category = value || null;
    await commit(value ? `Файл → «${catById(value).name}»` : 'Снята категория', rel);
    render();
  }
};

document.addEventListener('click', (e) => {
  if (e.target.id === 'modal') return closeModal();

  const nav = e.target.closest('#nav a');
  if (nav) { view = nav.dataset.v; return render(); }

  const roleButton = e.target.closest('#role button');
  if (roleButton) { role = roleButton.dataset.r; return render(); }

  const target = e.target.closest('[data-act]');
  if (target) actions[target.dataset.act]?.(target.dataset);
});

document.addEventListener('change', (e) => changes[e.target.id]?.(e.target));

document.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return;
  F.q = e.target.value;
  render();
  const q = $('#q');
  q.focus();
  q.setSelectionRange(q.value.length, q.value.length);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') return closeModal();
  if ($('#modal').classList.contains('hidden') || e.target.matches('input, textarea, select, video, audio')) return;
  if (e.key === 'ArrowLeft') step(-1);
  if (e.key === 'ArrowRight') step(1);
});

load();