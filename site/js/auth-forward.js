// Invitation and password-recovery emails can land on the home page (the project's Site URL).
// Send those visits to the page that lets the person set a password, keeping the link's data.
(function () {
  var hash = window.location.hash;
  if (/(^#|&)(access_token|error_code)=/.test(hash)) {
    window.location.replace('admin/restablecer.html' + hash);
  }
})();
