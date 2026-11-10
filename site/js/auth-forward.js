// Email links (invitation, password recovery, confirmation) and the Google return can land on the
// home page, which is the project's Site URL. Send those visits to the page that handles them,
// keeping the link's data.
(function () {
  var hash = window.location.hash;
  if (!/(^#|&)(access_token|error_code)=/.test(hash)) return;
  var setsPassword = /(^#|&)type=(invite|recovery)(&|$)/.test(hash) || /(^#|&)error_code=/.test(hash);
  window.location.replace((setsPassword ? 'cuenta/restablecer.html' : 'cuenta/index.html') + hash);
})();
