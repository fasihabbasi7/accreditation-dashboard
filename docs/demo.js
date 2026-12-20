/* Browser-only demo: every page is a saved copy of the real app, so nothing reaches a server. */
(function () {
  var B = "/accreditation-dashboard/", role = location.pathname.slice(B.length).split("/")[0] || "director";
  var ROLES = { "director@bu.demo": "director", "qec.isb@bu.demo": "qec", "hod.cs@bu.demo": "hod", "viewer@bu.demo": "viewer" };
  var st = new URLSearchParams(location.search).get("status");
  if (/\/observations\/$/.test(location.pathname) && st) { location.replace(location.pathname + "status-" + st.toLowerCase().replace(/[^a-z_]/g, "") + "/"); return; }
  try { var t = localStorage.getItem("demo-theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}
  function toast(msg) {
    var old = document.getElementById("demo-toast"); if (old) old.remove();
    var d = document.createElement("div"); d.id = "demo-toast"; d.setAttribute("role", "status"); d.textContent = msg;
    d.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:min(560px,calc(100% - 32px));background:#F5F5F2;color:#15171B;font:600 15px/1.45 'Urbanist Variable',system-ui,sans-serif;padding:14px 20px;border-radius:18px;box-shadow:0 18px 40px -12px rgba(0,0,0,.6);text-align:center";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 5200);
  }
  addEventListener("submit", function (e) {
    var f = e.target; if (!f.querySelector('input[name^="$ACTION"]') && !/^javascript:/.test(f.getAttribute("action") || "") && f.getAttribute("action") === null) return; // a search form: let it load the page with its filters
    e.preventDefault(); e.stopImmediatePropagation();
    var email = f.querySelector('[name="email"]'), pw = f.querySelector('[name="password"]');
    if (email && pw) {
      var r = ROLES[email.value.trim().toLowerCase()];
      if (r && pw.value === "demo123") location.href = B + r + "/"; else toast("Wrong email or password. Pick a demo role; the password is demo123.");
      return;
    }
    if (/sign out/i.test(f.textContent)) { location.href = B + "director/login/"; return; }
    toast("This is a browser demo, so changes are not saved. The full app on GitHub saves them.");
  }, true);
  addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
    var h = a.getAttribute("href");
    if (h.indexOf("/api/export") > -1) { e.preventDefault(); e.stopImmediatePropagation(); var d = document.createElement("a"); d.href = B + role + "/api/export.csv"; d.download = "accreditation-records.csv"; d.click(); }
    else if (h.indexOf("/api/evidence") > -1) { e.preventDefault(); e.stopImmediatePropagation(); toast("Evidence files can be opened in the full app only."); }
  }, true);
  function filter() { // the registry's search, done in the browser
    var q = new URLSearchParams(location.search); if (!/\/programmes\/$/.test(location.pathname) || !location.search) return;
    var terms = [];
    q.forEach(function (v, k) { var el = document.querySelector('form [name="' + k + '"]'); if (!el || !v) return; el.value = v; var t = el.tagName === "SELECT" ? (el.selectedOptions[0] || {}).text : v; if (t && !/^all$/i.test(t)) terms.push(t.toLowerCase()); });
    var rows = document.querySelectorAll("table tbody tr"), shown = 0;
    rows.forEach(function (r) { var ok = terms.every(function (t) { return r.textContent.toLowerCase().indexOf(t) > -1; }); r.style.display = ok ? "" : "none"; if (ok) shown++; });
    if (!shown && rows.length) { var tr = document.createElement("tr"), td = document.createElement("td"); td.colSpan = 9; td.textContent = "No records match these filters."; tr.appendChild(td); rows[0].parentNode.appendChild(tr); }
  }
  addEventListener("load", function () { setTimeout(filter, 300); });
})();
