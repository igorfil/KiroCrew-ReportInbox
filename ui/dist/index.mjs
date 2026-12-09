import { jsxs as s, jsx as t, Fragment as ye } from "react/jsx-runtime";
import { useAppApi as _n } from "@kirocrew/app-sdk";
import { Settings as At, Trash2 as Tt, Plus as Rt, ChevronDown as _t, RefreshCw as Et, X as zt } from "lucide-react";
import { useState as u, useRef as G, useCallback as m, useEffect as M, useMemo as z } from "react";
const We = "report-inbox", $e = "[ \\t\\n\\r\\f\\v]", bn = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?", yn = "(?:st|nd|rd|th)?", Ot = [
  new RegExp(`\\b${bn}${$e}*\\d{1,2}${yn}(?:${$e}*[-–—]${$e}*(?:${bn}${$e}*)?\\d{1,2}${yn})?(?:,?${$e}*\\d{4})?`, "gi"),
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g,
  /\d+/g
];
function qe(r) {
  return Ot.reduce((l, f) => l.replace(f, " "), r.toLowerCase()).replace(/[\W_]+/g, " ").trim() || r.trim().toLowerCase();
}
function J(r) {
  return `${r.sourceName}|${r.agent}|${qe(r.name)}`;
}
function It(r, d) {
  return d === "agent" ? r.agent : d === "crew" ? r.sourceName : d === "kind" ? r.kind : qe(r.name);
}
function vn(r, d) {
  return r.find((l) => l.enabled && It(d, l.type) === l.value) || null;
}
function gr(r) {
  return r.type === "agent" ? `reports from the agent ${r.value}` : r.type === "crew" ? `everything from ${r.value}` : r.type === "kind" ? `all ${r.value} artifacts` : `reports titled like "${r.value}"`;
}
function Lt(r) {
  return r.charAt(0).toUpperCase() + r.slice(1);
}
const Ft = "(deleted session)", Dt = /* @__PURE__ */ new Set([We, "goal-report", "report", "reports", "weekly", "daily", "monthly", "dashboard", "summary"]);
function Mt(r) {
  var $, C;
  const d = r.tags || [], l = ($ = d.find((N) => N.startsWith("agent:") && N.length > 6)) == null ? void 0 : $.slice(6), f = (C = /member-([a-z0-9][a-z0-9-]*[a-z0-9])/i.exec((r.session_key || "").trim().slice(0, 200))) == null ? void 0 : C[1], h = (r.session_title || "").trim().slice(0, 120), k = h !== Ft ? h : "", v = d.find((N) => !Dt.has(N) && !N.includes(":"));
  return (l || f || k || v || "Unknown agent").slice(0, 120);
}
function Pt(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: Mt(r),
    run: r.source,
    kind: r.kind || "html",
    tagged: (r.tags || []).includes(We),
    contentToken: r.content_token,
    description: r.description,
    tags: r.tags,
    created_at: r.created_at,
    updated_at: r.updated_at,
    snippet: r.snippet
  };
}
function Ut(r) {
  return {
    key: String(r.key),
    source: "remote",
    sourceName: String(r.source_name || "Remote feed"),
    name: String(r.name || "Untitled report"),
    agent: String(r.agent || "Remote agent"),
    run: r.run,
    kind: String(r.kind || "html"),
    tagged: r.tagged !== !1,
    contentToken: r.content_token || void 0,
    description: r.description,
    snippet: r.summary,
    created_at: r.created_at,
    updated_at: r.updated_at,
    remoteSource: String(r.source_id || ""),
    remoteId: String(r.id || ""),
    onThisCrew: r.this_crew === !0,
    folderKey: r.folder_key
  };
}
function Bt(r) {
  const d = /* @__PURE__ */ new Set();
  return r.filter((l) => l.contentToken ? d.has(l.contentToken) ? !1 : (d.add(l.contentToken), !0) : !0);
}
const jt = {
  cron: "Scheduled",
  schedule: "Scheduled",
  scheduled: "Scheduled",
  chat: "Chat",
  session: "Chat"
};
function fr(r) {
  var l;
  const d = (l = r.run) == null ? void 0 : l.trim();
  return !d || d === r.agent ? "" : jt[d.toLowerCase()] || d.charAt(0).toUpperCase() + d.slice(1);
}
function oe(r) {
  const d = r.updated_at || r.created_at;
  if (!d) return null;
  const l = new Date(d);
  return Number.isNaN(l.getTime()) ? null : l;
}
function Kt(r) {
  return r.replace(/(\d)-(?=\d)/g, "$1‑");
}
function Ht(r, d, l = {}) {
  const f = /* @__PURE__ */ new Map(), h = /* @__PURE__ */ new Map();
  r.forEach((v) => {
    const $ = J(v), N = (l.bySeries ? f.get($) : void 0) ?? d(v);
    f.has($) || f.set($, N), h.set(N, [...h.get(N) || [], v]);
  });
  const k = (v) => v.reduce(($, C) => {
    var N;
    return Math.max($, ((N = oe(C)) == null ? void 0 : N.getTime()) || 0);
  }, 0);
  return Array.from(h, ([v, $]) => ({ key: v, items: $ })).sort((v, $) => +($.key === l.first) - +(v.key === l.first) || k($.items) - k(v.items));
}
function Wt(r, d) {
  const l = /* @__PURE__ */ new Set();
  return r.filter((f) => (l.add(J(f)), l.size <= d));
}
function wn(r) {
  return {
    read: Array.isArray(r == null ? void 0 : r.read) ? r.read : [],
    archived: Array.isArray(r == null ? void 0 : r.archived) ? r.archived : [],
    deleted: Array.isArray(r == null ? void 0 : r.deleted) ? r.deleted : [],
    updated: Array.isArray(r == null ? void 0 : r.updated) ? r.updated : []
  };
}
function qt(r, d, l) {
  const f = new Set(l), h = (v) => v.filter(($) => !f.has($)), k = (v) => [...h(v), ...l];
  switch (d) {
    case "read":
      return { ...r, read: k(r.read), updated: h(r.updated) };
    case "unread":
      return { ...r, read: h(r.read) };
    case "archive":
      return { ...r, archived: k(r.archived) };
    case "unarchive":
      return { ...r, archived: h(r.archived) };
    case "delete":
      return { ...r, deleted: k(r.deleted), read: h(r.read), archived: h(r.archived) };
    case "restore":
      return { ...r, deleted: h(r.deleted) };
    case "forget":
      return { read: h(r.read), archived: h(r.archived), deleted: h(r.deleted), updated: h(r.updated) };
    default:
      return r;
  }
}
function Yt(r) {
  if (!r) return "the source";
  if (r.host) return r.host;
  if (r.folder) return r.folder;
  try {
    return new URL(r.url || "").hostname;
  } catch {
    return r.name;
  }
}
const Gt = [
  [/folder not found/i, (r) => `The folder ${r} doesn't exist anymore.`],
  [/host key verification failed|no .* host key is known/i, (r) => `This computer doesn't trust ${r} yet. Run "ssh ${r} true" once in a terminal, then sync again.`],
  [/permission denied \(publickey/i, (r) => `${r} didn't accept this computer's SSH key.`],
  [/could not resolve|name or service not known|nodename nor servname|no address associated/i, (r) => `Can't find ${r}. Check the host name.`],
  [/connection refused|no route to host|network is unreachable|errno 61|errno 111/i, (r) => `Can't reach ${r}. Check that it's online.`],
  [/timed out|timeout/i, (r) => `${r} didn't answer in time.`],
  [/rsync is not installed/i, () => "rsync isn't installed on this computer."],
  [/artifact folder|artifacts folder/i, (r) => `Couldn't find Kiro Crew's artifact folder on ${r}. Set the folder for this source.`],
  [/http error 40[13]/i, () => "The feed refused access. Check the token."],
  [/http error 404/i, () => "The feed URL was not found."],
  [/feed is too large/i, () => "The feed is larger than 8 MB."],
  [/feed has no reports list|expecting value|json/i, () => "The feed isn't in the expected format."]
];
function kn(r, d) {
  const l = Yt(d), f = Gt.find(([h]) => h.test(r));
  return f ? f[1](l) : `Couldn't sync ${l}.`;
}
function Jt(r) {
  return /<script\b/i.test(r);
}
function xr(r) {
  return !!r.host && !r.folder;
}
function En(r) {
  return Array.from(r).reduce((d, l) => (d * 31 + l.charCodeAt(0)) % 360, 7);
}
const Y = "/apps/report-inbox/api", He = "workspaces", zn = "report-inbox:view", kr = "report-inbox:first-open", br = "report-inbox:kept", On = "report-inbox:group", Nn = "report-inbox:collapsed", In = [
  { value: "none", label: "None" },
  { value: "day", label: "Day" },
  { value: "crew", label: "Crew" },
  { value: "agent", label: "Agent" }
], yr = 6, Sn = [
  { kind: "html", label: "HTML pages" },
  { kind: "dashboard", label: "Dashboards" },
  { kind: "widget", label: "Widgets" }
], Vt = { read: [], archived: [], deleted: [], updated: [] }, vr = {
  kinds: ["html", "dashboard"],
  rules: [],
  series: {},
  known_agents: [],
  dismissed: [],
  auto_archive_days: 0,
  archive_superseded: !1,
  auto_folders: !0,
  local_artifacts: !0
}, Xt = 5e3, $n = { inbox: "Inbox", unread: "Unread", archived: "Archived", removed: "Removed", hidden: "Hidden" }, Qt = { agent: "Agent", title: "Title", crew: "Crew", kind: "Type" }, Cn = [222, 142, 24, 280, 340, 190, 45, 0];
function Ce(r) {
  try {
    const d = JSON.parse(localStorage.getItem(r) || "[]");
    return Array.isArray(d) ? d.filter((l) => typeof l == "string") : [];
  } catch {
    return [];
  }
}
function Nr(r, d) {
  try {
    localStorage.setItem(r, JSON.stringify(d.slice(-500)));
  } catch {
  }
}
function Zt(r) {
  const d = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), l = Ce(kr);
  l.some((f) => f.startsWith(`${d}
`)) || Nr(kr, [...l, `${d}
${J(r)}`]);
}
function Ln(r) {
  if (!r) return "Earlier";
  const d = /* @__PURE__ */ new Date(), l = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), f = Math.round((l(d) - l(r)) / 864e5);
  return f === 0 ? "Today" : f === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === d.getFullYear() ? void 0 : "numeric"
  });
}
function Sr(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function wr(r, d) {
  const l = Math.floor((d - r) / 6e4);
  return l < 1 ? "just now" : l < 60 ? `${l} min ago` : `at ${Sr(new Date(r))}`;
}
function ei(r) {
  if (!r) return "";
  const d = Ln(r);
  return d === "Today" ? Sr(r) : d === "Yesterday" ? d : r.toLocaleDateString(void 0, { month: "short", day: "numeric" });
}
function Fn() {
  try {
    return localStorage.getItem(zn) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function ri() {
  try {
    const r = In.find((d) => d.value === localStorage.getItem(On));
    if (r) return r.value;
  } catch {
  }
  return Fn() === "digest" ? "day" : "none";
}
function An(r) {
  var d;
  (d = document.querySelector(`[data-report-key="${window.CSS.escape(r)}"]`)) == null || d.focus();
}
function ni(r) {
  return r instanceof HTMLElement && !!r.closest('input, textarea, select, [contenteditable="true"]');
}
function ti({ report: r, hue: d }) {
  const l = r.source === "remote" && !r.onThisCrew;
  return /* @__PURE__ */ t(
    "span",
    {
      className: `ri-crew${l ? " remote" : ""}`,
      style: l ? { "--ri-crew-hue": d ?? En(r.sourceName) } : void 0,
      title: l ? `From the ${r.sourceName} crew` : "From this crew",
      children: r.sourceName
    }
  );
}
const ii = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
function ai(r) {
  const [d, l] = u(null);
  return M(() => {
    if (!r) return;
    const f = () => l(r.getBoundingClientRect());
    f();
    const h = new ResizeObserver(f);
    return h.observe(r), window.addEventListener("resize", f), () => {
      h.disconnect(), window.removeEventListener("resize", f);
    };
  }, [r]), d ? { top: d.top, left: d.left, width: d.width, height: d.height } : { inset: 0 };
}
function si({ root: r, notice: d, onClose: l, children: f }) {
  const h = G(null), k = G(null), v = ai(r);
  return M(() => {
    var C;
    (C = k.current) == null || C.focus();
  }, []), /* @__PURE__ */ t("div", { className: "ri-modal-layer", style: v, children: /* @__PURE__ */ s("div", { ref: h, className: "ri-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ri-settings-title", onKeyDown: (C) => {
    if (C.key === "Escape") {
      C.preventDefault(), l();
      return;
    }
    if (C.key !== "Tab" || !h.current) return;
    const N = Array.from(h.current.querySelectorAll(ii)).filter((O) => O.offsetParent !== null);
    if (N.length === 0) return;
    const de = N[0], V = N[N.length - 1], he = document.activeElement;
    C.shiftKey && (he === de || he === k.current) ? (C.preventDefault(), V.focus()) : !C.shiftKey && he === V && (C.preventDefault(), de.focus());
  }, children: [
    /* @__PURE__ */ s("div", { className: "ri-modal-head", children: [
      /* @__PURE__ */ t("h2", { id: "ri-settings-title", ref: k, tabIndex: -1, children: "Settings" }),
      /* @__PURE__ */ t("button", { className: "ri-button ri-modal-close", "aria-label": "Close settings", onClick: l, children: /* @__PURE__ */ t(zt, { size: 16, strokeWidth: 2, "aria-hidden": "true" }) })
    ] }),
    d,
    /* @__PURE__ */ t("div", { className: "ri-modal-body", children: f })
  ] }) });
}
function oi({ busy: r, label: d, onSync: l }) {
  const [f, h] = u(!1), k = r ? "Syncing…" : d;
  return /* @__PURE__ */ s("span", { className: "ri-tip-anchor", onMouseEnter: () => h(!0), onMouseLeave: () => h(!1), children: [
    /* @__PURE__ */ t(
      "button",
      {
        className: "ri-button ri-icon-button",
        "aria-label": k,
        "aria-busy": r,
        "aria-disabled": r,
        onClick: () => {
          r || l();
        },
        onFocus: () => h(!0),
        onBlur: () => h(!1),
        onKeyDown: (v) => {
          v.key === "Escape" && h(!1);
        },
        children: r ? /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }) : /* @__PURE__ */ t(Et, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
      }
    ),
    f && /* @__PURE__ */ t("span", { className: "ri-tip", "aria-hidden": "true", children: k })
  ] });
}
function di({ title: r, html: d }) {
  return /* @__PURE__ */ t(
    "iframe",
    {
      className: "ri-frame",
      title: r,
      sandbox: "",
      referrerPolicy: "no-referrer",
      srcDoc: d
    }
  );
}
function Tn({ report: r, onOpenInBrowser: d, hiddenNote: l }) {
  const f = _n(), [h, k] = u(""), [v, $] = u(""), C = r.source === "remote" ? `${Y}/remote-reports/${encodeURIComponent(r.remoteSource || "")}/${encodeURIComponent(r.remoteId || "")}` : `/api/artifacts/${encodeURIComponent(r.slug || r.key)}`;
  return M(() => {
    let N = !0;
    return k(""), $(""), f.get(C).then((de) => {
      N && k(de.content || de.html || "<p>This report is empty.</p>");
    }).catch(() => {
      N && $("Could not load this report.");
    }), () => {
      N = !1;
    };
  }, [f, C]), v && l ? /* @__PURE__ */ t("p", { className: "ri-muted ri-hidden-note", children: l }) : v ? /* @__PURE__ */ t("p", { className: "ri-error", children: v }) : h ? /* @__PURE__ */ s(ye, { children: [
    Jt(h) && /* @__PURE__ */ s("div", { className: "ri-notice", children: [
      /* @__PURE__ */ t("span", { children: "This report uses scripts, which can't run here, so parts of it may be missing." }),
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: d, children: "Open in browser" })
    ] }),
    /* @__PURE__ */ t(di, { title: r.name, html: h })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-frame ri-frame-loading", role: "status", children: [
    /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
    "Loading report…"
  ] });
}
function hi() {
  var fn;
  const r = _n(), [d, l] = u([]), [f, h] = u([]), [k, v] = u([]), [$, C] = u([]), [N, de] = u(null), [V, he] = u(!1), [O, me] = u([]), [X, Ae] = u(Vt), [E, $r] = u(Fn), [Te, Dn] = u(ri), [Cr, Mn] = u(() => new Set(Ce(Nn))), [Ye, Pn] = u(() => /* @__PURE__ */ new Set()), [g, Ar] = u("inbox"), [j, Tr] = u("all"), [ne, Rr] = u(""), [Z, Re] = u(""), [ve, _e] = u(""), [Ge, _r] = u(""), [ce, Er] = u(!1), [Un, Bn] = u(null), zr = G(null), Or = G(null), [Ir, jn] = u("local"), [Lr, Kn] = u("artifacts"), [Hn, Fr] = u(""), [Je, Dr] = u(""), [Ve, Wn] = u([]), [Xe, Mr] = u(!1), [qn, Pr] = u(!1), Ur = G(null), Br = G(null), [te, Yn] = u(!0), [Gn, jr] = u(!1), [Jn, Vn] = u(0), [Xn, Kr] = u(!1), [Qe, Hr] = u(null), [Ze, Qn] = u(() => Date.now()), [Zn, Wr] = u(""), [ee, er] = u(null), [Ee, we] = u(!1), [b, qr] = u(vr), [ge, ze] = u(""), [ke, et] = u(() => /* @__PURE__ */ new Set()), [Yr, P] = u(""), Oe = G(null), Ie = G(null), Gr = G(X);
  Gr.current = X;
  const Le = m((e) => {
    e ? (h((Array.isArray(e.reports) ? e.reports : []).map(Ut)), v(Array.isArray(e.errors) ? e.errors : []), C(Array.isArray(e.sources) ? e.sources : []), Wn(Array.isArray(e.auto_folders) ? e.auto_folders : []), de(typeof e.fetched_at == "number" ? e.fetched_at * 1e3 : null), he(!!e.refreshing)) : (v([{ feed: "Remote sources", error: "Could not load remote reports." }]), he(!1)), Vn((n) => n + 1);
  }, []), I = m(() => {
    const e = () => {
      const n = (async () => {
        jr(!0);
        const i = await r.get(`${Y}/prefs`).catch(() => null), a = { ...vr, ...i || {} }, c = a.local_artifacts === !1 ? [] : [
          `/api/artifacts?tag=${We}&snippet=1`,
          ...a.kinds.map((p) => `/api/artifacts?kind=${encodeURIComponent(p)}&snippet=1`)
        ], [o, x, w, q] = await Promise.all([
          Promise.all(c.map((p) => r.get(p).catch(() => null))),
          r.get(`${Y}/state`).catch(() => null),
          r.get(`${Y}/config`).catch(() => null),
          r.get(`${Y}/remote-reports`).catch(() => null)
        ]);
        if (i && qr(a), c.length === 0)
          l([]), Hr(Date.now());
        else if (o.some(Boolean)) {
          const p = /* @__PURE__ */ new Map();
          o.forEach((y) => (Array.isArray(y == null ? void 0 : y.artifacts) ? y.artifacts : []).forEach((R) => p.set(R.slug, R))), l(Array.from(p.values()).filter((y) => Sn.some((R) => R.kind === (y.kind || "html"))).map(Pt)), Hr(Date.now()), P("");
        } else
          P("Could not load local reports. Check that Report Inbox is enabled.");
        x && Ae(wn(x)), w && me(Array.isArray(w.feeds) ? w.feeds : []), Le(q), Yn(!1), jr(!1);
      })().finally(() => {
        Oe.current = null;
      });
      return Oe.current = n, n;
    };
    return Oe.current ? (Ie.current || (Ie.current = Oe.current.catch(() => {
    }).then(() => (Ie.current = null, e()))), Ie.current) : e();
  }, [r, Le]), fe = m(async (e) => {
    Kr(!0), Wr("Syncing…");
    const n = await r.request(`${Y}/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(e ? { id: e } : {})
    }).catch(() => null);
    n && Le(n), await I(), Kr(!1), Wr(n ? "Reports updated." : "");
  }, [r, Le, I]);
  M(() => {
    I();
  }, [I]), M(() => {
    const e = window.setInterval(() => {
      I();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [I]), M(() => {
    if (!V) return;
    const e = window.setTimeout(() => {
      I();
    }, 3e3);
    return () => window.clearTimeout(e);
  }, [I, V, Jn]), M(() => {
    const e = window.setInterval(() => Qn(Date.now()), 15e3);
    return () => window.clearInterval(e);
  }, []), M(() => {
    try {
      localStorage.setItem(zn, E);
    } catch {
    }
  }, [E]), M(() => {
    try {
      localStorage.setItem(On, Te);
    } catch {
    }
  }, [Te]), M(() => {
    if (!ee) return;
    const e = window.setTimeout(() => er(null), Xt);
    return () => window.clearTimeout(e);
  }, [ee]);
  const L = z(() => Bt([...d, ...f].sort(
    (e, n) => {
      var i, a;
      return (((i = oe(n)) == null ? void 0 : i.getTime()) || 0) - (((a = oe(e)) == null ? void 0 : a.getTime()) || 0);
    }
  )), [d, f]), A = z(() => new Set(X.read), [X.read]), Q = z(() => new Set(X.archived), [X.archived]), F = z(() => new Set(X.deleted), [X.deleted]), Jr = z(() => new Set(X.updated), [X.updated]), ie = z(() => {
    const e = /* @__PURE__ */ new Map();
    return L.filter((n) => !F.has(n.key)).forEach((n) => {
      const i = J(n);
      e.set(i, [...e.get(i) || [], n]);
    }), e;
  }, [L, F]), K = z(() => {
    const e = /* @__PURE__ */ new Map();
    return L.forEach((n) => {
      const i = vn(b.rules, n);
      i && e.set(n.key, `Hidden: ${gr(i)}`);
    }), ie.forEach((n, i) => {
      var c;
      const a = ((c = b.series[i]) == null ? void 0 : c.keep) || 0;
      a !== 0 && n.slice(a).forEach((o) => {
        e.has(o.key) || e.set(o.key, a === 1 ? "Older version: this series shows only the latest" : `Older version: this series shows the latest ${a}`);
      });
    }), e;
  }, [L, ie, b.rules, b.series]), H = z(() => L.filter((e) => !K.has(e.key)), [L, K]), rt = z(() => Array.from(new Set(H.map((e) => e.agent))).sort(), [H]), Fe = z(() => Array.from(new Set(H.map((e) => e.sourceName))).sort(), [H]), nt = m((e) => {
    const n = O.findIndex((i) => i.name === e);
    return n >= 0 ? Cn[n % Cn.length] : En(e);
  }, [O]), rr = (e) => /* @__PURE__ */ t(ti, { report: e, hue: nt(e.sourceName) }), re = z(() => {
    const e = ne.trim().toLowerCase();
    return (g === "hidden" ? L.filter((i) => K.has(i.key)) : g === "removed" ? L : H).filter((i) => {
      const a = F.has(i.key);
      if (g === "removed" ? !a : a) return !1;
      const c = Q.has(i.key);
      return g !== "removed" && g !== "hidden" && (g === "archived" ? !c : c) || g === "unread" && A.has(i.key) || j.startsWith("agent:") && i.agent !== j.slice(6) || j.startsWith("crew:") && i.sourceName !== j.slice(5) ? !1 : e ? `${i.name} ${i.description || ""} ${i.snippet || ""} ${i.agent} ${i.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [L, H, K, F, Q, A, g, j, ne]), tt = z(() => {
    const e = /* @__PURE__ */ new Map();
    return re.forEach((n) => e.set(J(n), (e.get(J(n)) || 0) + 1)), e;
  }, [re]), nr = z(() => {
    if (E !== "cards" || g === "hidden" || g === "removed") return re;
    const e = /* @__PURE__ */ new Map();
    re.forEach((i) => {
      const a = J(i);
      e.set(a, [...e.get(a) || [], i]);
    });
    const n = (i) => {
      var a;
      return (a = b.series[i]) != null && a.pinned ? 1 : 0;
    };
    return Array.from(e.entries()).sort(([i], [a]) => n(a) - n(i)).flatMap(([i, a]) => ke.has(i) ? a : a.slice(0, 1));
  }, [re, E, g, b.series, ke]), U = Te === "crew" && Fe.length < 2 ? "none" : Te, xe = m((e) => `${U}:${e}`, [U]), De = z(() => {
    const i = Ht(re, (o) => U === "day" ? Ln(oe(o)) : U === "crew" ? o.sourceName : U === "agent" ? o.agent : "", { first: U === "crew" ? "This crew" : void 0, bySeries: E === "cards" && g !== "hidden" && g !== "removed" }), a = new Map(i.flatMap((o) => o.items.map((x) => [x.key, o.key]))), c = /* @__PURE__ */ new Map();
    return nr.forEach((o) => {
      const x = a.get(o.key) ?? "";
      c.set(x, [...c.get(x) || [], o]);
    }), i.map((o) => {
      const x = c.get(o.key) || [], w = new Set(x.map(J)).size, q = U !== "none" && Cr.has(xe(o.key)), p = E === "cards" && U !== "none" && w > yr && !Ye.has(o.key), y = q ? [] : p ? Wt(x, yr) : x;
      return { ...o, cards: y, series: w, collapsed: q, limited: p };
    });
  }, [re, nr, U, E, g, Cr, xe, Ye]), W = z(() => De.flatMap((e) => e.cards), [De]), _ = L.find((e) => e.key === Z) || null, Me = H.filter((e) => !F.has(e.key)), Pe = Me.filter((e) => !Q.has(e.key) && !A.has(e.key)).length, Vr = L.filter((e) => F.has(e.key)).length, Ue = L.filter((e) => K.has(e.key) && !F.has(e.key)).length, it = Me.length > 0, at = ne.trim() !== "" || j !== "all" || g !== "inbox", ae = Array.from(new Set(k.map((e) => e.feed))), tr = g === "hidden" ? [] : re.filter((e) => !A.has(e.key)), ir = re.filter((e) => A.has(e.key));
  M(() => {
    document.title = Pe > 0 ? `(${Pe}) Report Inbox` : "Report Inbox";
  }, [Pe]);
  const S = m((e, n) => {
    er({ id: Date.now(), message: e, undo: n });
  }, []), B = m(async (e, n) => {
    if (n.length === 0) return !0;
    const i = Gr.current;
    Ae((a) => qt(a, e, n));
    try {
      const a = n.length === 1 ? { action: e, key: n[0] } : { action: `${e}_many`, keys: n }, c = await r.request(`${Y}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a)
      });
      return Ae(wn(c)), P(""), !0;
    } catch {
      return Ae(i), P("Could not save that change. Try again."), !1;
    }
  }, [r]), D = m(
    (e, n) => B(e, [n]),
    [B]
  ), T = m(async (e) => {
    try {
      const n = await r.request(`${Y}/prefs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e)
      }), i = { ...vr, ...n };
      return qr(i), i;
    } catch {
      return P("Could not save that setting. Try again."), null;
    }
  }, [r]), le = m(async (e, n) => {
    const i = await T({ action: "add_rule", type: e, value: n }), a = i == null ? void 0 : i.rules.find((c) => c.type === e && c.value === n);
    a && (Z && Re(""), S(`Hiding ${gr(a)}.`, () => void T({ action: "remove_rule", id: a.id })));
  }, [T, Z, S]), Be = m(async (e, n, i) => {
    const a = b.series[e] || { keep: 0, pinned: !1 };
    await T({ action: "set_series", key: e, ...n }) && S(i, () => void T({ action: "set_series", key: e, ...a }));
  }, [T, b.series, S]), ar = m((e) => {
    T({ action: "dismiss", value: e });
  }, [T]), Xr = z(() => {
    const e = new Set(b.dismissed), n = new Set(b.known_agents), i = H.filter((p) => !F.has(p.key)), a = /* @__PURE__ */ new Map();
    i.forEach((p) => a.set(p.agent, [...a.get(p.agent) || [], p]));
    const c = Array.from(a.entries()).filter(([p, y]) => !n.has(p) && !e.has(`agent:${p}`) && y.every((R) => !R.tagged)).map(([p, y]) => ({
      id: `agent:${p}`,
      text: `New agent: ${p} published ${y.length === 1 ? "a report" : `${y.length} reports`}. Keep showing its reports?`,
      actions: [
        { label: "Keep", run: () => void T({ action: "keep_agent", value: p }) },
        { label: "Hide", run: () => void le("agent", p) }
      ]
    })), o = Array.from(ie.entries()).map(([p, y]) => ({ key: p, items: y, skipped: y.filter((R) => Q.has(R.key) && !A.has(R.key)).length })).filter(({ key: p, items: y, skipped: R }) => R >= 3 && !e.has(`ignored:${p}`) && !K.has(y[0].key)).map(({ key: p, items: y, skipped: R }) => ({
      id: `ignored:${p}`,
      text: `You archived ${R} "${y[0].name}" reports without opening them. Hide this series?`,
      actions: [
        { label: "Hide", run: () => void le("title", qe(y[0].name)) },
        { label: "Keep showing", run: () => ar(`ignored:${p}`) }
      ]
    })), x = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), w = /* @__PURE__ */ new Map();
    Ce(kr).map((p) => p.split(`
`)).filter(([p, y]) => y && p >= x).forEach(([, p]) => w.set(p, (w.get(p) || 0) + 1));
    const q = Array.from(w.entries()).filter(([p, y]) => {
      var R;
      return y >= 3 && ie.has(p) && !((R = b.series[p]) != null && R.pinned) && !e.has(`pin:${p}`);
    }).map(([p]) => ({
      id: `pin:${p}`,
      text: `You often open "${ie.get(p)[0].name}" first. Pin it to the top?`,
      actions: [
        { label: "Pin", run: () => void Be(p, { pinned: !0 }, "Pinned to the top.") },
        { label: "Not now", run: () => ar(`pin:${p}`) }
      ]
    }));
    return [...c, ...o, ...q].slice(0, 3);
  }, [b, H, F, ie, Q, A, K, T, le, ar, Be]), Qr = G(/* @__PURE__ */ new Set());
  M(() => {
    if (te) return;
    const e = b.auto_archive_days;
    if (!e && !b.archive_superseded) return;
    const n = new Set(Ce(br)), i = Date.now() - e * 864e5, a = /* @__PURE__ */ new Set();
    e && H.forEach((o) => {
      var w;
      const x = (w = oe(o)) == null ? void 0 : w.getTime();
      x !== void 0 && x < i && A.has(o.key) && a.add(o.key);
    }), b.archive_superseded && ie.forEach((o) => o.slice(1).forEach((x) => a.add(x.key)));
    const c = Array.from(a).filter((o) => !Q.has(o) && !F.has(o) && !n.has(o) && !Qr.current.has(o));
    c.length !== 0 && (c.forEach((o) => Qr.current.add(o)), B("archive", c));
  }, [te, b.auto_archive_days, b.archive_superseded, H, ie, A, Q, F, B]);
  const pe = m((e) => {
    Zt(e), Re(e.key), A.has(e.key) || D("read", e.key);
  }, [A, D]), Ne = m(() => {
    const e = Z;
    Re(""), window.requestAnimationFrame(() => An(e));
  }, [Z]), sr = m((e) => {
    D(A.has(e.key) ? "unread" : "read", e.key);
  }, [A, D]), or = m((e) => {
    const n = !Q.has(e.key);
    n || Nr(br, [...Ce(br), e.key]), D(n ? "archive" : "unarchive", e.key), S(
      n ? `Archived "${e.name}".` : `Moved "${e.name}" to the inbox.`,
      () => void D(n ? "unarchive" : "archive", e.key)
    );
  }, [Q, S, D]), dr = m((e) => {
    Z === e && Re(""), ve === e && _e("");
  }, [ve, Z]), st = m(async (e) => {
    if (e.source === "remote")
      return dr(e.key), D("delete", e.key), S(`Removed "${e.name}" from this inbox.`, () => void D("restore", e.key)), !0;
    if (!window.confirm(`Delete "${e.name}" from Artifacts? This cannot be undone.`)) return !1;
    try {
      return await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await D("forget", e.key), dr(e.key), S(`Deleted "${e.name}".`), await I(), !0;
    } catch {
      return P("Could not delete this report. Try again."), !1;
    }
  }, [r, dr, I, S, D]), ot = m((e) => {
    D("restore", e.key), S(`Restored "${e.name}".`, () => void D("delete", e.key));
  }, [S, D]), ue = m((e, n) => {
    const i = W.findIndex((a) => a.key === e.key);
    return i < 0 ? null : W[i + n] || null;
  }, [W]), Zr = m((e) => {
    e ? pe(e) : Ne();
  }, [Ne, pe]), Se = m((e, n) => {
    const i = E === "cards" && Z === e.key, a = ue(e, 1) || ue(e, -1);
    Promise.resolve(n()).then((c) => {
      i && c !== !1 && Zr(a);
    });
  }, [Zr, ue, Z, E]), cr = m((e) => {
    const n = e.map((i) => i.key);
    B("read", n), S(`Marked ${n.length} ${n.length === 1 ? "report" : "reports"} read.`, () => void B("unread", n));
  }, [B, S]), dt = m(() => cr(tr), [cr, tr]), ct = m((e) => {
    const n = e.map((i) => i.key);
    B("archive", n), S(`Archived ${n.length} ${n.length === 1 ? "report" : "reports"}.`, () => void B("unarchive", n));
  }, [B, S]), lt = m((e) => {
    Mn((n) => {
      const i = new Set(n);
      return i.has(xe(e)) ? i.delete(xe(e)) : i.add(xe(e)), Nr(Nn, Array.from(i)), i;
    });
  }, [xe]), pt = m((e) => {
    Pn((n) => {
      const i = new Set(n);
      return i.has(e) ? i.delete(e) : i.add(e), i;
    });
  }, []), ut = m(() => {
    const e = ir.map((n) => n.key);
    B("archive", e), S(`Archived ${e.length} read ${e.length === 1 ? "report" : "reports"}.`, () => void B("unarchive", e));
  }, [B, S, ir]), ht = () => Dr(""), mt = m(() => {
    Pr(!0), window.requestAnimationFrame(() => {
      var e;
      return (e = Br.current) == null ? void 0 : e.focus();
    });
  }, []), lr = m(() => {
    Pr(!1), window.requestAnimationFrame(() => {
      var e;
      return (e = Ur.current) == null ? void 0 : e.focus();
    });
  }, []), se = z(() => {
    const e = O.find((o) => o.id === Ir && xr(o)), n = e ? e.id : He, i = e ? e.artifacts !== !1 : b.local_artifacts, a = [
      { value: "artifacts", label: i ? "Artifacts (already added)" : "Artifacts", disabled: i },
      ...Ve.filter((o) => o.source_id === n && !o.enabled).map((o) => ({ value: `ws:${o.key}`, label: `${o.agent} workspace` })),
      { value: "folder", label: "Folder…" }
    ], c = a.find((o) => o.value === Lr && !o.disabled) || a.find((o) => !o.disabled);
    return { crew: e, options: a, where: (c == null ? void 0 : c.value) || "folder", label: `${e ? e.name : "This crew"} · ${((c == null ? void 0 : c.label) || "").replace(/…$/, "")}` };
  }, [Ir, Lr, Ve, O, b.local_artifacts]), be = m((e) => r.request(`${Y}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(e)
  }), [r]), gt = m(async (e) => {
    e.preventDefault();
    const { crew: n, where: i } = se, a = Je.trim(), c = async (o) => {
      if (!await T(o)) throw new Error("could not save");
    };
    Mr(!0);
    try {
      if (i === "artifacts")
        n ? me((await be({ action: "set_feed_artifacts", id: n.id, enabled: !0 })).feeds) : await c({ action: "set_local_artifacts", enabled: !0 });
      else if (i.startsWith("ws:"))
        await c({ action: "set_folder", key: i.slice(3), enabled: !0 });
      else {
        const o = a.replace(/\/+$/, "").split("/").pop() || a;
        me((await be({ action: "add_folder", name: o.slice(0, 80), folder: a, host: (n == null ? void 0 : n.host) || "" })).feeds);
      }
      S(`Added ${i === "folder" ? `${n ? n.name : "This crew"} · ${a}` : se.label}.`), ht(), lr(), P(""), fe();
    } catch {
      P(i !== "folder" ? "Could not add that source back. Try again." : n ? 'Could not add that folder. Use a full path without spaces or "..".' : "Could not add that folder. Use a full path to a folder that exists on this computer, like ~/reports.");
    } finally {
      Mr(!1);
    }
  }, [se, T, lr, Je, be, fe, S]), pr = m(async (e, n, i, a) => {
    Fr(e);
    try {
      if (!await i()) throw new Error("could not save");
      S(`Removed ${n}.`, () => void a().then(() => I()).catch(() => P("Could not restore that source."))), await I();
    } catch {
      P("Could not remove that source. Try again.");
    } finally {
      Fr("");
    }
  }, [I, S]), en = m(async () => {
    const e = await r.get("/api/instances").catch(() => null);
    if (!e || !Array.isArray(e.instances)) return;
    const n = e.instances.filter((o) => (o.connection_method || "ssh") === "ssh" && o.ssh_host && !o.disabled && !o.via_instance_id).map((o) => ({ id: o.id, name: o.name || o.id, host: o.ssh_host })), i = O.filter((o) => xr(o) && o.instance);
    if (n.length === i.length && n.every((o) => i.some((x) => x.instance === o.id && x.name === o.name && x.host === o.host))) return;
    const c = await be({ action: "sync_crews", crews: n }).catch(() => null);
    c && (me(c.feeds), fe());
  }, [r, O, be, fe]), rn = G(en);
  rn.current = en, M(() => {
    te || rn.current();
  }, [te, ce]);
  const nn = m(async (e) => {
    const n = L.filter((c) => c.remoteSource === e.id && !F.has(c.key) && !K.has(c.key)).length, i = n > 0 ? ` Its ${n} ${n === 1 ? "report" : "reports"} will disappear from this inbox.` : "", a = e.folder ? " The files in the folder stay where they are." : "";
    if (window.confirm(`Remove "${e.name}"?${i}${a} You can add it again later.`))
      try {
        const c = await r.request(`${Y}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove_feed", id: e.id })
        });
        me(c.feeds), S(`Removed "${e.name}".`), await I();
      } catch {
        P("Could not remove that source. Try again.");
      }
  }, [r, F, K, I, L, S]), ft = m(() => {
    Rr(""), Tr("all"), Ar("inbox");
  }, []), je = m(async (e) => {
    const n = e.source === "remote" ? { source: "remote", source_id: e.remoteSource, id: e.remoteId } : { source: "local", id: e.slug || e.key };
    try {
      await r.request(`${Y}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(n)
      });
    } catch {
      P("Could not open this report in the browser.");
    }
  }, [r]), tn = m((e) => {
    Or.current = e.currentTarget, we(!1), Er(!0);
  }, []), xt = m(() => {
    Er(!1);
    const e = Or.current;
    window.requestAnimationFrame(() => {
      var n;
      return (n = e != null && e.isConnected ? e : zr.current) == null ? void 0 : n.focus();
    });
  }, []);
  M(() => {
    const e = (n) => {
      var c;
      if (ce || n.metaKey || n.ctrlKey || n.altKey || ni(n.target)) return;
      const i = E === "cards" && !!_, a = _ || W.find((o) => o.key === Ge) || null;
      if (n.key === "?")
        we((o) => !o);
      else if (n.key === "Escape")
        if (ge)
          ze(""), (c = document.querySelector(`[data-menu-for="${window.CSS.escape(ge)}"]`)) == null || c.focus();
        else if (Ee) we(!1);
        else if (i) Ne();
        else if (ve) _e("");
        else return;
      else if ((n.key === "j" || n.key === "k") && i && _) {
        const o = ue(_, n.key === "j" ? 1 : -1);
        o && pe(o);
      } else if (n.key === "j" || n.key === "k") {
        if (W.length === 0) return;
        const o = W.findIndex((w) => w.key === Ge), x = n.key === "j" ? Math.min(o + 1, W.length - 1) : Math.max(o - 1, 0);
        An(W[x].key);
      } else if (n.key === "e" && a && g !== "removed")
        Se(a, () => or(a));
      else if (n.key === "u" && a)
        sr(a);
      else
        return;
      n.preventDefault();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [Ne, g, Ge, ge, ue, pe, ve, W, _, Ee, ce, Se, or, sr, E]), M(() => {
    if (!ge) return;
    const e = (n) => {
      n.target instanceof Element && n.target.closest(".ri-menu-wrap") || ze("");
    };
    return document.addEventListener("mousedown", e), () => document.removeEventListener("mousedown", e);
  }, [ge]);
  const bt = (e) => {
    et((n) => {
      const i = new Set(n);
      return i.has(e) ? i.delete(e) : i.add(e), i;
    });
  }, yt = (e) => {
    const n = J(e), i = b.series[n] || { keep: 0, pinned: !1 }, a = [
      { label: `Hide reports from ${e.agent}`, run: () => void le("agent", e.agent) },
      { label: "Hide reports titled like this", run: () => void le("title", qe(e.name)) },
      ...e.source === "remote" && !e.onThisCrew ? [{ label: `Hide everything from ${e.sourceName}`, run: () => void le("crew", e.sourceName) }] : [],
      ...e.kind !== "html" ? [{ label: `Hide all ${e.kind}s`, run: () => void le("kind", e.kind) }] : []
    ], c = [
      {
        label: i.pinned ? "Unpin from the top" : "Pin to the top",
        run: () => void Be(n, { pinned: !i.pinned }, i.pinned ? "Unpinned." : "Pinned to the top.")
      },
      ...[[1, "Show only the latest"], [3, "Show the latest 3"], [0, "Show every version"]].map(([o, x]) => ({
        label: x,
        checked: i.keep === o,
        run: () => void Be(n, { keep: o }, `${x}.`)
      }))
    ];
    return { hide: a, series: c };
  }, an = (e) => {
    const n = ge === e.key, { hide: i, series: a } = n ? yt(e) : { hide: [], series: [] }, c = (o) => /* @__PURE__ */ t(
      "button",
      {
        "aria-pressed": o.checked,
        className: o.checked ? "checked" : "",
        onClick: () => {
          ze(""), o.run();
        },
        children: o.label
      },
      o.label
    );
    return /* @__PURE__ */ s("span", { className: "ri-menu-wrap", children: [
      /* @__PURE__ */ t(
        "button",
        {
          className: "ri-menu-button",
          "data-menu-for": e.key,
          "aria-expanded": n,
          "aria-label": `More actions for ${e.name}`,
          title: "Hide similar, pin, versions",
          onClick: () => ze(n ? "" : e.key),
          children: "⋯"
        }
      ),
      n && /* @__PURE__ */ s("span", { className: "ri-menu", children: [
        i.map(c),
        /* @__PURE__ */ t("span", { className: "ri-menu-label", children: "This series" }),
        a.map(c)
      ] })
    ] });
  }, sn = (e) => {
    const n = K.get(e.key);
    return n && e.source === "remote" && !e.onThisCrew ? `${n}. Hidden reports aren't copied from ${e.sourceName}. Turn the rule off under Hidden to read it here.` : void 0;
  }, on = (e) => F.has(e.key) ? /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void je(e), children: "Open in browser" }),
    /* @__PURE__ */ t("button", { className: "ri-button primary", onClick: () => Se(e, () => ot(e)), children: "Restore" })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void je(e), children: "Open in browser" }),
    /* @__PURE__ */ s("button", { className: "ri-button", onClick: () => sr(e), children: [
      "Mark ",
      A.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => Se(e, () => or(e)), children: Q.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ t("button", { className: "ri-button danger", onClick: () => Se(e, () => st(e)), children: e.source === "local" ? "Delete" : "Remove" }),
    an(e)
  ] }), dn = (e) => {
    if (U === "none") return null;
    const i = g !== "hidden" && g !== "removed" ? e.items.filter((c) => !A.has(c.key)) : [], a = g === "inbox" || g === "unread";
    return /* @__PURE__ */ s("div", { className: "ri-group-head", children: [
      /* @__PURE__ */ t("h2", { className: "ri-group-title", children: /* @__PURE__ */ s("button", { "aria-expanded": !e.collapsed, onClick: () => lt(e.key), children: [
        /* @__PURE__ */ t(_t, { className: "ri-group-chevron", size: 16, strokeWidth: 2, "aria-hidden": "true" }),
        e.key
      ] }) }),
      /* @__PURE__ */ s("span", { className: "ri-muted", children: [
        e.items.length,
        " ",
        e.items.length === 1 ? "report" : "reports",
        i.length > 0 && ` · ${i.length} unread`
      ] }),
      /* @__PURE__ */ s("span", { className: "ri-group-actions", children: [
        i.length > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-label": `Mark all read in ${e.key}`, onClick: () => cr(i), children: "Mark all read" }),
        a && /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-label": `Archive all in ${e.key}`, onClick: () => ct(e.items), children: "Archive all" })
      ] })
    ] });
  }, ur = Yr && /* @__PURE__ */ s("div", { className: "ri-banner", role: "alert", children: [
    /* @__PURE__ */ t("span", { children: Yr }),
    /* @__PURE__ */ t("button", { className: "ri-link", onClick: () => P(""), children: "Dismiss" })
  ] }), vt = ee && /* @__PURE__ */ s("div", { className: "ri-toast", children: [
    /* @__PURE__ */ t("span", { children: ee.message }),
    ee.undo && /* @__PURE__ */ t("button", { className: "ri-link", onClick: () => {
      var e;
      (e = ee.undo) == null || e.call(ee), er(null);
    }, children: "Undo" })
  ] }, ee.id), cn = /* @__PURE__ */ s(ye, { children: [
    /* @__PURE__ */ t("div", { className: "ri-sr-only", role: "status", "aria-live": "polite", children: Zn }),
    /* @__PURE__ */ t("div", { className: "ri-toast-region", role: "status", "aria-live": "polite", children: vt })
  ] });
  if (E === "cards" && _) {
    const e = ue(_, -1), n = ue(_, 1), i = W.findIndex((a) => a.key === _.key);
    return /* @__PURE__ */ s("div", { className: "ri-root ri-reader", children: [
      /* @__PURE__ */ t("style", { children: Rn }),
      /* @__PURE__ */ s("header", { className: "ri-reader-header", children: [
        /* @__PURE__ */ t("button", { className: "ri-button", onClick: Ne, children: "← Back to inbox" }),
        /* @__PURE__ */ s("div", { className: "ri-pager", role: "group", "aria-label": "Move between reports", children: [
          /* @__PURE__ */ t("button", { className: "ri-button", disabled: !e, onClick: () => e && pe(e), "aria-label": "Previous report", title: "Previous (k)", children: "‹" }),
          i >= 0 && /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            i + 1,
            " of ",
            W.length
          ] }),
          /* @__PURE__ */ t("button", { className: "ri-button", disabled: !n, onClick: () => n && pe(n), "aria-label": "Next report", title: "Next (j)", children: "›" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-reader-title", children: [
          /* @__PURE__ */ t("h1", { children: _.name }),
          /* @__PURE__ */ s("p", { className: "ri-muted ri-meta", children: [
            rr(_),
            " ",
            [_.agent, fr(_), (fn = oe(_)) == null ? void 0 : fn.toLocaleString()].filter(Boolean).join(" · ")
          ] })
        ] }),
        on(_)
      ] }),
      ur,
      /* @__PURE__ */ t("div", { className: "ri-reader-body", children: /* @__PURE__ */ t(Tn, { report: _, onOpenInBrowser: () => void je(_), hiddenNote: sn(_) }) }),
      cn
    ] });
  }
  const ln = Gn && Qe !== null ? "Updating…" : Qe !== null ? `Updated ${wr(Qe, Ze)}` : "", Ke = O.length === 0 ? "" : V ? "Syncing remote sources…" : N !== null ? `Remote synced ${wr(N, Ze)}` : "", wt = [
    ne.trim() && `"${ne.trim()}"`,
    g !== "inbox" && $n[g],
    j !== "all" && j.replace(/^(agent|crew):/, "")
  ].filter((e) => !!e).join(" · "), kt = (e) => {
    const n = $.find((a) => a.id === e);
    if (!(n != null && n.error)) return null;
    const i = O.find((a) => a.id === e);
    return /* @__PURE__ */ s("div", { className: "ri-src-error", children: [
      /* @__PURE__ */ s("span", { children: [
        kn(n.error, i),
        n.synced_at ? ` Showing the copy synced ${wr(n.synced_at * 1e3, Ze)}.` : ""
      ] }),
      /* @__PURE__ */ s("span", { className: "ri-src-error-actions", children: [
        e !== He && /* @__PURE__ */ t("button", { className: "ri-link-button", disabled: V || !!n.syncing, onClick: () => void fe(e), children: "Retry" }),
        /* @__PURE__ */ s("details", { children: [
          /* @__PURE__ */ t("summary", { children: "Details" }),
          /* @__PURE__ */ t("code", { children: n.error })
        ] })
      ] })
    ] });
  }, hr = O.filter(xr), Nt = (e) => e.replace(/^.*?(workspace-[^/]+\/reports)\/?$/, "$1"), pn = (e, n, i, a) => Ve.filter((c) => c.source_id === e && c.enabled).map((c) => {
    const o = `${c.agent} workspace`, x = (w) => () => T({ action: "set_folder", key: c.key, enabled: w });
    return {
      key: `ws:${c.key}`,
      crew: n,
      crewNote: i,
      location: o,
      path: Nt(c.path),
      statusId: a,
      remove: () => void pr(`ws:${c.key}`, `${n} · ${o}`, x(!1), x(!0))
    };
  }), mr = (e, n, i) => O.filter((a) => a.folder && (a.host || "") === e).map((a) => ({ key: a.id, crew: n, crewNote: i, location: "Folder", path: a.folder, statusId: a.id, remove: () => void nn(a) })), un = (e, n) => async () => (me((await be({ action: "set_feed_artifacts", id: e.id, enabled: n })).feeds), !0), hn = (e) => () => T({ action: "set_local_artifacts", enabled: e }), St = Array.from(new Set(O.filter((e) => e.folder && e.host && !hr.some((n) => n.host === e.host)).map((e) => e.host))), mn = [
    ...b.local_artifacts ? [{
      key: "artifacts:local",
      crew: "This crew",
      crewNote: "This computer",
      location: "Artifacts",
      path: "Artifact library",
      remove: () => void pr("artifacts:local", "This crew · Artifacts", hn(!1), hn(!0))
    }] : [],
    ...pn(He, "This crew", "This computer", He),
    ...mr("", "This crew", "This computer"),
    ...hr.flatMap((e) => [
      ...e.artifacts !== !1 ? [{
        key: `artifacts:${e.id}`,
        crew: e.name,
        crewNote: e.host || "",
        location: "Artifacts",
        path: e.path || "Found automatically",
        statusId: e.id,
        remove: () => void pr(`artifacts:${e.id}`, `${e.name} · Artifacts`, un(e, !1), un(e, !0))
      }] : [],
      ...pn(e.id, e.name, e.host || "", e.id),
      ...mr(e.host || "", e.name, e.host || "")
    ]),
    ...St.flatMap((e) => mr(e, e, "SSH host")),
    ...O.filter((e) => e.url).map((e) => ({
      key: e.id,
      crew: e.name,
      crewNote: "URL feed",
      location: "Feed",
      path: e.url,
      statusId: e.id,
      remove: () => void nn(e)
    }))
  ], gn = /* @__PURE__ */ new Set(), $t = (e) => O.find((n) => n.id === e.id || n.name === e.feed), Ct = Vr > 0 || g === "removed" ? ["inbox", "unread", "archived", "hidden", "removed"] : ["inbox", "unread", "archived", "hidden"];
  return /* @__PURE__ */ s("div", { className: "ri-root", ref: Bn, children: [
    /* @__PURE__ */ t("style", { children: Rn }),
    /* @__PURE__ */ s("header", { className: "ri-header", children: [
      /* @__PURE__ */ s("div", { children: [
        /* @__PURE__ */ t("h1", { children: "Report Inbox" }),
        /* @__PURE__ */ s("p", { className: "ri-status", children: [
          /* @__PURE__ */ s("span", { children: [
            Me.length,
            " ",
            Me.length === 1 ? "report" : "reports"
          ] }),
          ln && /* @__PURE__ */ s("span", { children: [
            " · ",
            ln
          ] }),
          Ke && !V && /* @__PURE__ */ s("span", { children: [
            " · ",
            Ke
          ] }),
          Ke && V && /* @__PURE__ */ s("span", { className: "ri-syncing", children: [
            /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
            Ke
          ] })
        ] })
      ] }),
      /* @__PURE__ */ s("div", { className: "ri-header-actions", children: [
        /* @__PURE__ */ s("div", { className: "ri-switch", role: "group", "aria-label": "Report layout", children: [
          /* @__PURE__ */ t("button", { className: E === "cards" ? "active" : "", "aria-pressed": E === "cards", onClick: () => $r("cards"), children: "Cards" }),
          /* @__PURE__ */ t("button", { className: E === "digest" ? "active" : "", "aria-pressed": E === "digest", onClick: () => $r("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ s("label", { className: "ri-group-by", children: [
          "Group by",
          /* @__PURE__ */ t("select", { className: "ri-select", value: U, onChange: (e) => Dn(e.target.value), children: In.filter((e) => e.value !== "crew" || Fe.length > 1).map((e) => /* @__PURE__ */ t("option", { value: e.value, children: e.label }, e.value)) })
        ] }),
        /* @__PURE__ */ s(
          "button",
          {
            ref: zr,
            className: "ri-button",
            "aria-haspopup": "dialog",
            "aria-expanded": ce,
            "aria-label": ae.length > 0 ? `Settings, ${ae.length} ${ae.length === 1 ? "source" : "sources"} with errors` : "Settings",
            onClick: tn,
            children: [
              /* @__PURE__ */ t(At, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
              "Settings",
              ae.length > 0 && /* @__PURE__ */ t("span", { className: "ri-badge", "aria-hidden": "true", children: ae.length })
            ]
          }
        ),
        /* @__PURE__ */ t(
          oi,
          {
            busy: Xn || V,
            label: O.length > 0 ? "Sync now" : "Refresh",
            onSync: () => void fe()
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ s("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ t(
        "input",
        {
          className: "ri-search",
          value: ne,
          onChange: (e) => Rr(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ t("div", { className: "ri-filters", role: "group", "aria-label": "Filter reports", children: Ct.map((e) => /* @__PURE__ */ t("button", { className: g === e ? "active" : "", "aria-pressed": g === e, onClick: () => Ar(e), children: e === "unread" ? `Unread (${Pe})` : e === "removed" ? `Removed (${Vr})` : e === "hidden" && Ue > 0 ? `Hidden (${Ue})` : $n[e] }, e)) }),
      /* @__PURE__ */ s("div", { className: "ri-bulk", children: [
        g !== "removed" && tr.length > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: dt, children: "Mark all read" }),
        g === "inbox" && ir.length > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: ut, children: "Archive read" })
      ] }),
      /* @__PURE__ */ s("select", { className: "ri-select", value: j, onChange: (e) => Tr(e.target.value), "aria-label": "Show reports from", children: [
        /* @__PURE__ */ t("option", { value: "all", children: "From anyone" }),
        Fe.length > 1 && /* @__PURE__ */ t("optgroup", { label: "Crews", children: Fe.map((e) => /* @__PURE__ */ t("option", { value: `crew:${e}`, children: e }, e)) }),
        /* @__PURE__ */ t("optgroup", { label: "Agents", children: rt.map((e) => /* @__PURE__ */ t("option", { value: `agent:${e}`, children: e }, e)) })
      ] })
    ] }),
    ce && /* @__PURE__ */ t(si, { root: Un, notice: ur, onClose: xt, children: /* @__PURE__ */ s("section", { className: "ri-sources", children: [
      /* @__PURE__ */ t("h3", { className: "ri-sources-heading", id: "ri-sources-title", children: "Sources" }),
      te ? /* @__PURE__ */ s("p", { className: "ri-muted ri-syncing", children: [
        /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
        " Loading sources…"
      ] }) : mn.length === 0 ? /* @__PURE__ */ t("p", { className: "ri-muted ri-src-empty", children: "No sources. Add one to start collecting reports." }) : /* @__PURE__ */ s("div", { className: "ri-src-list", children: [
        /* @__PURE__ */ s("div", { className: "ri-src-row ri-src-head", "aria-hidden": "true", children: [
          /* @__PURE__ */ t("span", { children: "Crew" }),
          /* @__PURE__ */ t("span", { children: "Location" }),
          /* @__PURE__ */ t("span", {})
        ] }),
        /* @__PURE__ */ t("ul", { "aria-labelledby": "ri-sources-title", children: mn.map((e) => {
          var c;
          const n = e.statusId, i = !!n && !gn.has(n);
          n && gn.add(n);
          const a = !!(n && ((c = $.find((o) => o.id === n)) != null && c.syncing));
          return /* @__PURE__ */ s("li", { className: "ri-src-row", children: [
            /* @__PURE__ */ s("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ t("span", { className: "ri-src-main", title: e.crew, children: e.crew }),
              /* @__PURE__ */ t("span", { className: "ri-src-sub", title: e.crewNote, children: e.crewNote })
            ] }),
            /* @__PURE__ */ s("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ s("span", { className: "ri-src-main", children: [
                e.location,
                a && /* @__PURE__ */ s("span", { className: "ri-src-syncing", children: [
                  /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
                  " Syncing…"
                ] })
              ] }),
              e.path && /* @__PURE__ */ t("span", { className: "ri-src-sub", title: e.path, children: e.path })
            ] }),
            /* @__PURE__ */ t(
              "button",
              {
                className: "ri-icon-ghost",
                "aria-label": `Remove ${e.crew} · ${e.location}`,
                title: "Remove",
                disabled: Hn === e.key,
                onClick: e.remove,
                children: /* @__PURE__ */ t(Tt, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
              }
            ),
            i && kt(n)
          ] }, e.key);
        }) })
      ] }),
      qn ? /* @__PURE__ */ s("form", { className: "ri-feed-form", id: "ri-add-source-form", onSubmit: gt, "aria-labelledby": "ri-add-source", children: [
        /* @__PURE__ */ s("div", { className: "ri-feed-form-head", children: [
          /* @__PURE__ */ t("strong", { id: "ri-add-source", children: "Add source" }),
          /* @__PURE__ */ t("button", { type: "button", className: "ri-button", onClick: lr, children: "Cancel" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ t("label", { htmlFor: "ri-add-crew", children: "Crew" }),
          /* @__PURE__ */ s("select", { id: "ri-add-crew", ref: Br, value: se.crew ? se.crew.id : "local", onChange: (e) => jn(e.target.value), children: [
            /* @__PURE__ */ t("option", { value: "local", children: "This crew" }),
            hr.map((e) => /* @__PURE__ */ t("option", { value: e.id, children: e.name }, e.id))
          ] })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ t("label", { htmlFor: "ri-add-where", children: "Location" }),
          /* @__PURE__ */ t("select", { id: "ri-add-where", value: se.where, onChange: (e) => Kn(e.target.value), children: se.options.map((e) => /* @__PURE__ */ t("option", { value: e.value, disabled: e.disabled, children: e.label }, e.value)) })
        ] }),
        se.where === "folder" && /* @__PURE__ */ s("label", { className: "ri-field", children: [
          /* @__PURE__ */ t("span", { children: "Folder path" }),
          /* @__PURE__ */ t(
            "input",
            {
              value: Je,
              onChange: (e) => Dr(e.target.value),
              placeholder: "~/reports",
              "aria-describedby": "ri-folder-help",
              autoComplete: "off",
              spellCheck: !1,
              required: !0
            }
          ),
          /* @__PURE__ */ s("small", { id: "ri-folder-help", children: [
            "Its ",
            /* @__PURE__ */ t("code", { children: ".html" }),
            " files show as reports."
          ] })
        ] }),
        /* @__PURE__ */ t("div", { className: "ri-feed-form-wide ri-feed-form-submit", children: /* @__PURE__ */ t("button", { className: "ri-button primary", type: "submit", disabled: Xe, "aria-busy": Xe, children: Xe ? "Adding…" : "Add" }) })
      ] }) : /* @__PURE__ */ s(
        "button",
        {
          ref: Ur,
          className: "ri-add-ghost",
          "aria-expanded": !1,
          onClick: mt,
          children: [
            /* @__PURE__ */ t(Rt, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
            "Add source"
          ]
        }
      ),
      /* @__PURE__ */ t("h3", { className: "ri-sources-heading", children: "Auto-archive" }),
      /* @__PURE__ */ s("div", { className: "ri-auto-archive", children: [
        /* @__PURE__ */ s("label", { children: [
          "Archive read reports older than",
          /* @__PURE__ */ s(
            "select",
            {
              className: "ri-select",
              value: b.auto_archive_days,
              onChange: (e) => void T({ action: "set_auto_archive", days: Number(e.target.value) }),
              children: [
                /* @__PURE__ */ t("option", { value: 0, children: "Never" }),
                /* @__PURE__ */ t("option", { value: 1, children: "1 day" }),
                /* @__PURE__ */ t("option", { value: 3, children: "3 days" }),
                /* @__PURE__ */ t("option", { value: 7, children: "7 days" }),
                /* @__PURE__ */ t("option", { value: 30, children: "30 days" })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ s("label", { className: "ri-check-row", children: [
          /* @__PURE__ */ t(
            "input",
            {
              type: "checkbox",
              checked: b.archive_superseded,
              onChange: (e) => void T({ action: "set_auto_archive", superseded: e.target.checked })
            }
          ),
          "Archive older reports in a series, including unread reports"
        ] }),
        /* @__PURE__ */ t("p", { className: "ri-helper", children: "Runs while Report Inbox is open. Manually unarchived reports stay." })
      ] })
    ] }) }),
    !ce && ur,
    ae.length > 0 && !ce && /* @__PURE__ */ s("div", { className: "ri-banner warning", children: [
      /* @__PURE__ */ t("span", { children: k.length === 1 ? /* @__PURE__ */ s(ye, { children: [
        /* @__PURE__ */ s("strong", { children: [
          k[0].feed,
          ":"
        ] }),
        " ",
        kn(k[0].error, $t(k[0])),
        " Its reports may be out of date."
      ] }) : /* @__PURE__ */ s(ye, { children: [
        ae.length,
        " remote sources couldn't sync (",
        ae.join(", "),
        "). Their reports may be out of date."
      ] }) }),
      /* @__PURE__ */ t("button", { className: "ri-link", onClick: tn, children: "View sources" })
    ] }),
    g === "hidden" && /* @__PURE__ */ s("section", { className: "ri-panel", "aria-labelledby": "ri-hidden-title", children: [
      /* @__PURE__ */ s("div", { className: "ri-panel-head", children: [
        /* @__PURE__ */ t("strong", { id: "ri-hidden-title", children: "What's hidden" }),
        /* @__PURE__ */ s("span", { className: "ri-muted", children: [
          Ue,
          " ",
          Ue === 1 ? "report" : "reports",
          " hidden"
        ] })
      ] }),
      b.rules.length === 0 ? /* @__PURE__ */ t("p", { className: "ri-muted", children: "No hide rules yet. Use the ⋯ menu on a report to hide similar ones." }) : /* @__PURE__ */ t("ul", { className: "ri-rules", children: b.rules.map((e) => {
        const n = L.filter((i) => vn([{ ...e, enabled: !0 }], i)).length;
        return /* @__PURE__ */ s("li", { children: [
          /* @__PURE__ */ s("label", { children: [
            /* @__PURE__ */ t(
              "input",
              {
                type: "checkbox",
                checked: e.enabled,
                onChange: (i) => void T({ action: "toggle_rule", id: e.id, enabled: i.target.checked })
              }
            ),
            /* @__PURE__ */ t("span", { className: "ri-rule-type", children: Qt[e.type] }),
            Lt(gr(e))
          ] }),
          /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            n,
            " ",
            n === 1 ? "report" : "reports"
          ] }),
          /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: () => void T({ action: "remove_rule", id: e.id }), children: "Delete rule" })
        ] }, e.id);
      }) }),
      /* @__PURE__ */ s("fieldset", { className: "ri-kinds", children: [
        /* @__PURE__ */ t("legend", { children: "Show these artifact types" }),
        Sn.map((e) => /* @__PURE__ */ s("label", { children: [
          /* @__PURE__ */ t(
            "input",
            {
              type: "checkbox",
              checked: b.kinds.includes(e.kind),
              onChange: (n) => {
                const i = n.target.checked ? [...b.kinds, e.kind] : b.kinds.filter((a) => a !== e.kind);
                T({ action: "set_kinds", kinds: i }).then(() => I());
              }
            }
          ),
          e.label
        ] }, e.kind)),
        /* @__PURE__ */ s("p", { className: "ri-muted", children: [
          "Reports tagged ",
          We,
          " always show, whatever their type."
        ] })
      ] })
    ] }),
    !te && Xr.length > 0 && (g === "inbox" || g === "unread") && /* @__PURE__ */ t("section", { className: "ri-suggestions", "aria-label": "Suggestions", children: Xr.map((e) => /* @__PURE__ */ s("div", { className: "ri-suggestion", children: [
      /* @__PURE__ */ t("span", { children: e.text }),
      /* @__PURE__ */ t("span", { className: "ri-suggestion-actions", children: e.actions.map((n, i) => /* @__PURE__ */ t("button", { className: i === 0 ? "ri-button primary" : "ri-button", onClick: n.run, children: n.label }, n.label)) })
    ] }, e.id)) }),
    te ? /* @__PURE__ */ t("div", { className: "ri-empty", children: "Loading reports…" }) : nr.length === 0 ? g === "hidden" && !ne.trim() && j === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "Nothing hidden" }),
      /* @__PURE__ */ t("p", { children: "Reports you hide with a rule show up here." })
    ] }) : g === "removed" && !ne.trim() && j === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "Nothing removed" }),
      /* @__PURE__ */ t("p", { children: "Remote reports you remove show up here, so you can restore them." })
    ] }) : it ? at ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "No reports match" }),
      /* @__PURE__ */ s("p", { children: [
        "Nothing matches ",
        wt,
        "."
      ] }),
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: ft, children: "Clear filters" })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "You're all caught up" }),
      /* @__PURE__ */ t("p", { children: "Every report is archived. Find them under Archived." })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "No reports yet" }),
      /* @__PURE__ */ t("p", { children: "Any HTML an agent saves to Artifacts shows up here." })
    ] }) : E === "cards" ? /* @__PURE__ */ t("div", { className: "ri-cards-layout", children: De.map((e) => /* @__PURE__ */ s("section", { className: "ri-group", "aria-label": U === "none" ? void 0 : e.key, children: [
      dn(e),
      e.cards.length > 0 && /* @__PURE__ */ t("div", { className: "ri-grid", children: e.cards.map((n, i) => {
        var R, xn;
        const a = A.has(n.key), c = !a && Jr.has(n.key), o = fr(n), x = n.description || n.snippet, w = J(n), q = i === 0 || J(e.cards[i - 1]) !== w, p = q && g !== "hidden" && g !== "removed" ? (tt.get(w) || 1) - 1 : 0, y = K.get(n.key);
        return /* @__PURE__ */ s("article", { className: `ri-card${!q && ke.has(w) ? " earlier" : ""}`, children: [
          /* @__PURE__ */ s("span", { className: "ri-card-top", children: [
            rr(n),
            /* @__PURE__ */ t("span", { className: "ri-card-agent", children: [n.agent, o].filter(Boolean).join(" · ") }),
            /* @__PURE__ */ t("span", { className: "ri-card-when", children: ei(oe(n)) }),
            !F.has(n.key) && an(n)
          ] }),
          /* @__PURE__ */ s(
            "button",
            {
              className: `ri-card-open${a ? "" : " unread"}`,
              "data-report-key": n.key,
              onFocus: () => _r(n.key),
              onClick: () => pe(n),
              children: [
                !a && /* @__PURE__ */ s(ye, { children: [
                  /* @__PURE__ */ t("span", { className: "ri-dot", "aria-hidden": "true" }),
                  /* @__PURE__ */ t("span", { className: "ri-sr-only", children: "Unread: " })
                ] }),
                Kt(n.name),
                c && /* @__PURE__ */ t("span", { className: "ri-updated", children: "Updated" })
              ]
            }
          ),
          y ? /* @__PURE__ */ t("span", { className: "ri-card-reason", children: y }) : x && /* @__PURE__ */ t("span", { className: "ri-card-summary", children: x }),
          (p > 0 || q && ((R = b.series[w]) == null ? void 0 : R.pinned)) && /* @__PURE__ */ s("span", { className: "ri-card-foot", children: [
            p > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-expanded": ke.has(w), onClick: () => bt(w), children: ke.has(w) ? "Hide earlier" : `${p} earlier` }),
            q && ((xn = b.series[w]) == null ? void 0 : xn.pinned) && /* @__PURE__ */ t("span", { className: "ri-pinned", children: "Pinned" })
          ] })
        ] }, n.key);
      }) }),
      !e.collapsed && (e.limited || Ye.has(e.key) && e.series > yr) && /* @__PURE__ */ t("button", { className: "ri-link-button ri-group-more", onClick: () => pt(e.key), children: e.limited ? `Show all ${e.series}` : "Show fewer" })
    ] }, e.key)) }) : /* @__PURE__ */ t("main", { className: "ri-digest", children: De.map((e) => /* @__PURE__ */ s("section", { className: "ri-group", "aria-label": U === "none" ? void 0 : e.key, children: [
      dn(e),
      e.cards.map((n) => {
        const i = ve === n.key;
        return /* @__PURE__ */ s(
          "details",
          {
            className: "ri-digest-item",
            open: i,
            onToggle: (a) => {
              a.currentTarget.open ? (_e(n.key), A.has(n.key) || D("read", n.key)) : i && _e("");
            },
            children: [
              /* @__PURE__ */ t("summary", { "data-report-key": n.key, onFocus: () => _r(n.key), children: /* @__PURE__ */ s("span", { children: [
                /* @__PURE__ */ s("span", { className: "ri-digest-title", children: [
                  !A.has(n.key) && /* @__PURE__ */ s(ye, { children: [
                    /* @__PURE__ */ t("span", { className: "ri-dot", "aria-hidden": "true" }),
                    /* @__PURE__ */ t("span", { className: "ri-sr-only", children: "Unread: " })
                  ] }),
                  n.name,
                  !A.has(n.key) && Jr.has(n.key) && /* @__PURE__ */ t("span", { className: "ri-updated", children: "Updated" })
                ] }),
                /* @__PURE__ */ s("span", { className: "ri-muted ri-meta", children: [
                  rr(n),
                  " ",
                  [n.agent, fr(n), Sr(oe(n))].filter(Boolean).join(" · ")
                ] }),
                (n.description || n.snippet) && /* @__PURE__ */ t("span", { className: "ri-digest-summary", children: n.description || n.snippet })
              ] }) }),
              /* @__PURE__ */ s("div", { className: "ri-digest-body", children: [
                on(n),
                i && /* @__PURE__ */ t(Tn, { report: n, onOpenInBrowser: () => void je(n), hiddenNote: sn(n) })
              ] })
            ]
          },
          n.key
        );
      })
    ] }, e.key)) }),
    !te && /* @__PURE__ */ t("p", { className: "ri-hint", children: /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-expanded": Ee, onClick: () => we((e) => !e), children: "Keyboard shortcuts" }) }),
    Ee && /* @__PURE__ */ s("div", { className: "ri-shortcuts", role: "region", "aria-label": "Keyboard shortcuts", children: [
      /* @__PURE__ */ t("strong", { children: "Keyboard shortcuts" }),
      /* @__PURE__ */ s("dl", { children: [
        /* @__PURE__ */ s("dt", { children: [
          /* @__PURE__ */ t("kbd", { children: "j" }),
          " ",
          /* @__PURE__ */ t("kbd", { children: "k" })
        ] }),
        /* @__PURE__ */ t("dd", { children: "Next / previous report" }),
        /* @__PURE__ */ t("dt", { children: /* @__PURE__ */ t("kbd", { children: "Enter" }) }),
        /* @__PURE__ */ t("dd", { children: "Open" }),
        /* @__PURE__ */ t("dt", { children: /* @__PURE__ */ t("kbd", { children: "e" }) }),
        /* @__PURE__ */ t("dd", { children: "Archive" }),
        /* @__PURE__ */ t("dt", { children: /* @__PURE__ */ t("kbd", { children: "u" }) }),
        /* @__PURE__ */ t("dd", { children: "Mark read / unread" }),
        /* @__PURE__ */ t("dt", { children: /* @__PURE__ */ t("kbd", { children: "Esc" }) }),
        /* @__PURE__ */ t("dd", { children: "Back" }),
        /* @__PURE__ */ t("dt", { children: /* @__PURE__ */ t("kbd", { children: "?" }) }),
        /* @__PURE__ */ t("dd", { children: "Show or hide this list" })
      ] }),
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => we(!1), children: "Close" })
    ] }),
    cn
  ] });
}
const Rn = `
.ri-root { --ri-accent: var(--accent, #4f46e5); height:100%; min-height:0; overflow:auto; background:var(--bg); color:var(--text); font:14px/1.5 var(--font-body, system-ui, sans-serif); }
.ri-root :focus-visible { outline:2px solid var(--ri-accent); outline-offset:2px; }
.ri-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:22px 28px 16px; border-bottom:1px solid var(--border); }
.ri-header h1 { margin:0; font-size:23px; letter-spacing:-.02em; }
.ri-header p { margin:3px 0 0; color:var(--muted); font-size:12px; }
.ri-status { display:flex; flex-wrap:wrap; align-items:center; column-gap:4px; }
.ri-syncing { display:inline-flex; align-items:center; gap:6px; margin-left:6px; color:var(--ri-accent); }
.ri-spinner { display:inline-block; width:11px; height:11px; border:2px solid currentColor; border-right-color:transparent; border-radius:50%; animation:ri-spin .8s linear infinite; flex:none; }
@keyframes ri-spin { to { transform:rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .ri-spinner { animation-duration:2.4s; } .ri-toast { animation:none; } }
.ri-header-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.ri-switch { display:flex; padding:3px; border:1px solid var(--border); border-radius:9px; background:var(--card); }
.ri-switch button { border:0; background:transparent; color:var(--muted); padding:6px 13px; border-radius:6px; cursor:pointer; }
.ri-switch button.active { background:var(--bg); color:var(--text); box-shadow:0 1px 3px color-mix(in srgb, var(--text) 12%, transparent); }
.ri-button { display:inline-flex; align-items:center; justify-content:center; gap:7px; border:1px solid var(--border); background:var(--card); color:var(--text); border-radius:8px; padding:7px 11px; cursor:pointer; font:inherit; }
.ri-button:hover:not(:disabled) { border-color:var(--ri-accent); }
.ri-button:disabled { opacity:.6; cursor:not-allowed; }
.ri-button[aria-busy="true"] { cursor:progress; }
.ri-button.primary { background:var(--ri-accent); border-color:var(--ri-accent); color:var(--bg); }
.ri-button.danger { color:var(--danger); }
.ri-icon-button { width:40px; height:37px; padding:0; }
.ri-modal-layer { position:fixed; z-index:9; display:grid; place-items:center; background:rgb(0 0 0 / .35); }
.ri-modal { display:flex; flex-direction:column; width:min(760px, calc(100% - 32px)); max-height:85%; overflow:hidden; border:1px solid var(--border); border-radius:12px; background:var(--card); box-shadow:0 8px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-modal-head { display:flex; align-items:center; justify-content:space-between; gap:12px; flex:none; height:56px; padding:0 16px; border-bottom:1px solid var(--border); }
.ri-modal-head h2 { margin:0; font-size:18px; font-weight:600; }
.ri-root .ri-modal-head h2:focus { outline:none; }
.ri-modal-close { width:36px; height:36px; padding:0; }
.ri-modal .ri-banner { flex:none; margin:12px 16px 0; }
.ri-modal-body { flex:1 1 auto; min-height:0; overflow:auto; padding:16px; container-type:inline-size; }
.ri-modal .ri-sources { margin:0; padding:0; border:0; border-radius:0; background:none; }
@container (max-width:680px) { .ri-modal .ri-feed-form { grid-template-columns:1fr; } }
.ri-button[aria-disabled="true"] { opacity:.6; cursor:progress; }
.ri-button[aria-disabled="true"]:hover { border-color:var(--border); }
.ri-tip-anchor { position:relative; display:inline-flex; }
.ri-tip { position:absolute; top:calc(100% + 6px); right:0; z-index:5; white-space:nowrap; padding:4px 8px; border-radius:6px; background:var(--text); color:var(--bg); font-size:12px; line-height:1.4; pointer-events:none; }
.ri-badge { display:inline-grid; place-items:center; min-width:17px; height:17px; padding:0 5px; border-radius:99px; background:var(--danger); color:var(--bg); font-size:10px; font-weight:700; }
.ri-link { border:0; background:transparent; color:inherit; font:inherit; font-weight:600; text-decoration:underline; cursor:pointer; padding:2px 4px; white-space:nowrap; }
.ri-link-button { border:0; background:transparent; color:var(--ri-accent); font:inherit; font-size:12px; cursor:pointer; padding:4px 6px; border-radius:6px; }
.ri-link-button:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
.ri-bulk { display:flex; gap:2px; }
.ri-toolbar { display:flex; align-items:center; gap:12px; padding:14px 28px; border-bottom:1px solid var(--border); flex-wrap:wrap; }
.ri-search { flex:1; min-width:180px; max-width:360px; padding:8px 11px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); outline:none; }
.ri-search:focus { border-color:var(--ri-accent); }
.ri-filters { display:flex; gap:5px; }
.ri-filters button { border:0; background:transparent; color:var(--muted); padding:7px 10px; border-radius:7px; cursor:pointer; }
.ri-filters button.active { background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); }
.ri-select { margin-left:auto; padding:7px 10px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); }
.ri-sources { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-check { display:flex; align-items:center; flex-wrap:wrap; gap:6px; margin-top:6px; font-size:12px; }
.ri-check code { padding:1px 5px; border-radius:4px; background:var(--bg); font-size:11px; }
.ri-sources-heading { margin:16px 0 2px; color:var(--muted); font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.06em; }
.ri-sources-heading:first-child { margin-top:0; }
.ri-feed-form { display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:10px; align-items:start; margin-top:14px; }
.ri-feed-form-wide { grid-column:1 / -1; }
.ri-feed-form-submit { display:flex; justify-content:flex-end; }
.ri-field small { color:var(--muted); font-size:12px; }
.ri-check-row { display:flex; align-items:flex-start; gap:8px; }
.ri-check-row input { margin:4px 0 0; }
.ri-helper { margin:2px 0 0 21px; color:var(--muted); font-size:12px; }
.ri-feed-form-head { grid-column:1 / -1; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; }
.ri-field { display:flex; flex-direction:column; gap:4px; min-width:0; font-size:12px; color:var(--muted); }
.ri-field input, .ri-field select { min-width:0; padding:8px 10px; border:1px solid var(--border); border-radius:8px; background:var(--bg); color:var(--text); font:inherit; font-size:14px; }
.ri-src-list ul { margin:0; padding:0; list-style:none; }
.ri-src-row { display:grid; grid-template-columns:minmax(0, 2fr) minmax(0, 3fr) 32px; align-items:center; gap:4px 16px; padding:8px 0; border-bottom:1px solid var(--border); }
.ri-src-head { padding:4px 0; color:var(--muted); font-size:12px; font-weight:500; }
.ri-src-cell { display:flex; flex-direction:column; min-width:0; }
.ri-src-main { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-weight:500; }
.ri-src-sub { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; color:var(--muted); font-size:12px; }
.ri-src-syncing { margin-left:8px; color:var(--ri-accent); font-size:12px; font-weight:400; }
.ri-icon-ghost { display:inline-grid; place-items:center; width:32px; height:32px; padding:0; border:0; border-radius:8px; background:transparent; color:var(--muted); cursor:pointer; }
.ri-icon-ghost:hover:not(:disabled) { background:color-mix(in srgb, var(--danger) 10%, transparent); color:var(--danger); }
.ri-icon-ghost:disabled { opacity:.6; cursor:progress; }
.ri-src-error { grid-column:1 / -1; display:flex; flex-wrap:wrap; align-items:baseline; gap:4px 12px; color:var(--danger); font-size:12px; }
.ri-src-error-actions { display:flex; align-items:baseline; gap:8px; }
.ri-src-error .ri-link-button { padding:0; }
.ri-src-error details { color:var(--muted); }
.ri-src-error summary { cursor:pointer; }
.ri-src-error code { display:block; margin-top:4px; padding:6px 8px; border-radius:6px; background:var(--bg); white-space:pre-wrap; overflow-wrap:anywhere; }
.ri-src-empty { margin:8px 0 0; }
.ri-add-ghost { display:inline-flex; align-items:center; gap:8px; margin:8px 0 0 -12px; padding:8px 12px; border:0; border-radius:8px; background:transparent; color:var(--ri-accent); font:inherit; font-weight:500; cursor:pointer; }
.ri-add-ghost:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
@container (max-width:480px) {
  .ri-src-head { display:none; }
  .ri-src-row { grid-template-columns:minmax(0, 1fr) 32px; }
  .ri-src-row > .ri-src-cell { grid-column:1; }
  .ri-src-row > .ri-icon-ghost { grid-column:2; grid-row:1 / span 2; }
}
.ri-sources code { padding:1px 5px; border-radius:4px; background:var(--bg); font-size:11px; }
.ri-banner { display:flex; align-items:center; justify-content:space-between; gap:12px; margin:14px 28px 0; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); }
.ri-banner.warning { border-color:color-mix(in srgb, var(--danger) 45%, var(--border)); background:color-mix(in srgb, var(--danger) 6%, transparent); color:var(--text); }
.ri-empty { display:grid; place-content:center; justify-items:center; gap:4px; min-height:300px; text-align:center; color:var(--muted); }
.ri-empty p { margin:2px 0 8px; }
.ri-cards-layout { padding:22px 28px 30px; }
.ri-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:14px; align-content:start; }
.ri-card { position:relative; display:flex; flex-direction:column; min-width:0; padding:17px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; }
.ri-card:hover { border-color:var(--ri-accent); }
.ri-card.earlier { border-style:dashed; background:color-mix(in srgb, var(--card) 70%, var(--bg)); }
.ri-card-top { display:flex; align-items:center; gap:8px; min-width:0; margin-bottom:12px; }
.ri-card-agent { flex:1; min-width:0; color:var(--muted); font-size:12px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ri-card-when { flex:none; color:var(--muted); font-size:11px; }
.ri-card-open { display:flex; align-items:baseline; gap:8px; padding:0; border:0; background:none; color:inherit; font:inherit; font-size:16px; font-weight:600; line-height:1.3; text-align:left; text-wrap:balance; cursor:pointer; }
.ri-card-open.unread { font-weight:700; }
.ri-card-open .ri-dot { position:relative; top:-2px; }
/* The title button's hit area covers the whole card; the menu and "earlier" buttons sit above it. */
.ri-card-open::after { content:""; position:absolute; inset:0; border-radius:13px; }
.ri-root .ri-card-open:focus-visible { outline:none; }
.ri-card-open:focus-visible::after { outline:2px solid var(--ri-accent); outline-offset:2px; }
.ri-card-summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; margin:6px 0 0; color:var(--muted); font-size:13px; }
.ri-card-reason { margin-top:6px; color:var(--muted); font-size:12px; font-style:italic; }
.ri-card-foot { position:relative; z-index:1; display:flex; align-items:center; gap:10px; margin-top:10px; }
.ri-card-foot .ri-link-button { margin-left:-6px; }
.ri-pinned { color:var(--muted); font-size:11px; }
.ri-menu-wrap { position:relative; z-index:2; flex:none; }
.ri-menu-button { width:26px; height:24px; padding:0; border:0; border-radius:6px; background:transparent; color:var(--muted); font-size:16px; line-height:1; cursor:pointer; }
.ri-menu-button:hover, .ri-menu-button[aria-expanded="true"] { background:color-mix(in srgb, var(--text) 8%, transparent); color:var(--text); }
.ri-menu { position:absolute; right:0; top:calc(100% + 4px); z-index:5; display:flex; flex-direction:column; min-width:240px; padding:6px; border:1px solid var(--border); border-radius:10px; background:var(--card); box-shadow:0 10px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-menu button { padding:7px 10px; border:0; border-radius:6px; background:transparent; color:var(--text); font:inherit; font-size:13px; text-align:left; cursor:pointer; white-space:nowrap; }
.ri-menu button:hover { background:color-mix(in srgb, var(--ri-accent) 10%, transparent); }
.ri-menu button.checked::before { content:"✓ "; color:var(--ri-accent); }
.ri-menu-label { margin:6px 10px 2px; padding-top:6px; border-top:1px solid var(--border); color:var(--muted); font-size:11px; text-transform:uppercase; letter-spacing:.06em; }
.ri-detail-actions .ri-menu-wrap { align-self:center; }
.ri-detail-actions .ri-menu-button { width:34px; height:32px; border:1px solid var(--border); background:var(--card); }
.ri-panel { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-panel-head { display:flex; align-items:baseline; justify-content:space-between; gap:12px; margin-bottom:8px; }
.ri-rules { list-style:none; margin:0 0 12px; padding:0; }
.ri-rules li { display:flex; align-items:center; gap:12px; padding:8px 0; border-bottom:1px solid var(--border); }
.ri-rules label { flex:1; display:flex; align-items:center; gap:8px; min-width:0; overflow-wrap:anywhere; }
.ri-rule-type { flex:none; padding:1px 7px; border-radius:99px; background:color-mix(in srgb, var(--text) 8%, transparent); color:var(--muted); font-size:11px; }
.ri-kinds { display:flex; flex-wrap:wrap; align-items:center; gap:6px 16px; margin:0; padding:0; border:0; }
.ri-kinds legend { float:left; margin-right:8px; font-weight:600; }
.ri-kinds label { display:flex; align-items:center; gap:6px; }
.ri-kinds p { flex-basis:100%; margin:4px 0 0; }
.ri-suggestions { display:grid; gap:8px; margin:14px 28px 0; }
.ri-suggestion { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; padding:10px 12px; border:1px solid color-mix(in srgb, var(--ri-accent) 35%, var(--border)); border-radius:10px; background:color-mix(in srgb, var(--ri-accent) 6%, var(--card)); font-size:13px; }
.ri-suggestion-actions { display:flex; gap:8px; }
.ri-auto-archive { display:flex; flex-direction:column; align-items:flex-start; gap:8px; }
.ri-auto-archive > label:not(.ri-check-row) { display:flex; align-items:center; flex-wrap:wrap; gap:8px; }
.ri-auto-archive .ri-helper { margin:4px 0 0; }
.ri-auto-archive .ri-select { margin-left:0; }
.ri-hidden-note { padding:16px; border:1px dashed var(--border); border-radius:10px; }
.ri-card-top .ri-crew { flex:none; }
.ri-crew { display:inline-block; max-width:160px; padding:2px 14px 2px 8px; border-radius:3px 0 0 3px; background:color-mix(in srgb, var(--muted) 20%, transparent); color:var(--text); font-size:11px; font-weight:600; line-height:16px; letter-spacing:.01em; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; clip-path:polygon(0 0, 100% 0, calc(100% - 7px) 50%, 100% 100%, 0 100%); }
.ri-crew.remote { background:hsl(var(--ri-crew-hue) 55% 36%); color:#fff; }
.ri-meta { display:flex; align-items:center; flex-wrap:wrap; gap:6px; }
.ri-muted { color:var(--muted); font-size:12px; }
.ri-error { color:var(--danger); }
.ri-detail-actions { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0; }
.ri-frame { display:block; width:100%; height:460px; margin-top:16px; border:1px solid var(--border); border-radius:10px; background:#fff; }
.ri-frame-loading { display:flex; align-items:center; justify-content:center; gap:8px; background:var(--card); color:var(--muted); font-size:13px; }
.ri-notice { display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap; margin-top:12px; padding:8px 12px; border:1px solid var(--border); border-radius:8px; background:color-mix(in srgb, var(--ri-accent) 6%, var(--card)); font-size:13px; }
.ri-reader-body .ri-notice { margin:0 0 12px; }
.ri-updated { flex:none; align-self:center; padding:1px 7px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; font-weight:600; }
.ri-pager { display:flex; align-items:center; gap:6px; }
.ri-pager .ri-button { min-width:34px; font-size:16px; line-height:1; }
.ri-shortcuts { position:fixed; right:20px; bottom:20px; z-index:11; width:260px; padding:14px 16px; border:1px solid var(--border); border-radius:12px; background:var(--card); box-shadow:0 8px 30px color-mix(in srgb, var(--text) 18%, transparent); }
.ri-shortcuts dl { display:grid; grid-template-columns:auto 1fr; gap:6px 12px; margin:10px 0 12px; font-size:12px; }
.ri-shortcuts dt { white-space:nowrap; }
.ri-shortcuts dd { margin:0; color:var(--muted); }
.ri-shortcuts kbd { padding:1px 5px; border:1px solid var(--border); border-radius:4px; background:var(--bg); font:11px ui-monospace, monospace; }
.ri-digest { max-width:820px; margin:0 auto; padding:26px 24px 40px; }
.ri-group + .ri-group { margin-top:22px; }
.ri-group-head { position:sticky; top:0; z-index:3; display:flex; align-items:center; flex-wrap:wrap; gap:4px 12px; margin:0 0 12px; padding:8px 0; border-bottom:1px solid var(--border); background:var(--bg); }
.ri-group-title { margin:0; font-size:14px; font-weight:600; }
.ri-group-title button { display:inline-flex; align-items:center; gap:6px; margin-left:-6px; padding:4px 6px; border:0; border-radius:6px; background:transparent; color:var(--text); font:inherit; cursor:pointer; }
.ri-group-title button:hover { background:color-mix(in srgb, var(--text) 6%, transparent); }
.ri-group-chevron { flex:none; color:var(--muted); transition:transform .15s cubic-bezier(.2,0,0,1); }
.ri-group-title button[aria-expanded="false"] .ri-group-chevron { transform:rotate(-90deg); }
@media (prefers-reduced-motion: reduce) { .ri-group-chevron { transition:none; } }
.ri-group-actions { display:flex; gap:2px; margin-left:auto; }
.ri-group-more { margin:10px 0 0 -6px; }
.ri-group-by { display:flex; align-items:center; gap:8px; color:var(--muted); font-size:12px; }
.ri-group-by .ri-select { margin-left:0; font-size:14px; }
.ri-digest-item { margin-bottom:10px; padding:18px 20px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-digest-item summary { cursor:pointer; list-style:none; border-radius:6px; }
.ri-digest-item summary::-webkit-details-marker { display:none; }
.ri-digest-title { display:flex; align-items:center; gap:8px; font-size:17px; font-weight:600; }
.ri-dot { width:7px; height:7px; border-radius:50%; background:var(--ri-accent); flex:none; }
.ri-digest-summary { display:block; margin-top:6px; color:var(--muted); }
.ri-digest-body { margin-top:16px; padding-top:4px; border-top:1px solid var(--border); }
.ri-hint { margin:0; padding:0 28px 24px; text-align:center; }
.ri-toast-region { position:fixed; left:50%; bottom:20px; transform:translateX(-50%); z-index:10; pointer-events:none; }
.ri-toast { display:flex; align-items:center; gap:14px; max-width:min(520px, calc(100vw - 32px)); padding:10px 14px; border-radius:10px; background:var(--text); color:var(--bg); box-shadow:0 6px 24px color-mix(in srgb, var(--text) 25%, transparent); pointer-events:auto; animation:ri-toast-in .2s cubic-bezier(.2,0,0,1); }
@keyframes ri-toast-in { from { opacity:0; transform:translateY(8px); } to { opacity:1; transform:none; } }
.ri-sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
.ri-reader { display:flex; flex-direction:column; overflow:hidden; }
.ri-reader-header { display:flex; align-items:center; gap:16px; flex-wrap:wrap; padding:14px 28px; border-bottom:1px solid var(--border); }
.ri-reader-title { flex:1; min-width:200px; }
.ri-reader-title h1 { margin:0; font-size:19px; overflow-wrap:anywhere; }
.ri-reader-title p { margin:2px 0 0; }
.ri-reader-header .ri-detail-actions { margin:0; }
.ri-reader-body { flex:1; min-height:0; display:flex; flex-direction:column; padding:16px 28px 24px; }
.ri-reader-body .ri-frame { flex:1; height:auto; min-height:300px; margin-top:0; }
@media (max-width:680px) { .ri-header,.ri-toolbar { padding-left:16px; padding-right:16px; } .ri-grid { grid-template-columns:1fr; } .ri-select { margin-left:0; } .ri-digest { padding:18px 14px 30px; } .ri-sources,.ri-banner,.ri-panel,.ri-suggestions { margin-left:16px; margin-right:16px; } .ri-reader-header,.ri-reader-body { padding-left:16px; padding-right:16px; } .ri-hint { display:none; } }
`;
export {
  hi as default
};
