import { jsxs as o, jsx as n, Fragment as fe } from "react/jsx-runtime";
import { useAppApi as fi } from "@kirocrew/app-sdk";
import { Settings as cn, Trash2 as ln, Plus as pn, RefreshCw as un, X as hn } from "lucide-react";
import { useState as u, useRef as X, useCallback as m, useEffect as L, useMemo as z } from "react";
const Pe = "report-inbox", ti = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?", ai = "(?:st|nd|rd|th)?", mn = [
  new RegExp(`\\b${ti}\\s*\\d{1,2}${ai}(?:\\s*[-–—]\\s*(?:${ti}\\s*)?\\d{1,2}${ai})?(?:,?\\s*\\d{4})?`, "gi"),
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g,
  /\d+/g
];
function Me(r) {
  return mn.reduce((l, b) => l.replace(b, " "), r.toLowerCase()).replace(/[\W_]+/g, " ").trim() || r.trim().toLowerCase();
}
function te(r) {
  return `${r.sourceName}|${r.agent}|${Me(r.name)}`;
}
function gn(r, c) {
  return c === "agent" ? r.agent : c === "crew" ? r.sourceName : c === "kind" ? r.kind : Me(r.name);
}
function oi(r, c) {
  return r.find((l) => l.enabled && gn(c, l.type) === l.value) || null;
}
function or(r) {
  return r.type === "agent" ? `reports from the agent ${r.value}` : r.type === "crew" ? `everything from ${r.value}` : r.type === "kind" ? `all ${r.value} artifacts` : `reports titled like "${r.value}"`;
}
function fn(r) {
  return r.charAt(0).toUpperCase() + r.slice(1);
}
const xn = "(deleted session)", bn = /* @__PURE__ */ new Set([Pe, "goal-report", "report", "reports", "weekly", "daily", "monthly", "dashboard", "summary"]);
function yn(r) {
  var C, B;
  const c = r.tags || [], l = (C = c.find((k) => k.startsWith("agent:"))) == null ? void 0 : C.slice(6), b = (B = /member-([a-z0-9][a-z0-9-]*[a-z0-9])/i.exec(r.session_key || "")) == null ? void 0 : B[1], h = r.session_title !== xn ? r.session_title : "", v = c.find((k) => !bn.has(k) && !k.includes(":"));
  return l || b || h || v || "Unknown agent";
}
function vn(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: yn(r),
    run: r.source,
    kind: r.kind || "html",
    tagged: (r.tags || []).includes(Pe),
    contentToken: r.content_token,
    description: r.description,
    tags: r.tags,
    created_at: r.created_at,
    updated_at: r.updated_at,
    snippet: r.snippet
  };
}
function wn(r) {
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
function kn(r) {
  const c = /* @__PURE__ */ new Set();
  return r.filter((l) => l.contentToken ? c.has(l.contentToken) ? !1 : (c.add(l.contentToken), !0) : !0);
}
const Nn = {
  cron: "Scheduled",
  schedule: "Scheduled",
  scheduled: "Scheduled",
  chat: "Chat",
  session: "Chat"
};
function sr(r) {
  var l;
  const c = (l = r.run) == null ? void 0 : l.trim();
  return !c || c === r.agent ? "" : Nn[c.toLowerCase()] || c.charAt(0).toUpperCase() + c.slice(1);
}
function pe(r) {
  const c = r.updated_at || r.created_at;
  if (!c) return null;
  const l = new Date(c);
  return Number.isNaN(l.getTime()) ? null : l;
}
function Sn(r) {
  return r.replace(/(\d)-(?=\d)/g, "$1‑");
}
function si(r) {
  return {
    read: Array.isArray(r == null ? void 0 : r.read) ? r.read : [],
    archived: Array.isArray(r == null ? void 0 : r.archived) ? r.archived : [],
    deleted: Array.isArray(r == null ? void 0 : r.deleted) ? r.deleted : [],
    updated: Array.isArray(r == null ? void 0 : r.updated) ? r.updated : []
  };
}
function $n(r, c, l) {
  const b = new Set(l), h = (C) => C.filter((B) => !b.has(B)), v = (C) => [...h(C), ...l];
  switch (c) {
    case "read":
      return { ...r, read: v(r.read), updated: h(r.updated) };
    case "unread":
      return { ...r, read: h(r.read) };
    case "archive":
      return { ...r, archived: v(r.archived) };
    case "unarchive":
      return { ...r, archived: h(r.archived) };
    case "delete":
      return { ...r, deleted: v(r.deleted), read: h(r.read), archived: h(r.archived) };
    case "restore":
      return { ...r, deleted: h(r.deleted) };
    case "forget":
      return { read: h(r.read), archived: h(r.archived), deleted: h(r.deleted), updated: h(r.updated) };
    default:
      return r;
  }
}
function Cn(r) {
  if (!r) return "the source";
  if (r.host) return r.host;
  if (r.folder) return r.folder;
  try {
    return new URL(r.url || "").hostname;
  } catch {
    return r.name;
  }
}
const An = [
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
function di(r, c) {
  const l = Cn(c), b = An.find(([h]) => h.test(r));
  return b ? b[1](l) : `Couldn't sync ${l}.`;
}
function Tn(r) {
  return /<script\b/i.test(r);
}
function dr(r) {
  return !!r.host && !r.folder;
}
function xi(r) {
  return Array.from(r).reduce((c, l) => (c * 31 + l.charCodeAt(0)) % 360, 7);
}
const q = "/apps/report-inbox/api", Fe = "workspaces", bi = "report-inbox:view", ci = "report-inbox:seen", ur = "report-inbox:first-open", cr = "report-inbox:kept", li = [
  { kind: "html", label: "HTML pages" },
  { kind: "dashboard", label: "Dashboards" },
  { kind: "widget", label: "Widgets" }
], _n = { read: [], archived: [], deleted: [], updated: [] }, lr = {
  kinds: ["html", "dashboard"],
  rules: [],
  series: {},
  known_agents: [],
  dismissed: [],
  auto_archive_days: 0,
  archive_superseded: !1,
  auto_folders: !0,
  local_artifacts: !0
}, Rn = 5e3, pi = { inbox: "Inbox", unread: "Unread", archived: "Archived", removed: "Removed", hidden: "Hidden" }, En = { agent: "Agent", title: "Title", crew: "Crew", kind: "Type" }, ui = [222, 142, 24, 280, 340, 190, 45, 0];
function De(r) {
  try {
    const c = JSON.parse(localStorage.getItem(r) || "[]");
    return Array.isArray(c) ? c.filter((l) => typeof l == "string") : [];
  } catch {
    return [];
  }
}
function yi(r, c) {
  try {
    localStorage.setItem(r, JSON.stringify(c.slice(-500)));
  } catch {
  }
}
function zn(r) {
  const c = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), l = De(ur);
  l.some((b) => b.startsWith(`${c}
`)) || yi(ur, [...l, `${c}
${te(r)}`]);
}
function vi(r) {
  if (!r) return "Earlier";
  const c = /* @__PURE__ */ new Date(), l = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), b = Math.round((l(c) - l(r)) / 864e5);
  return b === 0 ? "Today" : b === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === c.getFullYear() ? void 0 : "numeric"
  });
}
function hr(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function pr(r, c) {
  const l = Math.floor((c - r) / 6e4);
  return l < 1 ? "just now" : l < 60 ? `${l} min ago` : `at ${hr(new Date(r))}`;
}
function In(r) {
  if (!r) return "";
  const c = vi(r);
  return c === "Today" ? hr(r) : c === "Yesterday" ? c : r.toLocaleDateString(void 0, { month: "short", day: "numeric" });
}
function On() {
  try {
    return localStorage.getItem(bi) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function hi(r) {
  var c;
  (c = document.querySelector(`[data-report-key="${window.CSS.escape(r)}"]`)) == null || c.focus();
}
function Ln(r) {
  return r instanceof HTMLElement && !!r.closest('input, textarea, select, [contenteditable="true"]');
}
function Fn({ report: r, hue: c }) {
  const l = r.source === "remote" && !r.onThisCrew;
  return /* @__PURE__ */ n(
    "span",
    {
      className: `ri-crew${l ? " remote" : ""}`,
      style: l ? { "--ri-crew-hue": c ?? xi(r.sourceName) } : void 0,
      title: l ? `From the ${r.sourceName} crew` : "From this crew",
      children: r.sourceName
    }
  );
}
const Dn = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
function Pn(r) {
  const [c, l] = u(null);
  return L(() => {
    if (!r) return;
    const b = () => l(r.getBoundingClientRect());
    b();
    const h = new ResizeObserver(b);
    return h.observe(r), window.addEventListener("resize", b), () => {
      h.disconnect(), window.removeEventListener("resize", b);
    };
  }, [r]), c ? { top: c.top, left: c.left, width: c.width, height: c.height } : { inset: 0 };
}
function Mn({ root: r, notice: c, onClose: l, children: b }) {
  const h = X(null), v = X(null), C = Pn(r);
  return L(() => {
    var k;
    (k = v.current) == null || k.focus();
  }, []), /* @__PURE__ */ n("div", { className: "ri-modal-layer", style: C, children: /* @__PURE__ */ o("div", { ref: h, className: "ri-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ri-settings-title", onKeyDown: (k) => {
    if (k.key === "Escape") {
      k.preventDefault(), l();
      return;
    }
    if (k.key !== "Tab" || !h.current) return;
    const K = Array.from(h.current.querySelectorAll(Dn)).filter((_) => _.offsetParent !== null);
    if (K.length === 0) return;
    const ae = K[0], Y = K[K.length - 1], ue = document.activeElement;
    k.shiftKey && (ue === ae || ue === v.current) ? (k.preventDefault(), Y.focus()) : !k.shiftKey && ue === Y && (k.preventDefault(), ae.focus());
  }, children: [
    /* @__PURE__ */ o("div", { className: "ri-modal-head", children: [
      /* @__PURE__ */ n("h2", { id: "ri-settings-title", ref: v, tabIndex: -1, children: "Settings" }),
      /* @__PURE__ */ n("button", { className: "ri-button ri-modal-close", "aria-label": "Close settings", onClick: l, children: /* @__PURE__ */ n(hn, { size: 16, strokeWidth: 2, "aria-hidden": "true" }) })
    ] }),
    c,
    /* @__PURE__ */ n("div", { className: "ri-modal-body", children: b })
  ] }) });
}
function jn({ busy: r, label: c, onSync: l }) {
  const [b, h] = u(!1), v = r ? "Syncing…" : c;
  return /* @__PURE__ */ o("span", { className: "ri-tip-anchor", onMouseEnter: () => h(!0), onMouseLeave: () => h(!1), children: [
    /* @__PURE__ */ n(
      "button",
      {
        className: "ri-button ri-icon-button",
        "aria-label": v,
        "aria-busy": r,
        "aria-disabled": r,
        onClick: () => {
          r || l();
        },
        onFocus: () => h(!0),
        onBlur: () => h(!1),
        onKeyDown: (C) => {
          C.key === "Escape" && h(!1);
        },
        children: r ? /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }) : /* @__PURE__ */ n(un, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
      }
    ),
    b && /* @__PURE__ */ n("span", { className: "ri-tip", "aria-hidden": "true", children: v })
  ] });
}
function Un({ title: r, html: c }) {
  return /* @__PURE__ */ n(
    "iframe",
    {
      className: "ri-frame",
      title: r,
      sandbox: "",
      referrerPolicy: "no-referrer",
      srcDoc: c
    }
  );
}
function mi({ report: r, onOpenInBrowser: c, hiddenNote: l }) {
  const b = fi(), [h, v] = u(""), [C, B] = u(""), k = r.source === "remote" ? `${q}/remote-reports/${encodeURIComponent(r.remoteSource || "")}/${encodeURIComponent(r.remoteId || "")}` : `/api/artifacts/${encodeURIComponent(r.slug || r.key)}`;
  return L(() => {
    let K = !0;
    return v(""), B(""), b.get(k).then((ae) => {
      K && v(ae.content || ae.html || "<p>This report is empty.</p>");
    }).catch(() => {
      K && B("Could not load this report.");
    }), () => {
      K = !1;
    };
  }, [b, k]), C && l ? /* @__PURE__ */ n("p", { className: "ri-muted ri-hidden-note", children: l }) : C ? /* @__PURE__ */ n("p", { className: "ri-error", children: C }) : h ? /* @__PURE__ */ o(fe, { children: [
    Tn(h) && /* @__PURE__ */ o("div", { className: "ri-notice", children: [
      /* @__PURE__ */ n("span", { children: "This report uses scripts, which can't run here, so parts of it may be missing." }),
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: c, children: "Open in browser" })
    ] }),
    /* @__PURE__ */ n(Un, { title: r.name, html: h })
  ] }) : /* @__PURE__ */ o("div", { className: "ri-frame ri-frame-loading", role: "status", children: [
    /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
    "Loading report…"
  ] });
}
function qn() {
  var ni;
  const r = fi(), [c, l] = u([]), [b, h] = u([]), [v, C] = u([]), [B, k] = u([]), [K, ae] = u(null), [Y, ue] = u(!1), [_, he] = u([]), [J, Ne] = u(_n), [F, mr] = u(On), [x, gr] = u("inbox"), [H, fr] = u("all"), [ee, xr] = u(""), [Q, Se] = u(""), [xe, $e] = u(""), [je, br] = u(""), [oe, yr] = u(!1), [wi, ki] = u(null), vr = X(null), wr = X(null), [kr, Ni] = u("local"), [Nr, Si] = u("artifacts"), [$i, Sr] = u(""), [Ue, $r] = u(""), [Be, Ci] = u([]), [Ke, Cr] = u(!1), [Ai, Ar] = u(!1), Tr = X(null), _r = X(null), [V, Ti] = u(!0), [_i, Rr] = u(!1), [Ri, Ei] = u(0), [zi, Er] = u(!1), [He, zr] = u(null), [We, Ii] = u(() => Date.now()), [Oi, Ir] = u(""), [Z, qe] = u(null), [Ce, be] = u(!1), [f, Or] = u(lr), [ye, Ae] = u(""), [ve, Li] = u(() => /* @__PURE__ */ new Set()), [Lr, M] = u(""), Te = X(null), Fr = X(J);
  Fr.current = J;
  const _e = m((e) => {
    e ? (h((Array.isArray(e.reports) ? e.reports : []).map(wn)), C(Array.isArray(e.errors) ? e.errors : []), k(Array.isArray(e.sources) ? e.sources : []), Ci(Array.isArray(e.auto_folders) ? e.auto_folders : []), ae(typeof e.fetched_at == "number" ? e.fetched_at * 1e3 : null), ue(!!e.refreshing)) : (C([{ feed: "Remote sources", error: "Could not load remote reports." }]), ue(!1)), Ei((i) => i + 1);
  }, []), R = m(() => {
    if (Te.current) return Te.current;
    const e = (async () => {
      Rr(!0);
      const i = await r.get(`${q}/prefs`).catch(() => null), t = { ...lr, ...i || {} }, a = t.local_artifacts === !1 ? [] : [
        `/api/artifacts?tag=${Pe}&snippet=1`,
        ...t.kinds.map((U) => `/api/artifacts?kind=${encodeURIComponent(U)}&snippet=1`)
      ], [d, s, g, O] = await Promise.all([
        Promise.all(a.map((U) => r.get(U).catch(() => null))),
        r.get(`${q}/state`).catch(() => null),
        r.get(`${q}/config`).catch(() => null),
        r.get(`${q}/remote-reports`).catch(() => null)
      ]);
      if (i && Or(t), a.length === 0)
        l([]), zr(Date.now());
      else if (d.some(Boolean)) {
        const U = /* @__PURE__ */ new Map();
        d.forEach((p) => (Array.isArray(p == null ? void 0 : p.artifacts) ? p.artifacts : []).forEach((y) => U.set(y.slug, y))), l(Array.from(U.values()).filter((p) => li.some((y) => y.kind === (p.kind || "html"))).map(vn)), zr(Date.now()), M("");
      } else
        M("Could not load local reports. Check that Report Inbox is enabled.");
      s && Ne(si(s)), g && he(Array.isArray(g.feeds) ? g.feeds : []), _e(O), Ti(!1), Rr(!1);
    })().finally(() => {
      Te.current = null;
    });
    return Te.current = e, e;
  }, [r, _e]), me = m(async (e) => {
    Er(!0), Ir("Syncing…");
    const i = await r.request(`${q}/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(e ? { id: e } : {})
    }).catch(() => null);
    i && _e(i), await R(), Er(!1), Ir(i ? "Reports updated." : "");
  }, [r, _e, R]);
  L(() => {
    R();
  }, [R]), L(() => {
    const e = window.setInterval(() => {
      R();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [R]), L(() => {
    if (!Y) return;
    const e = window.setTimeout(() => {
      R();
    }, 3e3);
    return () => window.clearTimeout(e);
  }, [R, Y, Ri]), L(() => {
    const e = window.setInterval(() => Ii(Date.now()), 15e3);
    return () => window.clearInterval(e);
  }, []), L(() => {
    try {
      localStorage.setItem(bi, F);
    } catch {
    }
  }, [F]), L(() => {
    if (!Z) return;
    const e = window.setTimeout(() => qe(null), Rn);
    return () => window.clearTimeout(e);
  }, [Z]);
  const A = z(() => kn([...c, ...b].sort(
    (e, i) => {
      var t, a;
      return (((t = pe(i)) == null ? void 0 : t.getTime()) || 0) - (((a = pe(e)) == null ? void 0 : a.getTime()) || 0);
    }
  )), [c, b]), N = z(() => new Set(J.read), [J.read]), j = z(() => new Set(J.archived), [J.archived]), T = z(() => new Set(J.deleted), [J.deleted]), Dr = z(() => new Set(J.updated), [J.updated]), re = z(() => {
    const e = /* @__PURE__ */ new Map();
    return A.filter((i) => !T.has(i.key)).forEach((i) => {
      const t = te(i);
      e.set(t, [...e.get(t) || [], i]);
    }), e;
  }, [A, T]), W = z(() => {
    const e = /* @__PURE__ */ new Map();
    return A.forEach((i) => {
      const t = oi(f.rules, i);
      t && e.set(i.key, `Hidden: ${or(t)}`);
    }), re.forEach((i, t) => {
      var d;
      const a = ((d = f.series[t]) == null ? void 0 : d.keep) || 0;
      a !== 0 && i.slice(a).forEach((s) => {
        e.has(s.key) || e.set(s.key, a === 1 ? "Older version: this series shows only the latest" : `Older version: this series shows the latest ${a}`);
      });
    }), e;
  }, [A, re, f.rules, f.series]), P = z(() => A.filter((e) => !W.has(e.key)), [A, W]), Fi = z(() => Array.from(new Set(P.map((e) => e.agent))).sort(), [P]), Pr = z(() => Array.from(new Set(P.map((e) => e.sourceName))).sort(), [P]), Di = m((e) => {
    const i = _.findIndex((t) => t.name === e);
    return i >= 0 ? ui[i % ui.length] : xi(e);
  }, [_]), Ye = (e) => /* @__PURE__ */ n(Fn, { report: e, hue: Di(e.sourceName) }), se = z(() => {
    const e = ee.trim().toLowerCase();
    return (x === "hidden" ? A.filter((t) => W.has(t.key)) : x === "removed" ? A : P).filter((t) => {
      const a = T.has(t.key);
      if (x === "removed" ? !a : a) return !1;
      const d = j.has(t.key);
      return x !== "removed" && x !== "hidden" && (x === "archived" ? !d : d) || x === "unread" && N.has(t.key) || H.startsWith("agent:") && t.agent !== H.slice(6) || H.startsWith("crew:") && t.sourceName !== H.slice(5) ? !1 : e ? `${t.name} ${t.description || ""} ${t.snippet || ""} ${t.agent} ${t.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [A, P, W, T, j, N, x, H, ee]), Pi = z(() => {
    const e = /* @__PURE__ */ new Map();
    return se.forEach((i) => e.set(te(i), (e.get(te(i)) || 0) + 1)), e;
  }, [se]), E = z(() => {
    if (F !== "cards" || x === "hidden" || x === "removed") return se;
    const e = /* @__PURE__ */ new Map();
    se.forEach((t) => {
      const a = te(t);
      e.set(a, [...e.get(a) || [], t]);
    });
    const i = (t) => {
      var a;
      return (a = f.series[t]) != null && a.pinned ? 1 : 0;
    };
    return Array.from(e.entries()).sort(([t], [a]) => i(a) - i(t)).flatMap(([t, a]) => ve.has(t) ? a : a.slice(0, 1));
  }, [se, F, x, f.series, ve]), $ = A.find((e) => e.key === Q) || null, Re = P.filter((e) => !T.has(e.key)), Ee = Re.filter((e) => !j.has(e.key) && !N.has(e.key)).length, Mr = A.filter((e) => T.has(e.key)).length, ze = A.filter((e) => W.has(e.key) && !T.has(e.key)).length, Mi = Re.length > 0, ji = ee.trim() !== "" || H !== "all" || x !== "inbox", ie = Array.from(new Set(v.map((e) => e.feed))), Je = x === "hidden" ? [] : se.filter((e) => !N.has(e.key)), Ve = se.filter((e) => N.has(e.key)), [Ge, Ui] = u(
    typeof Notification > "u" ? "unsupported" : Notification.permission
  );
  L(() => {
    document.title = Ee > 0 ? `(${Ee}) Report Inbox` : "Report Inbox";
  }, [Ee]), L(() => {
    if (V) return;
    let e = null;
    try {
      const t = localStorage.getItem(ci);
      e = t ? JSON.parse(t) : null;
    } catch {
      e = null;
    }
    const i = e ? P.filter(
      (t) => !e.includes(t.key) && !T.has(t.key) && !j.has(t.key) && !N.has(t.key)
    ) : [];
    i.length > 0 && typeof Notification < "u" && Notification.permission === "granted" && new Notification(
      i.length === 1 ? `New report: ${i[0].name}` : `${i.length} new reports`,
      { body: i.slice(0, 3).map((t) => t.agent).join(", ") }
    );
    try {
      localStorage.setItem(ci, JSON.stringify(A.map((t) => t.key)));
    } catch {
    }
  }, [A, P, V, T, j, N]);
  const Bi = m(async () => {
    typeof Notification > "u" || Ui(await Notification.requestPermission());
  }, []), w = m((e, i) => {
    qe({ id: Date.now(), message: e, undo: i });
  }, []), G = m(async (e, i) => {
    if (i.length === 0) return !0;
    const t = Fr.current;
    Ne((a) => $n(a, e, i));
    try {
      const a = i.length === 1 ? { action: e, key: i[0] } : { action: `${e}_many`, keys: i }, d = await r.request(`${q}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a)
      });
      return Ne(si(d)), M(""), !0;
    } catch {
      return Ne(t), M("Could not save that change. Try again."), !1;
    }
  }, [r]), I = m(
    (e, i) => G(e, [i]),
    [G]
  ), S = m(async (e) => {
    try {
      const i = await r.request(`${q}/prefs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e)
      }), t = { ...lr, ...i };
      return Or(t), t;
    } catch {
      return M("Could not save that setting. Try again."), null;
    }
  }, [r]), de = m(async (e, i) => {
    const t = await S({ action: "add_rule", type: e, value: i }), a = t == null ? void 0 : t.rules.find((d) => d.type === e && d.value === i);
    a && (Q && Se(""), w(`Hiding ${or(a)}.`, () => void S({ action: "remove_rule", id: a.id })));
  }, [S, Q, w]), Ie = m(async (e, i, t) => {
    const a = f.series[e] || { keep: 0, pinned: !1 };
    await S({ action: "set_series", key: e, ...i }) && w(t, () => void S({ action: "set_series", key: e, ...a }));
  }, [S, f.series, w]), Xe = m((e) => {
    S({ action: "dismiss", value: e });
  }, [S]), jr = z(() => {
    const e = new Set(f.dismissed), i = new Set(f.known_agents), t = P.filter((p) => !T.has(p.key)), a = /* @__PURE__ */ new Map();
    t.forEach((p) => a.set(p.agent, [...a.get(p.agent) || [], p]));
    const d = Array.from(a.entries()).filter(([p, y]) => !i.has(p) && !e.has(`agent:${p}`) && y.every((D) => !D.tagged)).map(([p, y]) => ({
      id: `agent:${p}`,
      text: `New agent: ${p} published ${y.length === 1 ? "a report" : `${y.length} reports`}. Keep showing its reports?`,
      actions: [
        { label: "Keep", run: () => void S({ action: "keep_agent", value: p }) },
        { label: "Hide", run: () => void de("agent", p) }
      ]
    })), s = Array.from(re.entries()).map(([p, y]) => ({ key: p, items: y, skipped: y.filter((D) => j.has(D.key) && !N.has(D.key)).length })).filter(({ key: p, items: y, skipped: D }) => D >= 3 && !e.has(`ignored:${p}`) && !W.has(y[0].key)).map(({ key: p, items: y, skipped: D }) => ({
      id: `ignored:${p}`,
      text: `You archived ${D} "${y[0].name}" reports without opening them. Hide this series?`,
      actions: [
        { label: "Hide", run: () => void de("title", Me(y[0].name)) },
        { label: "Keep showing", run: () => Xe(`ignored:${p}`) }
      ]
    })), g = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), O = /* @__PURE__ */ new Map();
    De(ur).map((p) => p.split(`
`)).filter(([p, y]) => y && p >= g).forEach(([, p]) => O.set(p, (O.get(p) || 0) + 1));
    const U = Array.from(O.entries()).filter(([p, y]) => {
      var D;
      return y >= 3 && re.has(p) && !((D = f.series[p]) != null && D.pinned) && !e.has(`pin:${p}`);
    }).map(([p]) => ({
      id: `pin:${p}`,
      text: `You often open "${re.get(p)[0].name}" first. Pin it to the top?`,
      actions: [
        { label: "Pin", run: () => void Ie(p, { pinned: !0 }, "Pinned to the top.") },
        { label: "Not now", run: () => Xe(`pin:${p}`) }
      ]
    }));
    return [...d, ...s, ...U].slice(0, 3);
  }, [f, P, T, re, j, N, W, S, de, Xe, Ie]), Ur = X(/* @__PURE__ */ new Set());
  L(() => {
    if (V) return;
    const e = f.auto_archive_days;
    if (!e && !f.archive_superseded) return;
    const i = new Set(De(cr)), t = Date.now() - e * 864e5, a = /* @__PURE__ */ new Set();
    e && P.forEach((s) => {
      var O;
      const g = (O = pe(s)) == null ? void 0 : O.getTime();
      g !== void 0 && g < t && N.has(s.key) && a.add(s.key);
    }), f.archive_superseded && re.forEach((s) => s.slice(1).forEach((g) => a.add(g.key)));
    const d = Array.from(a).filter((s) => !j.has(s) && !T.has(s) && !i.has(s) && !Ur.current.has(s));
    d.length !== 0 && (d.forEach((s) => Ur.current.add(s)), G("archive", d));
  }, [V, f.auto_archive_days, f.archive_superseded, P, re, N, j, T, G]);
  const ce = m((e) => {
    zn(e), Se(e.key), N.has(e.key) || I("read", e.key);
  }, [N, I]), we = m(() => {
    const e = Q;
    Se(""), window.requestAnimationFrame(() => hi(e));
  }, [Q]), Qe = m((e) => {
    I(N.has(e.key) ? "unread" : "read", e.key);
  }, [N, I]), Ze = m((e) => {
    const i = !j.has(e.key);
    i || yi(cr, [...De(cr), e.key]), I(i ? "archive" : "unarchive", e.key), w(
      i ? `Archived "${e.name}".` : `Moved "${e.name}" to the inbox.`,
      () => void I(i ? "unarchive" : "archive", e.key)
    );
  }, [j, w, I]), er = m((e) => {
    Q === e && Se(""), xe === e && $e("");
  }, [xe, Q]), Ki = m(async (e) => {
    if (e.source === "remote")
      return er(e.key), I("delete", e.key), w(`Removed "${e.name}" from this inbox.`, () => void I("restore", e.key)), !0;
    if (!window.confirm(`Delete "${e.name}" from Artifacts? This cannot be undone.`)) return !1;
    try {
      return await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await I("forget", e.key), er(e.key), w(`Deleted "${e.name}".`), await R(), !0;
    } catch {
      return M("Could not delete this report. Try again."), !1;
    }
  }, [r, er, R, w, I]), Hi = m((e) => {
    I("restore", e.key), w(`Restored "${e.name}".`, () => void I("delete", e.key));
  }, [w, I]), le = m((e, i) => {
    const t = E.findIndex((a) => a.key === e.key);
    return t < 0 ? null : E[t + i] || null;
  }, [E]), Br = m((e) => {
    e ? ce(e) : we();
  }, [we, ce]), ke = m((e, i) => {
    const t = F === "cards" && Q === e.key, a = le(e, 1) || le(e, -1);
    Promise.resolve(i()).then((d) => {
      t && d !== !1 && Br(a);
    });
  }, [Br, le, Q, F]), Wi = m(() => {
    const e = Je.map((i) => i.key);
    G("read", e), w(`Marked ${e.length} ${e.length === 1 ? "report" : "reports"} read.`, () => void G("unread", e));
  }, [G, w, Je]), qi = m(() => {
    const e = Ve.map((i) => i.key);
    G("archive", e), w(`Archived ${e.length} read ${e.length === 1 ? "report" : "reports"}.`, () => void G("unarchive", e));
  }, [G, w, Ve]), Yi = () => $r(""), Ji = m(() => {
    Ar(!0), window.requestAnimationFrame(() => {
      var e;
      return (e = _r.current) == null ? void 0 : e.focus();
    });
  }, []), rr = m(() => {
    Ar(!1), window.requestAnimationFrame(() => {
      var e;
      return (e = Tr.current) == null ? void 0 : e.focus();
    });
  }, []), ne = z(() => {
    const e = _.find((s) => s.id === kr && dr(s)), i = e ? e.id : Fe, t = e ? e.artifacts !== !1 : f.local_artifacts, a = [
      { value: "artifacts", label: t ? "Artifacts (already added)" : "Artifacts", disabled: t },
      ...Be.filter((s) => s.source_id === i && !s.enabled).map((s) => ({ value: `ws:${s.key}`, label: `${s.agent} workspace` })),
      { value: "folder", label: "Folder…" }
    ], d = a.find((s) => s.value === Nr && !s.disabled) || a.find((s) => !s.disabled);
    return { crew: e, options: a, where: (d == null ? void 0 : d.value) || "folder", label: `${e ? e.name : "This crew"} · ${((d == null ? void 0 : d.label) || "").replace(/…$/, "")}` };
  }, [kr, Nr, Be, _, f.local_artifacts]), ge = m((e) => r.request(`${q}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(e)
  }), [r]), Vi = m(async (e) => {
    e.preventDefault();
    const { crew: i, where: t } = ne, a = Ue.trim(), d = async (s) => {
      if (!await S(s)) throw new Error("could not save");
    };
    Cr(!0);
    try {
      if (t === "artifacts")
        i ? he((await ge({ action: "set_feed_artifacts", id: i.id, enabled: !0 })).feeds) : await d({ action: "set_local_artifacts", enabled: !0 });
      else if (t.startsWith("ws:"))
        await d({ action: "set_folder", key: t.slice(3), enabled: !0 });
      else {
        const s = a.replace(/\/+$/, "").split("/").pop() || a;
        he((await ge({ action: "add_folder", name: s.slice(0, 80), folder: a, host: (i == null ? void 0 : i.host) || "" })).feeds);
      }
      w(`Added ${t === "folder" ? `${i ? i.name : "This crew"} · ${a}` : ne.label}.`), Yi(), rr(), M(""), me();
    } catch {
      M(t !== "folder" ? "Could not add that source back. Try again." : i ? 'Could not add that folder. Use a full path without spaces or "..".' : "Could not add that folder. Use a full path to a folder that exists on this computer, like ~/reports.");
    } finally {
      Cr(!1);
    }
  }, [ne, S, rr, Ue, ge, me, w]), ir = m(async (e, i, t, a) => {
    Sr(e);
    try {
      if (!await t()) throw new Error("could not save");
      w(`Removed ${i}.`, () => void a().then(() => R())), await R();
    } catch {
      M("Could not remove that source. Try again.");
    } finally {
      Sr("");
    }
  }, [R, w]), Kr = m(async () => {
    const e = await r.get("/api/instances").catch(() => null);
    if (!e || !Array.isArray(e.instances)) return;
    const i = e.instances.filter((s) => (s.connection_method || "ssh") === "ssh" && s.ssh_host && !s.disabled && !s.via_instance_id).map((s) => ({ id: s.id, name: s.name || s.id, host: s.ssh_host })), t = _.filter((s) => dr(s) && s.instance);
    if (i.length === t.length && i.every((s) => t.some((g) => g.instance === s.id && g.name === s.name && g.host === s.host))) return;
    const d = await ge({ action: "sync_crews", crews: i }).catch(() => null);
    d && (he(d.feeds), me());
  }, [r, _, ge, me]), Hr = X(Kr);
  Hr.current = Kr, L(() => {
    V || Hr.current();
  }, [V, oe]);
  const Wr = m(async (e) => {
    const i = A.filter((d) => d.remoteSource === e.id && !T.has(d.key) && !W.has(d.key)).length, t = i > 0 ? ` Its ${i} ${i === 1 ? "report" : "reports"} will disappear from this inbox.` : "", a = e.folder ? " The files in the folder stay where they are." : "";
    if (window.confirm(`Remove "${e.name}"?${t}${a} You can add it again later.`))
      try {
        const d = await r.request(`${q}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove_feed", id: e.id })
        });
        he(d.feeds), w(`Removed "${e.name}".`), await R();
      } catch {
        M("Could not remove that source. Try again.");
      }
  }, [r, T, W, R, A, w]), Gi = m(() => {
    xr(""), fr("all"), gr("inbox");
  }, []), Xi = z(() => {
    const e = [];
    for (const i of E) {
      const t = vi(pe(i)), a = e[e.length - 1];
      a && a.label === t ? a.items.push(i) : e.push({ label: t, items: [i] });
    }
    return e;
  }, [E]), Oe = m(async (e) => {
    const i = e.source === "remote" ? { source: "remote", source_id: e.remoteSource, id: e.remoteId } : { source: "local", id: e.slug || e.key };
    try {
      await r.request(`${q}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(i)
      });
    } catch {
      M("Could not open this report in the browser.");
    }
  }, [r]), qr = m((e) => {
    wr.current = e.currentTarget, be(!1), yr(!0);
  }, []), Qi = m(() => {
    yr(!1);
    const e = wr.current;
    window.requestAnimationFrame(() => {
      var i;
      return (i = e != null && e.isConnected ? e : vr.current) == null ? void 0 : i.focus();
    });
  }, []);
  L(() => {
    const e = (i) => {
      if (oe || i.metaKey || i.ctrlKey || i.altKey || Ln(i.target)) return;
      const t = F === "cards" && !!$, a = $ || E.find((d) => d.key === je) || null;
      if (i.key === "?")
        be((d) => !d);
      else if (i.key === "Escape")
        if (ye) Ae("");
        else if (Ce) be(!1);
        else if (t) we();
        else if (xe) $e("");
        else return;
      else if ((i.key === "j" || i.key === "k") && t && $) {
        const d = le($, i.key === "j" ? 1 : -1);
        d && ce(d);
      } else if (i.key === "j" || i.key === "k") {
        if (E.length === 0) return;
        const d = E.findIndex((g) => g.key === je), s = i.key === "j" ? Math.min(d + 1, E.length - 1) : Math.max(d - 1, 0);
        hi(E[s].key);
      } else if (i.key === "e" && a && x !== "removed")
        ke(a, () => Ze(a));
      else if (i.key === "u" && a)
        Qe(a);
      else
        return;
      i.preventDefault();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [we, x, je, ye, le, ce, xe, $, Ce, oe, ke, Ze, Qe, F, E]), L(() => {
    if (!ye) return;
    const e = (i) => {
      i.target instanceof Element && i.target.closest(".ri-menu-wrap") || Ae("");
    };
    return document.addEventListener("mousedown", e), () => document.removeEventListener("mousedown", e);
  }, [ye]);
  const Zi = (e) => {
    Li((i) => {
      const t = new Set(i);
      return t.has(e) ? t.delete(e) : t.add(e), t;
    });
  }, en = (e) => {
    const i = te(e), t = f.series[i] || { keep: 0, pinned: !1 }, a = [
      { label: `Hide reports from ${e.agent}`, run: () => void de("agent", e.agent) },
      { label: "Hide reports titled like this", run: () => void de("title", Me(e.name)) },
      ...e.source === "remote" && !e.onThisCrew ? [{ label: `Hide everything from ${e.sourceName}`, run: () => void de("crew", e.sourceName) }] : [],
      ...e.kind !== "html" ? [{ label: `Hide all ${e.kind}s`, run: () => void de("kind", e.kind) }] : []
    ], d = [
      {
        label: t.pinned ? "Unpin from the top" : "Pin to the top",
        run: () => void Ie(i, { pinned: !t.pinned }, t.pinned ? "Unpinned." : "Pinned to the top.")
      },
      ...[[1, "Show only the latest"], [3, "Show the latest 3"], [0, "Show every version"]].map(([s, g]) => ({
        label: g,
        checked: t.keep === s,
        run: () => void Ie(i, { keep: s }, `${g}.`)
      }))
    ];
    return { hide: a, series: d };
  }, Yr = (e) => {
    const i = ye === e.key, { hide: t, series: a } = i ? en(e) : { hide: [], series: [] }, d = (s) => /* @__PURE__ */ n(
      "button",
      {
        role: s.checked === void 0 ? "menuitem" : "menuitemradio",
        "aria-checked": s.checked,
        className: s.checked ? "checked" : "",
        onClick: () => {
          Ae(""), s.run();
        },
        children: s.label
      },
      s.label
    );
    return /* @__PURE__ */ o("span", { className: "ri-menu-wrap", children: [
      /* @__PURE__ */ n(
        "button",
        {
          className: "ri-menu-button",
          "aria-haspopup": "menu",
          "aria-expanded": i,
          "aria-label": `More actions for ${e.name}`,
          title: "Hide similar, pin, versions",
          onClick: () => Ae(i ? "" : e.key),
          children: "⋯"
        }
      ),
      i && /* @__PURE__ */ o("span", { className: "ri-menu", role: "menu", children: [
        t.map(d),
        /* @__PURE__ */ n("span", { className: "ri-menu-label", role: "presentation", children: "This series" }),
        a.map(d)
      ] })
    ] });
  }, Jr = (e) => {
    const i = W.get(e.key);
    return i && e.source === "remote" && !e.onThisCrew ? `${i}. Hidden reports aren't copied from ${e.sourceName}. Turn the rule off under Hidden to read it here.` : void 0;
  }, Vr = (e) => T.has(e.key) ? /* @__PURE__ */ o("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => void Oe(e), children: "Open in browser" }),
    /* @__PURE__ */ n("button", { className: "ri-button primary", onClick: () => ke(e, () => Hi(e)), children: "Restore" })
  ] }) : /* @__PURE__ */ o("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => void Oe(e), children: "Open in browser" }),
    /* @__PURE__ */ o("button", { className: "ri-button", onClick: () => Qe(e), children: [
      "Mark ",
      N.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => ke(e, () => Ze(e)), children: j.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ n("button", { className: "ri-button danger", onClick: () => ke(e, () => Ki(e)), children: e.source === "local" ? "Delete" : "Remove" }),
    Yr(e)
  ] }), nr = Lr && /* @__PURE__ */ o("div", { className: "ri-banner", role: "alert", children: [
    /* @__PURE__ */ n("span", { children: Lr }),
    /* @__PURE__ */ n("button", { className: "ri-link", onClick: () => M(""), children: "Dismiss" })
  ] }), rn = Z && /* @__PURE__ */ o("div", { className: "ri-toast", children: [
    /* @__PURE__ */ n("span", { children: Z.message }),
    Z.undo && /* @__PURE__ */ n("button", { className: "ri-link", onClick: () => {
      var e;
      (e = Z.undo) == null || e.call(Z), qe(null);
    }, children: "Undo" })
  ] }, Z.id), Gr = /* @__PURE__ */ o(fe, { children: [
    /* @__PURE__ */ n("div", { className: "ri-sr-only", role: "status", "aria-live": "polite", children: Oi }),
    /* @__PURE__ */ n("div", { className: "ri-toast-region", role: "status", "aria-live": "polite", children: rn })
  ] });
  if (F === "cards" && $) {
    const e = le($, -1), i = le($, 1), t = E.findIndex((a) => a.key === $.key);
    return /* @__PURE__ */ o("div", { className: "ri-root ri-reader", children: [
      /* @__PURE__ */ n("style", { children: gi }),
      /* @__PURE__ */ o("header", { className: "ri-reader-header", children: [
        /* @__PURE__ */ n("button", { className: "ri-button", onClick: we, children: "← Back to inbox" }),
        /* @__PURE__ */ o("div", { className: "ri-pager", role: "group", "aria-label": "Move between reports", children: [
          /* @__PURE__ */ n("button", { className: "ri-button", disabled: !e, onClick: () => e && ce(e), "aria-label": "Previous report", title: "Previous (k)", children: "‹" }),
          t >= 0 && /* @__PURE__ */ o("span", { className: "ri-muted", children: [
            t + 1,
            " of ",
            E.length
          ] }),
          /* @__PURE__ */ n("button", { className: "ri-button", disabled: !i, onClick: () => i && ce(i), "aria-label": "Next report", title: "Next (j)", children: "›" })
        ] }),
        /* @__PURE__ */ o("div", { className: "ri-reader-title", children: [
          /* @__PURE__ */ n("h1", { children: $.name }),
          /* @__PURE__ */ o("p", { className: "ri-muted ri-meta", children: [
            Ye($),
            " ",
            [$.agent, sr($), (ni = pe($)) == null ? void 0 : ni.toLocaleString()].filter(Boolean).join(" · ")
          ] })
        ] }),
        Vr($)
      ] }),
      nr,
      /* @__PURE__ */ n("div", { className: "ri-reader-body", children: /* @__PURE__ */ n(mi, { report: $, onOpenInBrowser: () => void Oe($), hiddenNote: Jr($) }) }),
      Gr
    ] });
  }
  const Xr = _i && He !== null ? "Updating…" : He !== null ? `Updated ${pr(He, We)}` : "", Le = _.length === 0 ? "" : Y ? "Syncing remote sources…" : K !== null ? `Remote synced ${pr(K, We)}` : "", nn = [
    ee.trim() && `"${ee.trim()}"`,
    x !== "inbox" && pi[x],
    H !== "all" && H.replace(/^(agent|crew):/, "")
  ].filter((e) => !!e).join(" · "), tn = (e) => {
    const i = B.find((a) => a.id === e);
    if (!(i != null && i.error)) return null;
    const t = _.find((a) => a.id === e);
    return /* @__PURE__ */ o("div", { className: "ri-src-error", children: [
      /* @__PURE__ */ o("span", { children: [
        di(i.error, t),
        i.synced_at ? ` Showing the copy synced ${pr(i.synced_at * 1e3, We)}.` : ""
      ] }),
      /* @__PURE__ */ o("span", { className: "ri-src-error-actions", children: [
        e !== Fe && /* @__PURE__ */ n("button", { className: "ri-link-button", disabled: Y || !!i.syncing, onClick: () => void me(e), children: "Retry" }),
        /* @__PURE__ */ o("details", { children: [
          /* @__PURE__ */ n("summary", { children: "Details" }),
          /* @__PURE__ */ n("code", { children: i.error })
        ] })
      ] })
    ] });
  }, tr = _.filter(dr), an = (e) => e.replace(/^.*?(workspace-[^/]+\/reports)\/?$/, "$1"), Qr = (e, i, t, a) => Be.filter((d) => d.source_id === e && d.enabled).map((d) => {
    const s = `${d.agent} workspace`, g = (O) => () => S({ action: "set_folder", key: d.key, enabled: O });
    return {
      key: `ws:${d.key}`,
      crew: i,
      crewNote: t,
      location: s,
      path: an(d.path),
      statusId: a,
      remove: () => void ir(`ws:${d.key}`, `${i} · ${s}`, g(!1), g(!0))
    };
  }), ar = (e, i, t) => _.filter((a) => a.folder && (a.host || "") === e).map((a) => ({ key: a.id, crew: i, crewNote: t, location: "Folder", path: a.folder, statusId: a.id, remove: () => void Wr(a) })), Zr = (e, i) => async () => (he((await ge({ action: "set_feed_artifacts", id: e.id, enabled: i })).feeds), !0), ei = (e) => () => S({ action: "set_local_artifacts", enabled: e }), on = Array.from(new Set(_.filter((e) => e.folder && e.host && !tr.some((i) => i.host === e.host)).map((e) => e.host))), ri = [
    ...f.local_artifacts ? [{
      key: "artifacts:local",
      crew: "This crew",
      crewNote: "This computer",
      location: "Artifacts",
      path: "Artifact library",
      remove: () => void ir("artifacts:local", "This crew · Artifacts", ei(!1), ei(!0))
    }] : [],
    ...Qr(Fe, "This crew", "This computer", Fe),
    ...ar("", "This crew", "This computer"),
    ...tr.flatMap((e) => [
      ...e.artifacts !== !1 ? [{
        key: `artifacts:${e.id}`,
        crew: e.name,
        crewNote: e.host || "",
        location: "Artifacts",
        path: e.path || "Found automatically",
        statusId: e.id,
        remove: () => void ir(`artifacts:${e.id}`, `${e.name} · Artifacts`, Zr(e, !1), Zr(e, !0))
      }] : [],
      ...Qr(e.id, e.name, e.host || "", e.id),
      ...ar(e.host || "", e.name, e.host || "")
    ]),
    ...on.flatMap((e) => ar(e, e, "SSH host")),
    ..._.filter((e) => e.url).map((e) => ({
      key: e.id,
      crew: e.name,
      crewNote: "URL feed",
      location: "Feed",
      path: e.url,
      statusId: e.id,
      remove: () => void Wr(e)
    }))
  ], ii = /* @__PURE__ */ new Set(), sn = (e) => _.find((i) => i.id === e.id || i.name === e.feed), dn = Mr > 0 || x === "removed" ? ["inbox", "unread", "archived", "hidden", "removed"] : ["inbox", "unread", "archived", "hidden"];
  return /* @__PURE__ */ o("div", { className: "ri-root", ref: ki, children: [
    /* @__PURE__ */ n("style", { children: gi }),
    /* @__PURE__ */ o("header", { className: "ri-header", children: [
      /* @__PURE__ */ o("div", { children: [
        /* @__PURE__ */ n("h1", { children: "Report Inbox" }),
        /* @__PURE__ */ o("p", { className: "ri-status", children: [
          /* @__PURE__ */ o("span", { children: [
            Re.length,
            " ",
            Re.length === 1 ? "report" : "reports"
          ] }),
          Xr && /* @__PURE__ */ o("span", { children: [
            " · ",
            Xr
          ] }),
          Le && !Y && /* @__PURE__ */ o("span", { children: [
            " · ",
            Le
          ] }),
          Le && Y && /* @__PURE__ */ o("span", { className: "ri-syncing", children: [
            /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
            Le
          ] })
        ] })
      ] }),
      /* @__PURE__ */ o("div", { className: "ri-header-actions", children: [
        /* @__PURE__ */ o("div", { className: "ri-switch", role: "group", "aria-label": "Report layout", children: [
          /* @__PURE__ */ n("button", { className: F === "cards" ? "active" : "", "aria-pressed": F === "cards", onClick: () => mr("cards"), children: "Cards" }),
          /* @__PURE__ */ n("button", { className: F === "digest" ? "active" : "", "aria-pressed": F === "digest", onClick: () => mr("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ o(
          "button",
          {
            ref: vr,
            className: "ri-button",
            "aria-haspopup": "dialog",
            "aria-expanded": oe,
            "aria-label": ie.length > 0 ? `Settings, ${ie.length} ${ie.length === 1 ? "source" : "sources"} with errors` : "Settings",
            onClick: qr,
            children: [
              /* @__PURE__ */ n(cn, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
              "Settings",
              ie.length > 0 && /* @__PURE__ */ n("span", { className: "ri-badge", "aria-hidden": "true", children: ie.length })
            ]
          }
        ),
        /* @__PURE__ */ n(
          jn,
          {
            busy: zi || Y,
            label: _.length > 0 ? "Sync now" : "Refresh",
            onSync: () => void me()
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ o("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ n(
        "input",
        {
          className: "ri-search",
          value: ee,
          onChange: (e) => xr(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ n("div", { className: "ri-filters", role: "group", "aria-label": "Filter reports", children: dn.map((e) => /* @__PURE__ */ n("button", { className: x === e ? "active" : "", "aria-pressed": x === e, onClick: () => gr(e), children: e === "unread" ? `Unread (${Ee})` : e === "removed" ? `Removed (${Mr})` : e === "hidden" && ze > 0 ? `Hidden (${ze})` : pi[e] }, e)) }),
      /* @__PURE__ */ o("div", { className: "ri-bulk", children: [
        x !== "removed" && Je.length > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: Wi, children: "Mark all read" }),
        x === "inbox" && Ve.length > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: qi, children: "Archive read" })
      ] }),
      /* @__PURE__ */ o("select", { className: "ri-select", value: H, onChange: (e) => fr(e.target.value), "aria-label": "Show reports from", children: [
        /* @__PURE__ */ n("option", { value: "all", children: "From anyone" }),
        Pr.length > 1 && /* @__PURE__ */ n("optgroup", { label: "Crews", children: Pr.map((e) => /* @__PURE__ */ n("option", { value: `crew:${e}`, children: e }, e)) }),
        /* @__PURE__ */ n("optgroup", { label: "Agents", children: Fi.map((e) => /* @__PURE__ */ n("option", { value: `agent:${e}`, children: e }, e)) })
      ] })
    ] }),
    oe && /* @__PURE__ */ n(Mn, { root: wi, notice: nr, onClose: Qi, children: /* @__PURE__ */ o("section", { className: "ri-sources", children: [
      /* @__PURE__ */ n("h3", { className: "ri-sources-heading", id: "ri-sources-title", children: "Sources" }),
      V ? /* @__PURE__ */ o("p", { className: "ri-muted ri-syncing", children: [
        /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
        " Loading sources…"
      ] }) : ri.length === 0 ? /* @__PURE__ */ n("p", { className: "ri-muted ri-src-empty", children: "No sources. Add one to start collecting reports." }) : /* @__PURE__ */ o("div", { className: "ri-src-list", children: [
        /* @__PURE__ */ o("div", { className: "ri-src-row ri-src-head", "aria-hidden": "true", children: [
          /* @__PURE__ */ n("span", { children: "Crew" }),
          /* @__PURE__ */ n("span", { children: "Location" }),
          /* @__PURE__ */ n("span", {})
        ] }),
        /* @__PURE__ */ n("ul", { "aria-labelledby": "ri-sources-title", children: ri.map((e) => {
          var d;
          const i = e.statusId, t = !!i && !ii.has(i);
          i && ii.add(i);
          const a = !!(i && ((d = B.find((s) => s.id === i)) != null && d.syncing));
          return /* @__PURE__ */ o("li", { className: "ri-src-row", children: [
            /* @__PURE__ */ o("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ n("span", { className: "ri-src-main", title: e.crew, children: e.crew }),
              /* @__PURE__ */ n("span", { className: "ri-src-sub", title: e.crewNote, children: e.crewNote })
            ] }),
            /* @__PURE__ */ o("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ o("span", { className: "ri-src-main", children: [
                e.location,
                a && /* @__PURE__ */ o("span", { className: "ri-src-syncing", children: [
                  /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
                  " Syncing…"
                ] })
              ] }),
              e.path && /* @__PURE__ */ n("span", { className: "ri-src-sub", title: e.path, children: e.path })
            ] }),
            /* @__PURE__ */ n(
              "button",
              {
                className: "ri-icon-ghost",
                "aria-label": `Remove ${e.crew} · ${e.location}`,
                title: "Remove",
                disabled: $i === e.key,
                onClick: e.remove,
                children: /* @__PURE__ */ n(ln, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
              }
            ),
            t && tn(i)
          ] }, e.key);
        }) })
      ] }),
      Ai ? /* @__PURE__ */ o("form", { className: "ri-feed-form", id: "ri-add-source-form", onSubmit: Vi, "aria-labelledby": "ri-add-source", children: [
        /* @__PURE__ */ o("div", { className: "ri-feed-form-head", children: [
          /* @__PURE__ */ n("strong", { id: "ri-add-source", children: "Add source" }),
          /* @__PURE__ */ n("button", { type: "button", className: "ri-button", onClick: rr, children: "Cancel" })
        ] }),
        /* @__PURE__ */ o("div", { className: "ri-field", children: [
          /* @__PURE__ */ n("label", { htmlFor: "ri-add-crew", children: "Crew" }),
          /* @__PURE__ */ o("select", { id: "ri-add-crew", ref: _r, value: ne.crew ? ne.crew.id : "local", onChange: (e) => Ni(e.target.value), children: [
            /* @__PURE__ */ n("option", { value: "local", children: "This crew" }),
            tr.map((e) => /* @__PURE__ */ n("option", { value: e.id, children: e.name }, e.id))
          ] })
        ] }),
        /* @__PURE__ */ o("div", { className: "ri-field", children: [
          /* @__PURE__ */ n("label", { htmlFor: "ri-add-where", children: "Location" }),
          /* @__PURE__ */ n("select", { id: "ri-add-where", value: ne.where, onChange: (e) => Si(e.target.value), children: ne.options.map((e) => /* @__PURE__ */ n("option", { value: e.value, disabled: e.disabled, children: e.label }, e.value)) })
        ] }),
        ne.where === "folder" && /* @__PURE__ */ o("label", { className: "ri-field", children: [
          /* @__PURE__ */ n("span", { children: "Folder path" }),
          /* @__PURE__ */ n(
            "input",
            {
              value: Ue,
              onChange: (e) => $r(e.target.value),
              placeholder: "~/reports",
              "aria-describedby": "ri-folder-help",
              autoComplete: "off",
              spellCheck: !1,
              required: !0
            }
          ),
          /* @__PURE__ */ o("small", { id: "ri-folder-help", children: [
            "Its ",
            /* @__PURE__ */ n("code", { children: ".html" }),
            " files show as reports."
          ] })
        ] }),
        /* @__PURE__ */ n("div", { className: "ri-feed-form-wide ri-feed-form-submit", children: /* @__PURE__ */ n("button", { className: "ri-button primary", type: "submit", disabled: Ke, "aria-busy": Ke, children: Ke ? "Adding…" : "Add" }) })
      ] }) : /* @__PURE__ */ o(
        "button",
        {
          ref: Tr,
          className: "ri-add-ghost",
          "aria-expanded": !1,
          "aria-controls": "ri-add-source-form",
          onClick: Ji,
          children: [
            /* @__PURE__ */ n(pn, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
            "Add source"
          ]
        }
      ),
      /* @__PURE__ */ n("h3", { className: "ri-sources-heading", children: "Auto-archive" }),
      /* @__PURE__ */ o("div", { className: "ri-auto-archive", children: [
        /* @__PURE__ */ o("label", { children: [
          "Archive read reports older than",
          /* @__PURE__ */ o(
            "select",
            {
              className: "ri-select",
              value: f.auto_archive_days,
              onChange: (e) => void S({ action: "set_auto_archive", days: Number(e.target.value) }),
              children: [
                /* @__PURE__ */ n("option", { value: 0, children: "Never" }),
                /* @__PURE__ */ n("option", { value: 1, children: "1 day" }),
                /* @__PURE__ */ n("option", { value: 3, children: "3 days" }),
                /* @__PURE__ */ n("option", { value: 7, children: "7 days" }),
                /* @__PURE__ */ n("option", { value: 30, children: "30 days" })
              ]
            }
          )
        ] }),
        /* @__PURE__ */ o("label", { className: "ri-check-row", children: [
          /* @__PURE__ */ n(
            "input",
            {
              type: "checkbox",
              checked: f.archive_superseded,
              onChange: (e) => void S({ action: "set_auto_archive", superseded: e.target.checked })
            }
          ),
          "Archive older reports in a series, including unread reports"
        ] }),
        /* @__PURE__ */ n("p", { className: "ri-helper", children: "Runs while Report Inbox is open. Manually unarchived reports stay." })
      ] }),
      Ge !== "unsupported" && /* @__PURE__ */ o(fe, { children: [
        /* @__PURE__ */ n("h3", { className: "ri-sources-heading", children: "Desktop notifications" }),
        /* @__PURE__ */ o("div", { className: "ri-notify-row", children: [
          /* @__PURE__ */ n("span", { children: "Notify me about new reports while this page is open." }),
          Ge === "default" ? /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => void Bi(), children: "Turn on" }) : /* @__PURE__ */ n("span", { className: "ri-muted", children: Ge === "granted" ? "On — manage in browser site permissions" : "Blocked — allow in browser site permissions" })
        ] })
      ] })
    ] }) }),
    !oe && nr,
    ie.length > 0 && !oe && /* @__PURE__ */ o("div", { className: "ri-banner warning", children: [
      /* @__PURE__ */ n("span", { children: v.length === 1 ? /* @__PURE__ */ o(fe, { children: [
        /* @__PURE__ */ o("strong", { children: [
          v[0].feed,
          ":"
        ] }),
        " ",
        di(v[0].error, sn(v[0])),
        " Its reports may be out of date."
      ] }) : /* @__PURE__ */ o(fe, { children: [
        ie.length,
        " remote sources couldn't sync (",
        ie.join(", "),
        "). Their reports may be out of date."
      ] }) }),
      /* @__PURE__ */ n("button", { className: "ri-link", onClick: qr, children: "View sources" })
    ] }),
    x === "hidden" && /* @__PURE__ */ o("section", { className: "ri-panel", "aria-labelledby": "ri-hidden-title", children: [
      /* @__PURE__ */ o("div", { className: "ri-panel-head", children: [
        /* @__PURE__ */ n("strong", { id: "ri-hidden-title", children: "What's hidden" }),
        /* @__PURE__ */ o("span", { className: "ri-muted", children: [
          ze,
          " ",
          ze === 1 ? "report" : "reports",
          " hidden"
        ] })
      ] }),
      f.rules.length === 0 ? /* @__PURE__ */ n("p", { className: "ri-muted", children: "No hide rules yet. Use the ⋯ menu on a report to hide similar ones." }) : /* @__PURE__ */ n("ul", { className: "ri-rules", children: f.rules.map((e) => {
        const i = A.filter((t) => oi([{ ...e, enabled: !0 }], t)).length;
        return /* @__PURE__ */ o("li", { children: [
          /* @__PURE__ */ o("label", { children: [
            /* @__PURE__ */ n(
              "input",
              {
                type: "checkbox",
                checked: e.enabled,
                onChange: (t) => void S({ action: "toggle_rule", id: e.id, enabled: t.target.checked })
              }
            ),
            /* @__PURE__ */ n("span", { className: "ri-rule-type", children: En[e.type] }),
            fn(or(e))
          ] }),
          /* @__PURE__ */ o("span", { className: "ri-muted", children: [
            i,
            " ",
            i === 1 ? "report" : "reports"
          ] }),
          /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: () => void S({ action: "remove_rule", id: e.id }), children: "Delete rule" })
        ] }, e.id);
      }) }),
      /* @__PURE__ */ o("fieldset", { className: "ri-kinds", children: [
        /* @__PURE__ */ n("legend", { children: "Show these artifact types" }),
        li.map((e) => /* @__PURE__ */ o("label", { children: [
          /* @__PURE__ */ n(
            "input",
            {
              type: "checkbox",
              checked: f.kinds.includes(e.kind),
              onChange: (i) => {
                const t = i.target.checked ? [...f.kinds, e.kind] : f.kinds.filter((a) => a !== e.kind);
                S({ action: "set_kinds", kinds: t }).then(() => R());
              }
            }
          ),
          e.label
        ] }, e.kind)),
        /* @__PURE__ */ o("p", { className: "ri-muted", children: [
          "Reports tagged ",
          Pe,
          " always show, whatever their type."
        ] })
      ] })
    ] }),
    !V && jr.length > 0 && (x === "inbox" || x === "unread") && /* @__PURE__ */ n("section", { className: "ri-suggestions", "aria-label": "Suggestions", children: jr.map((e) => /* @__PURE__ */ o("div", { className: "ri-suggestion", children: [
      /* @__PURE__ */ n("span", { children: e.text }),
      /* @__PURE__ */ n("span", { className: "ri-suggestion-actions", children: e.actions.map((i, t) => /* @__PURE__ */ n("button", { className: t === 0 ? "ri-button primary" : "ri-button", onClick: i.run, children: i.label }, i.label)) })
    ] }, e.id)) }),
    V ? /* @__PURE__ */ n("div", { className: "ri-empty", children: "Loading reports…" }) : E.length === 0 ? x === "hidden" && !ee.trim() && H === "all" ? /* @__PURE__ */ o("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "Nothing hidden" }),
      /* @__PURE__ */ n("p", { children: "Reports you hide with a rule show up here." })
    ] }) : x === "removed" && !ee.trim() && H === "all" ? /* @__PURE__ */ o("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "Nothing removed" }),
      /* @__PURE__ */ n("p", { children: "Remote reports you remove show up here, so you can restore them." })
    ] }) : Mi ? ji ? /* @__PURE__ */ o("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "No reports match" }),
      /* @__PURE__ */ o("p", { children: [
        "Nothing matches ",
        nn,
        "."
      ] }),
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: Gi, children: "Clear filters" })
    ] }) : /* @__PURE__ */ o("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "You're all caught up" }),
      /* @__PURE__ */ n("p", { children: "Every report is archived. Find them under Archived." })
    ] }) : /* @__PURE__ */ o("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "No reports yet" }),
      /* @__PURE__ */ n("p", { children: "Any HTML an agent saves to Artifacts shows up here." })
    ] }) : F === "cards" ? /* @__PURE__ */ n("div", { className: "ri-cards-layout", children: /* @__PURE__ */ n("section", { className: "ri-grid", children: E.map((e, i) => {
      var y, D;
      const t = N.has(e.key), a = !t && Dr.has(e.key), d = sr(e), s = e.description || e.snippet, g = te(e), O = i === 0 || te(E[i - 1]) !== g, U = O && x !== "hidden" && x !== "removed" ? (Pi.get(g) || 1) - 1 : 0, p = W.get(e.key);
      return /* @__PURE__ */ o("article", { className: `ri-card${!O && ve.has(g) ? " earlier" : ""}`, children: [
        /* @__PURE__ */ o("span", { className: "ri-card-top", children: [
          Ye(e),
          /* @__PURE__ */ n("span", { className: "ri-card-agent", children: [e.agent, d].filter(Boolean).join(" · ") }),
          /* @__PURE__ */ n("span", { className: "ri-card-when", children: In(pe(e)) }),
          !T.has(e.key) && Yr(e)
        ] }),
        /* @__PURE__ */ o(
          "button",
          {
            className: `ri-card-open${t ? "" : " unread"}`,
            "data-report-key": e.key,
            onFocus: () => br(e.key),
            onClick: () => ce(e),
            children: [
              !t && /* @__PURE__ */ o(fe, { children: [
                /* @__PURE__ */ n("span", { className: "ri-dot", "aria-hidden": "true" }),
                /* @__PURE__ */ n("span", { className: "ri-sr-only", children: "Unread: " })
              ] }),
              Sn(e.name),
              a && /* @__PURE__ */ n("span", { className: "ri-updated", children: "Updated" })
            ]
          }
        ),
        p ? /* @__PURE__ */ n("span", { className: "ri-card-reason", children: p }) : s && /* @__PURE__ */ n("span", { className: "ri-card-summary", children: s }),
        (U > 0 || O && ((y = f.series[g]) == null ? void 0 : y.pinned)) && /* @__PURE__ */ o("span", { className: "ri-card-foot", children: [
          U > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", "aria-expanded": ve.has(g), onClick: () => Zi(g), children: ve.has(g) ? "Hide earlier" : `${U} earlier` }),
          O && ((D = f.series[g]) == null ? void 0 : D.pinned) && /* @__PURE__ */ n("span", { className: "ri-pinned", children: "Pinned" })
        ] })
      ] }, e.key);
    }) }) }) : /* @__PURE__ */ n("main", { className: "ri-digest", children: Xi.map((e) => /* @__PURE__ */ o("section", { children: [
      /* @__PURE__ */ n("h2", { className: "ri-day", children: e.label }),
      e.items.map((i) => {
        const t = xe === i.key;
        return /* @__PURE__ */ o(
          "details",
          {
            className: "ri-digest-item",
            open: t,
            onToggle: (a) => {
              a.currentTarget.open ? ($e(i.key), N.has(i.key) || I("read", i.key)) : t && $e("");
            },
            children: [
              /* @__PURE__ */ n("summary", { "data-report-key": i.key, onFocus: () => br(i.key), children: /* @__PURE__ */ o("span", { children: [
                /* @__PURE__ */ o("span", { className: "ri-digest-title", children: [
                  !N.has(i.key) && /* @__PURE__ */ n("span", { className: "ri-dot" }),
                  i.name,
                  !N.has(i.key) && Dr.has(i.key) && /* @__PURE__ */ n("span", { className: "ri-updated", children: "Updated" })
                ] }),
                /* @__PURE__ */ o("span", { className: "ri-muted ri-meta", children: [
                  Ye(i),
                  " ",
                  [i.agent, sr(i), hr(pe(i))].filter(Boolean).join(" · ")
                ] }),
                (i.description || i.snippet) && /* @__PURE__ */ n("span", { className: "ri-digest-summary", children: i.description || i.snippet })
              ] }) }),
              /* @__PURE__ */ o("div", { className: "ri-digest-body", children: [
                Vr(i),
                t && /* @__PURE__ */ n(mi, { report: i, onOpenInBrowser: () => void Oe(i), hiddenNote: Jr(i) })
              ] })
            ]
          },
          i.key
        );
      })
    ] }, e.label)) }),
    !V && /* @__PURE__ */ n("p", { className: "ri-hint", children: /* @__PURE__ */ n("button", { className: "ri-link-button", "aria-expanded": Ce, onClick: () => be((e) => !e), children: "Keyboard shortcuts" }) }),
    Ce && /* @__PURE__ */ o("div", { className: "ri-shortcuts", role: "region", "aria-label": "Keyboard shortcuts", children: [
      /* @__PURE__ */ n("strong", { children: "Keyboard shortcuts" }),
      /* @__PURE__ */ o("dl", { children: [
        /* @__PURE__ */ o("dt", { children: [
          /* @__PURE__ */ n("kbd", { children: "j" }),
          " ",
          /* @__PURE__ */ n("kbd", { children: "k" })
        ] }),
        /* @__PURE__ */ n("dd", { children: "Next / previous report" }),
        /* @__PURE__ */ n("dt", { children: /* @__PURE__ */ n("kbd", { children: "Enter" }) }),
        /* @__PURE__ */ n("dd", { children: "Open" }),
        /* @__PURE__ */ n("dt", { children: /* @__PURE__ */ n("kbd", { children: "e" }) }),
        /* @__PURE__ */ n("dd", { children: "Archive" }),
        /* @__PURE__ */ n("dt", { children: /* @__PURE__ */ n("kbd", { children: "u" }) }),
        /* @__PURE__ */ n("dd", { children: "Mark read / unread" }),
        /* @__PURE__ */ n("dt", { children: /* @__PURE__ */ n("kbd", { children: "Esc" }) }),
        /* @__PURE__ */ n("dd", { children: "Back" }),
        /* @__PURE__ */ n("dt", { children: /* @__PURE__ */ n("kbd", { children: "?" }) }),
        /* @__PURE__ */ n("dd", { children: "Show or hide this list" })
      ] }),
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => be(!1), children: "Close" })
    ] }),
    Gr
  ] });
}
const gi = `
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
.ri-notify-row { display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px 12px; }
.ri-notify-row .ri-muted { font-size:12px; }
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
.ri-day { margin:24px 0 10px; color:var(--muted); font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.08em; }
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
  qn as default
};
