(function () {
  var QG = window.QuantGate;
  var topicSel = document.getElementById('topic'), levelSel = document.getElementById('level');
  var bankFilters = document.getElementById('bankFilters'), root = document.getElementById('quiz');
  var bAI = document.getElementById('modeAI'), bBank = document.getElementById('modeBank');
  Object.keys(QG_TOPICS).forEach(function (t) { var o = document.createElement('option'); o.value = t; o.textContent = t; topicSel.appendChild(o); });
  var params = new URLSearchParams(location.search), want = params.get('topic');
  if (want && QG_TOPICS[want]) topicSel.value = want;
  var quiz = null;

  function bank() {
    bAI.classList.remove('primary'); bBank.classList.add('primary'); bankFilters.style.display = '';
    if (quiz && quiz.destroy) quiz.destroy();
    quiz = QG.mount(root, {
      mode: 'practice',
      getLevel: function (state) { return levelSel.value === 'auto' ? QG.baseLevel(state) : +levelSel.value; },
      getTopic: function () { return topicSel.value || null; },
      onOpen: function (page) { location.href = page; }
    });
  }
  async function ai() {
    bBank.classList.remove('primary'); bAI.classList.add('primary'); bankFilters.style.display = 'none';
    if (quiz && quiz.destroy) quiz.destroy();
    quiz = await window.SkillGate.mount(root, { mode: 'practice', onOpen: function (page) { location.href = page; } });
  }
  bAI.addEventListener('click', ai);
  bBank.addEventListener('click', bank);
  document.getElementById('go').addEventListener('click', function () { if (quiz) quiz.next(); });
  topicSel.addEventListener('change', function () { if (quiz) quiz.next(); });
  levelSel.addEventListener('change', function () { if (quiz) quiz.next(); });
  if (want || params.get('mode') === 'bank') bank(); else ai();
})();
