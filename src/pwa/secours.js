/* Chargé avant le jeu, en code simple que tout navigateur comprend.
   Si le programme du jeu manque ou n'est pas compris, la page le dit au lieu de rester vide. */
(function () {
  var b = document.getElementById('panne');
  b.querySelector('button').onclick = function () {
    location.reload();
  };
  addEventListener(
    'error',
    function (e) {
      if (!window.MT && (e.target === window || e.target.tagName === 'SCRIPT')) b.hidden = false;
    },
    true,
  );
})();
