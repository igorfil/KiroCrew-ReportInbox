import { jsxs as s, jsx as n, Fragment as ke } from "react/jsx-runtime";
import { useAppApi as mi } from "@kirocrew/app-sdk";
import { Settings as an, Trash2 as sn, Plus as on, RefreshCw as dn, X as cn } from "lucide-react";
import { useState as u, useRef as G, useCallback as m, useEffect as D, useMemo as R } from "react";
const Pe = "report-inbox", ni = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?", ti = "(?:st|nd|rd|th)?", ln = [
  new RegExp(`\\b${ni}\\s*\\d{1,2}${ti}(?:\\s*[-–—]\\s*(?:${ni}\\s*)?\\d{1,2}${ti})?(?:,?\\s*\\d{4})?`, "gi"),
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g,
  /\d+/g
];
function Me(r) {
  return ln.reduce((l, b) => l.replace(b, " "), r.toLowerCase()).replace(/[\W_]+/g, " ").trim() || r.trim().toLowerCase();
}
function te(r) {
  return `${r.sourceName}|${r.agent}|${Me(r.name)}`;
}
function pn(r, c) {
  return c === "agent" ? r.agent : c === "crew" ? r.sourceName : c === "kind" ? r.kind : Me(r.name);
}
function ai(r, c) {
  return r.find((l) => l.enabled && pn(c, l.type) === l.value) || null;
}
function ar(r) {
  return r.type === "agent" ? `reports from the agent ${r.value}` : r.type === "crew" ? `everything from ${r.value}` : r.type === "kind" ? `all ${r.value} artifacts` : `reports titled like "${r.value}"`;
}
function un(r) {
  return r.charAt(0).toUpperCase() + r.slice(1);
}
const hn = "(deleted session)", mn = /* @__PURE__ */ new Set([Pe, "goal-report", "report", "reports", "weekly", "daily", "monthly", "dashboard", "summary"]);
function gn(r) {
  var C, U;
  const c = r.tags || [], l = (C = c.find((k) => k.startsWith("agent:"))) == null ? void 0 : C.slice(6), b = (U = /member-([a-z0-9][a-z0-9-]*[a-z0-9])/i.exec(r.session_key || "")) == null ? void 0 : U[1], h = r.session_title !== hn ? r.session_title : "", v = c.find((k) => !mn.has(k) && !k.includes(":"));
  return l || b || h || v || "Unknown agent";
}
function fn(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: gn(r),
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
function xn(r) {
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
function bn(r) {
  const c = /* @__PURE__ */ new Set();
  return r.filter((l) => l.contentToken ? c.has(l.contentToken) ? !1 : (c.add(l.contentToken), !0) : !0);
}
const yn = {
  cron: "Scheduled",
  schedule: "Scheduled",
  scheduled: "Scheduled",
  chat: "Chat",
  session: "Chat"
};
function sr(r) {
  var l;
  const c = (l = r.run) == null ? void 0 : l.trim();
  return !c || c === r.agent ? "" : yn[c.toLowerCase()] || c.charAt(0).toUpperCase() + c.slice(1);
}
function pe(r) {
  const c = r.updated_at || r.created_at;
  if (!c) return null;
  const l = new Date(c);
  return Number.isNaN(l.getTime()) ? null : l;
}
function vn(r) {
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
function wn(r, c, l) {
  const b = new Set(l), h = (C) => C.filter((U) => !b.has(U)), v = (C) => [...h(C), ...l];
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
function kn(r) {
  if (!r) return "the source";
  if (r.host) return r.host;
  if (r.folder) return r.folder;
  try {
    return new URL(r.url || "").hostname;
  } catch {
    return r.name;
  }
}
const Nn = [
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
function oi(r, c) {
  const l = kn(c), b = Nn.find(([h]) => h.test(r));
  return b ? b[1](l) : `Couldn't sync ${l}.`;
}
function Sn(r) {
  return /<script\b/i.test(r);
}
function or(r) {
  return !!r.host && !r.folder;
}
function gi(r) {
  return Array.from(r).reduce((c, l) => (c * 31 + l.charCodeAt(0)) % 360, 7);
}
const W = "/apps/report-inbox/api", Fe = "workspaces", fi = "report-inbox:view", pr = "report-inbox:first-open", dr = "report-inbox:kept", di = [
  { kind: "html", label: "HTML pages" },
  { kind: "dashboard", label: "Dashboards" },
  { kind: "widget", label: "Widgets" }
], $n = { read: [], archived: [], deleted: [], updated: [] }, cr = {
  kinds: ["html", "dashboard"],
  rules: [],
  series: {},
  known_agents: [],
  dismissed: [],
  auto_archive_days: 0,
  archive_superseded: !1,
  auto_folders: !0,
  local_artifacts: !0
}, Cn = 5e3, ci = { inbox: "Inbox", unread: "Unread", archived: "Archived", removed: "Removed", hidden: "Hidden" }, An = { agent: "Agent", title: "Title", crew: "Crew", kind: "Type" }, li = [222, 142, 24, 280, 340, 190, 45, 0];
function De(r) {
  try {
    const c = JSON.parse(localStorage.getItem(r) || "[]");
    return Array.isArray(c) ? c.filter((l) => typeof l == "string") : [];
  } catch {
    return [];
  }
}
function xi(r, c) {
  try {
    localStorage.setItem(r, JSON.stringify(c.slice(-500)));
  } catch {
  }
}
function Tn(r) {
  const c = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), l = De(pr);
  l.some((b) => b.startsWith(`${c}
`)) || xi(pr, [...l, `${c}
${te(r)}`]);
}
function bi(r) {
  if (!r) return "Earlier";
  const c = /* @__PURE__ */ new Date(), l = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), b = Math.round((l(c) - l(r)) / 864e5);
  return b === 0 ? "Today" : b === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === c.getFullYear() ? void 0 : "numeric"
  });
}
function ur(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function lr(r, c) {
  const l = Math.floor((c - r) / 6e4);
  return l < 1 ? "just now" : l < 60 ? `${l} min ago` : `at ${ur(new Date(r))}`;
}
function _n(r) {
  if (!r) return "";
  const c = bi(r);
  return c === "Today" ? ur(r) : c === "Yesterday" ? c : r.toLocaleDateString(void 0, { month: "short", day: "numeric" });
}
function Rn() {
  try {
    return localStorage.getItem(fi) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function pi(r) {
  var c;
  (c = document.querySelector(`[data-report-key="${window.CSS.escape(r)}"]`)) == null || c.focus();
}
function En(r) {
  return r instanceof HTMLElement && !!r.closest('input, textarea, select, [contenteditable="true"]');
}
function zn({ report: r, hue: c }) {
  const l = r.source === "remote" && !r.onThisCrew;
  return /* @__PURE__ */ n(
    "span",
    {
      className: `ri-crew${l ? " remote" : ""}`,
      style: l ? { "--ri-crew-hue": c ?? gi(r.sourceName) } : void 0,
      title: l ? `From the ${r.sourceName} crew` : "From this crew",
      children: r.sourceName
    }
  );
}
const Ln = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
function In(r) {
  const [c, l] = u(null);
  return D(() => {
    if (!r) return;
    const b = () => l(r.getBoundingClientRect());
    b();
    const h = new ResizeObserver(b);
    return h.observe(r), window.addEventListener("resize", b), () => {
      h.disconnect(), window.removeEventListener("resize", b);
    };
  }, [r]), c ? { top: c.top, left: c.left, width: c.width, height: c.height } : { inset: 0 };
}
function On({ root: r, notice: c, onClose: l, children: b }) {
  const h = G(null), v = G(null), C = In(r);
  return D(() => {
    var k;
    (k = v.current) == null || k.focus();
  }, []), /* @__PURE__ */ n("div", { className: "ri-modal-layer", style: C, children: /* @__PURE__ */ s("div", { ref: h, className: "ri-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ri-settings-title", onKeyDown: (k) => {
    if (k.key === "Escape") {
      k.preventDefault(), l();
      return;
    }
    if (k.key !== "Tab" || !h.current) return;
    const j = Array.from(h.current.querySelectorAll(Ln)).filter((A) => A.offsetParent !== null);
    if (j.length === 0) return;
    const ae = j[0], q = j[j.length - 1], ue = document.activeElement;
    k.shiftKey && (ue === ae || ue === v.current) ? (k.preventDefault(), q.focus()) : !k.shiftKey && ue === q && (k.preventDefault(), ae.focus());
  }, children: [
    /* @__PURE__ */ s("div", { className: "ri-modal-head", children: [
      /* @__PURE__ */ n("h2", { id: "ri-settings-title", ref: v, tabIndex: -1, children: "Settings" }),
      /* @__PURE__ */ n("button", { className: "ri-button ri-modal-close", "aria-label": "Close settings", onClick: l, children: /* @__PURE__ */ n(cn, { size: 16, strokeWidth: 2, "aria-hidden": "true" }) })
    ] }),
    c,
    /* @__PURE__ */ n("div", { className: "ri-modal-body", children: b })
  ] }) });
}
function Fn({ busy: r, label: c, onSync: l }) {
  const [b, h] = u(!1), v = r ? "Syncing…" : c;
  return /* @__PURE__ */ s("span", { className: "ri-tip-anchor", onMouseEnter: () => h(!0), onMouseLeave: () => h(!1), children: [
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
        children: r ? /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }) : /* @__PURE__ */ n(dn, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
      }
    ),
    b && /* @__PURE__ */ n("span", { className: "ri-tip", "aria-hidden": "true", children: v })
  ] });
}
function Dn({ title: r, html: c }) {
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
function ui({ report: r, onOpenInBrowser: c, hiddenNote: l }) {
  const b = mi(), [h, v] = u(""), [C, U] = u(""), k = r.source === "remote" ? `${W}/remote-reports/${encodeURIComponent(r.remoteSource || "")}/${encodeURIComponent(r.remoteId || "")}` : `/api/artifacts/${encodeURIComponent(r.slug || r.key)}`;
  return D(() => {
    let j = !0;
    return v(""), U(""), b.get(k).then((ae) => {
      j && v(ae.content || ae.html || "<p>This report is empty.</p>");
    }).catch(() => {
      j && U("Could not load this report.");
    }), () => {
      j = !1;
    };
  }, [b, k]), C && l ? /* @__PURE__ */ n("p", { className: "ri-muted ri-hidden-note", children: l }) : C ? /* @__PURE__ */ n("p", { className: "ri-error", children: C }) : h ? /* @__PURE__ */ s(ke, { children: [
    Sn(h) && /* @__PURE__ */ s("div", { className: "ri-notice", children: [
      /* @__PURE__ */ n("span", { children: "This report uses scripts, which can't run here, so parts of it may be missing." }),
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: c, children: "Open in browser" })
    ] }),
    /* @__PURE__ */ n(Dn, { title: r.name, html: h })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-frame ri-frame-loading", role: "status", children: [
    /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
    "Loading report…"
  ] });
}
function Bn() {
  var ii;
  const r = mi(), [c, l] = u([]), [b, h] = u([]), [v, C] = u([]), [U, k] = u([]), [j, ae] = u(null), [q, ue] = u(!1), [A, he] = u([]), [Y, Ne] = u($n), [O, hr] = u(Rn), [x, mr] = u("inbox"), [B, gr] = u("all"), [Z, fr] = u(""), [X, Se] = u(""), [fe, $e] = u(""), [Ue, xr] = u(""), [se, br] = u(!1), [yi, vi] = u(null), yr = G(null), vr = G(null), [wr, wi] = u("local"), [kr, ki] = u("artifacts"), [Ni, Nr] = u(""), [je, Sr] = u(""), [Be, Si] = u([]), [Ke, $r] = u(!1), [$i, Cr] = u(!1), Ar = G(null), Tr = G(null), [ee, Ci] = u(!0), [Ai, _r] = u(!1), [Ti, _i] = u(0), [Ri, Rr] = u(!1), [He, Er] = u(null), [We, Ei] = u(() => Date.now()), [zi, zr] = u(""), [Q, qe] = u(null), [Ce, xe] = u(!1), [f, Lr] = u(cr), [be, Ae] = u(""), [ye, Li] = u(() => /* @__PURE__ */ new Set()), [Ir, P] = u(""), Te = G(null), Or = G(Y);
  Or.current = Y;
  const _e = m((e) => {
    e ? (h((Array.isArray(e.reports) ? e.reports : []).map(xn)), C(Array.isArray(e.errors) ? e.errors : []), k(Array.isArray(e.sources) ? e.sources : []), Si(Array.isArray(e.auto_folders) ? e.auto_folders : []), ae(typeof e.fetched_at == "number" ? e.fetched_at * 1e3 : null), ue(!!e.refreshing)) : (C([{ feed: "Remote sources", error: "Could not load remote reports." }]), ue(!1)), _i((i) => i + 1);
  }, []), T = m(() => {
    if (Te.current) return Te.current;
    const e = (async () => {
      _r(!0);
      const i = await r.get(`${W}/prefs`).catch(() => null), t = { ...cr, ...i || {} }, a = t.local_artifacts === !1 ? [] : [
        `/api/artifacts?tag=${Pe}&snippet=1`,
        ...t.kinds.map((M) => `/api/artifacts?kind=${encodeURIComponent(M)}&snippet=1`)
      ], [d, o, g, I] = await Promise.all([
        Promise.all(a.map((M) => r.get(M).catch(() => null))),
        r.get(`${W}/state`).catch(() => null),
        r.get(`${W}/config`).catch(() => null),
        r.get(`${W}/remote-reports`).catch(() => null)
      ]);
      if (i && Lr(t), a.length === 0)
        l([]), Er(Date.now());
      else if (d.some(Boolean)) {
        const M = /* @__PURE__ */ new Map();
        d.forEach((p) => (Array.isArray(p == null ? void 0 : p.artifacts) ? p.artifacts : []).forEach((y) => M.set(y.slug, y))), l(Array.from(M.values()).filter((p) => di.some((y) => y.kind === (p.kind || "html"))).map(fn)), Er(Date.now()), P("");
      } else
        P("Could not load local reports. Check that Report Inbox is enabled.");
      o && Ne(si(o)), g && he(Array.isArray(g.feeds) ? g.feeds : []), _e(I), Ci(!1), _r(!1);
    })().finally(() => {
      Te.current = null;
    });
    return Te.current = e, e;
  }, [r, _e]), me = m(async (e) => {
    Rr(!0), zr("Syncing…");
    const i = await r.request(`${W}/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(e ? { id: e } : {})
    }).catch(() => null);
    i && _e(i), await T(), Rr(!1), zr(i ? "Reports updated." : "");
  }, [r, _e, T]);
  D(() => {
    T();
  }, [T]), D(() => {
    const e = window.setInterval(() => {
      T();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [T]), D(() => {
    if (!q) return;
    const e = window.setTimeout(() => {
      T();
    }, 3e3);
    return () => window.clearTimeout(e);
  }, [T, q, Ti]), D(() => {
    const e = window.setInterval(() => Ei(Date.now()), 15e3);
    return () => window.clearInterval(e);
  }, []), D(() => {
    try {
      localStorage.setItem(fi, O);
    } catch {
    }
  }, [O]), D(() => {
    if (!Q) return;
    const e = window.setTimeout(() => qe(null), Cn);
    return () => window.clearTimeout(e);
  }, [Q]);
  const E = R(() => bn([...c, ...b].sort(
    (e, i) => {
      var t, a;
      return (((t = pe(i)) == null ? void 0 : t.getTime()) || 0) - (((a = pe(e)) == null ? void 0 : a.getTime()) || 0);
    }
  )), [c, b]), S = R(() => new Set(Y.read), [Y.read]), J = R(() => new Set(Y.archived), [Y.archived]), z = R(() => new Set(Y.deleted), [Y.deleted]), Fr = R(() => new Set(Y.updated), [Y.updated]), re = R(() => {
    const e = /* @__PURE__ */ new Map();
    return E.filter((i) => !z.has(i.key)).forEach((i) => {
      const t = te(i);
      e.set(t, [...e.get(t) || [], i]);
    }), e;
  }, [E, z]), K = R(() => {
    const e = /* @__PURE__ */ new Map();
    return E.forEach((i) => {
      const t = ai(f.rules, i);
      t && e.set(i.key, `Hidden: ${ar(t)}`);
    }), re.forEach((i, t) => {
      var d;
      const a = ((d = f.series[t]) == null ? void 0 : d.keep) || 0;
      a !== 0 && i.slice(a).forEach((o) => {
        e.has(o.key) || e.set(o.key, a === 1 ? "Older version: this series shows only the latest" : `Older version: this series shows the latest ${a}`);
      });
    }), e;
  }, [E, re, f.rules, f.series]), H = R(() => E.filter((e) => !K.has(e.key)), [E, K]), Ii = R(() => Array.from(new Set(H.map((e) => e.agent))).sort(), [H]), Dr = R(() => Array.from(new Set(H.map((e) => e.sourceName))).sort(), [H]), Oi = m((e) => {
    const i = A.findIndex((t) => t.name === e);
    return i >= 0 ? li[i % li.length] : gi(e);
  }, [A]), Ye = (e) => /* @__PURE__ */ n(zn, { report: e, hue: Oi(e.sourceName) }), oe = R(() => {
    const e = Z.trim().toLowerCase();
    return (x === "hidden" ? E.filter((t) => K.has(t.key)) : x === "removed" ? E : H).filter((t) => {
      const a = z.has(t.key);
      if (x === "removed" ? !a : a) return !1;
      const d = J.has(t.key);
      return x !== "removed" && x !== "hidden" && (x === "archived" ? !d : d) || x === "unread" && S.has(t.key) || B.startsWith("agent:") && t.agent !== B.slice(6) || B.startsWith("crew:") && t.sourceName !== B.slice(5) ? !1 : e ? `${t.name} ${t.description || ""} ${t.snippet || ""} ${t.agent} ${t.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [E, H, K, z, J, S, x, B, Z]), Fi = R(() => {
    const e = /* @__PURE__ */ new Map();
    return oe.forEach((i) => e.set(te(i), (e.get(te(i)) || 0) + 1)), e;
  }, [oe]), _ = R(() => {
    if (O !== "cards" || x === "hidden" || x === "removed") return oe;
    const e = /* @__PURE__ */ new Map();
    oe.forEach((t) => {
      const a = te(t);
      e.set(a, [...e.get(a) || [], t]);
    });
    const i = (t) => {
      var a;
      return (a = f.series[t]) != null && a.pinned ? 1 : 0;
    };
    return Array.from(e.entries()).sort(([t], [a]) => i(a) - i(t)).flatMap(([t, a]) => ye.has(t) ? a : a.slice(0, 1));
  }, [oe, O, x, f.series, ye]), $ = E.find((e) => e.key === X) || null, Re = H.filter((e) => !z.has(e.key)), Ee = Re.filter((e) => !J.has(e.key) && !S.has(e.key)).length, Pr = E.filter((e) => z.has(e.key)).length, ze = E.filter((e) => K.has(e.key) && !z.has(e.key)).length, Di = Re.length > 0, Pi = Z.trim() !== "" || B !== "all" || x !== "inbox", ie = Array.from(new Set(v.map((e) => e.feed))), Je = x === "hidden" ? [] : oe.filter((e) => !S.has(e.key)), Ve = oe.filter((e) => S.has(e.key));
  D(() => {
    document.title = Ee > 0 ? `(${Ee}) Report Inbox` : "Report Inbox";
  }, [Ee]);
  const w = m((e, i) => {
    qe({ id: Date.now(), message: e, undo: i });
  }, []), V = m(async (e, i) => {
    if (i.length === 0) return !0;
    const t = Or.current;
    Ne((a) => wn(a, e, i));
    try {
      const a = i.length === 1 ? { action: e, key: i[0] } : { action: `${e}_many`, keys: i }, d = await r.request(`${W}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a)
      });
      return Ne(si(d)), P(""), !0;
    } catch {
      return Ne(t), P("Could not save that change. Try again."), !1;
    }
  }, [r]), L = m(
    (e, i) => V(e, [i]),
    [V]
  ), N = m(async (e) => {
    try {
      const i = await r.request(`${W}/prefs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e)
      }), t = { ...cr, ...i };
      return Lr(t), t;
    } catch {
      return P("Could not save that setting. Try again."), null;
    }
  }, [r]), de = m(async (e, i) => {
    const t = await N({ action: "add_rule", type: e, value: i }), a = t == null ? void 0 : t.rules.find((d) => d.type === e && d.value === i);
    a && (X && Se(""), w(`Hiding ${ar(a)}.`, () => void N({ action: "remove_rule", id: a.id })));
  }, [N, X, w]), Le = m(async (e, i, t) => {
    const a = f.series[e] || { keep: 0, pinned: !1 };
    await N({ action: "set_series", key: e, ...i }) && w(t, () => void N({ action: "set_series", key: e, ...a }));
  }, [N, f.series, w]), Ge = m((e) => {
    N({ action: "dismiss", value: e });
  }, [N]), Mr = R(() => {
    const e = new Set(f.dismissed), i = new Set(f.known_agents), t = H.filter((p) => !z.has(p.key)), a = /* @__PURE__ */ new Map();
    t.forEach((p) => a.set(p.agent, [...a.get(p.agent) || [], p]));
    const d = Array.from(a.entries()).filter(([p, y]) => !i.has(p) && !e.has(`agent:${p}`) && y.every((F) => !F.tagged)).map(([p, y]) => ({
      id: `agent:${p}`,
      text: `New agent: ${p} published ${y.length === 1 ? "a report" : `${y.length} reports`}. Keep showing its reports?`,
      actions: [
        { label: "Keep", run: () => void N({ action: "keep_agent", value: p }) },
        { label: "Hide", run: () => void de("agent", p) }
      ]
    })), o = Array.from(re.entries()).map(([p, y]) => ({ key: p, items: y, skipped: y.filter((F) => J.has(F.key) && !S.has(F.key)).length })).filter(({ key: p, items: y, skipped: F }) => F >= 3 && !e.has(`ignored:${p}`) && !K.has(y[0].key)).map(({ key: p, items: y, skipped: F }) => ({
      id: `ignored:${p}`,
      text: `You archived ${F} "${y[0].name}" reports without opening them. Hide this series?`,
      actions: [
        { label: "Hide", run: () => void de("title", Me(y[0].name)) },
        { label: "Keep showing", run: () => Ge(`ignored:${p}`) }
      ]
    })), g = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), I = /* @__PURE__ */ new Map();
    De(pr).map((p) => p.split(`
`)).filter(([p, y]) => y && p >= g).forEach(([, p]) => I.set(p, (I.get(p) || 0) + 1));
    const M = Array.from(I.entries()).filter(([p, y]) => {
      var F;
      return y >= 3 && re.has(p) && !((F = f.series[p]) != null && F.pinned) && !e.has(`pin:${p}`);
    }).map(([p]) => ({
      id: `pin:${p}`,
      text: `You often open "${re.get(p)[0].name}" first. Pin it to the top?`,
      actions: [
        { label: "Pin", run: () => void Le(p, { pinned: !0 }, "Pinned to the top.") },
        { label: "Not now", run: () => Ge(`pin:${p}`) }
      ]
    }));
    return [...d, ...o, ...M].slice(0, 3);
  }, [f, H, z, re, J, S, K, N, de, Ge, Le]), Ur = G(/* @__PURE__ */ new Set());
  D(() => {
    if (ee) return;
    const e = f.auto_archive_days;
    if (!e && !f.archive_superseded) return;
    const i = new Set(De(dr)), t = Date.now() - e * 864e5, a = /* @__PURE__ */ new Set();
    e && H.forEach((o) => {
      var I;
      const g = (I = pe(o)) == null ? void 0 : I.getTime();
      g !== void 0 && g < t && S.has(o.key) && a.add(o.key);
    }), f.archive_superseded && re.forEach((o) => o.slice(1).forEach((g) => a.add(g.key)));
    const d = Array.from(a).filter((o) => !J.has(o) && !z.has(o) && !i.has(o) && !Ur.current.has(o));
    d.length !== 0 && (d.forEach((o) => Ur.current.add(o)), V("archive", d));
  }, [ee, f.auto_archive_days, f.archive_superseded, H, re, S, J, z, V]);
  const ce = m((e) => {
    Tn(e), Se(e.key), S.has(e.key) || L("read", e.key);
  }, [S, L]), ve = m(() => {
    const e = X;
    Se(""), window.requestAnimationFrame(() => pi(e));
  }, [X]), Xe = m((e) => {
    L(S.has(e.key) ? "unread" : "read", e.key);
  }, [S, L]), Qe = m((e) => {
    const i = !J.has(e.key);
    i || xi(dr, [...De(dr), e.key]), L(i ? "archive" : "unarchive", e.key), w(
      i ? `Archived "${e.name}".` : `Moved "${e.name}" to the inbox.`,
      () => void L(i ? "unarchive" : "archive", e.key)
    );
  }, [J, w, L]), Ze = m((e) => {
    X === e && Se(""), fe === e && $e("");
  }, [fe, X]), Mi = m(async (e) => {
    if (e.source === "remote")
      return Ze(e.key), L("delete", e.key), w(`Removed "${e.name}" from this inbox.`, () => void L("restore", e.key)), !0;
    if (!window.confirm(`Delete "${e.name}" from Artifacts? This cannot be undone.`)) return !1;
    try {
      return await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await L("forget", e.key), Ze(e.key), w(`Deleted "${e.name}".`), await T(), !0;
    } catch {
      return P("Could not delete this report. Try again."), !1;
    }
  }, [r, Ze, T, w, L]), Ui = m((e) => {
    L("restore", e.key), w(`Restored "${e.name}".`, () => void L("delete", e.key));
  }, [w, L]), le = m((e, i) => {
    const t = _.findIndex((a) => a.key === e.key);
    return t < 0 ? null : _[t + i] || null;
  }, [_]), jr = m((e) => {
    e ? ce(e) : ve();
  }, [ve, ce]), we = m((e, i) => {
    const t = O === "cards" && X === e.key, a = le(e, 1) || le(e, -1);
    Promise.resolve(i()).then((d) => {
      t && d !== !1 && jr(a);
    });
  }, [jr, le, X, O]), ji = m(() => {
    const e = Je.map((i) => i.key);
    V("read", e), w(`Marked ${e.length} ${e.length === 1 ? "report" : "reports"} read.`, () => void V("unread", e));
  }, [V, w, Je]), Bi = m(() => {
    const e = Ve.map((i) => i.key);
    V("archive", e), w(`Archived ${e.length} read ${e.length === 1 ? "report" : "reports"}.`, () => void V("unarchive", e));
  }, [V, w, Ve]), Ki = () => Sr(""), Hi = m(() => {
    Cr(!0), window.requestAnimationFrame(() => {
      var e;
      return (e = Tr.current) == null ? void 0 : e.focus();
    });
  }, []), er = m(() => {
    Cr(!1), window.requestAnimationFrame(() => {
      var e;
      return (e = Ar.current) == null ? void 0 : e.focus();
    });
  }, []), ne = R(() => {
    const e = A.find((o) => o.id === wr && or(o)), i = e ? e.id : Fe, t = e ? e.artifacts !== !1 : f.local_artifacts, a = [
      { value: "artifacts", label: t ? "Artifacts (already added)" : "Artifacts", disabled: t },
      ...Be.filter((o) => o.source_id === i && !o.enabled).map((o) => ({ value: `ws:${o.key}`, label: `${o.agent} workspace` })),
      { value: "folder", label: "Folder…" }
    ], d = a.find((o) => o.value === kr && !o.disabled) || a.find((o) => !o.disabled);
    return { crew: e, options: a, where: (d == null ? void 0 : d.value) || "folder", label: `${e ? e.name : "This crew"} · ${((d == null ? void 0 : d.label) || "").replace(/…$/, "")}` };
  }, [wr, kr, Be, A, f.local_artifacts]), ge = m((e) => r.request(`${W}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(e)
  }), [r]), Wi = m(async (e) => {
    e.preventDefault();
    const { crew: i, where: t } = ne, a = je.trim(), d = async (o) => {
      if (!await N(o)) throw new Error("could not save");
    };
    $r(!0);
    try {
      if (t === "artifacts")
        i ? he((await ge({ action: "set_feed_artifacts", id: i.id, enabled: !0 })).feeds) : await d({ action: "set_local_artifacts", enabled: !0 });
      else if (t.startsWith("ws:"))
        await d({ action: "set_folder", key: t.slice(3), enabled: !0 });
      else {
        const o = a.replace(/\/+$/, "").split("/").pop() || a;
        he((await ge({ action: "add_folder", name: o.slice(0, 80), folder: a, host: (i == null ? void 0 : i.host) || "" })).feeds);
      }
      w(`Added ${t === "folder" ? `${i ? i.name : "This crew"} · ${a}` : ne.label}.`), Ki(), er(), P(""), me();
    } catch {
      P(t !== "folder" ? "Could not add that source back. Try again." : i ? 'Could not add that folder. Use a full path without spaces or "..".' : "Could not add that folder. Use a full path to a folder that exists on this computer, like ~/reports.");
    } finally {
      $r(!1);
    }
  }, [ne, N, er, je, ge, me, w]), rr = m(async (e, i, t, a) => {
    Nr(e);
    try {
      if (!await t()) throw new Error("could not save");
      w(`Removed ${i}.`, () => void a().then(() => T())), await T();
    } catch {
      P("Could not remove that source. Try again.");
    } finally {
      Nr("");
    }
  }, [T, w]), Br = m(async () => {
    const e = await r.get("/api/instances").catch(() => null);
    if (!e || !Array.isArray(e.instances)) return;
    const i = e.instances.filter((o) => (o.connection_method || "ssh") === "ssh" && o.ssh_host && !o.disabled && !o.via_instance_id).map((o) => ({ id: o.id, name: o.name || o.id, host: o.ssh_host })), t = A.filter((o) => or(o) && o.instance);
    if (i.length === t.length && i.every((o) => t.some((g) => g.instance === o.id && g.name === o.name && g.host === o.host))) return;
    const d = await ge({ action: "sync_crews", crews: i }).catch(() => null);
    d && (he(d.feeds), me());
  }, [r, A, ge, me]), Kr = G(Br);
  Kr.current = Br, D(() => {
    ee || Kr.current();
  }, [ee, se]);
  const Hr = m(async (e) => {
    const i = E.filter((d) => d.remoteSource === e.id && !z.has(d.key) && !K.has(d.key)).length, t = i > 0 ? ` Its ${i} ${i === 1 ? "report" : "reports"} will disappear from this inbox.` : "", a = e.folder ? " The files in the folder stay where they are." : "";
    if (window.confirm(`Remove "${e.name}"?${t}${a} You can add it again later.`))
      try {
        const d = await r.request(`${W}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove_feed", id: e.id })
        });
        he(d.feeds), w(`Removed "${e.name}".`), await T();
      } catch {
        P("Could not remove that source. Try again.");
      }
  }, [r, z, K, T, E, w]), qi = m(() => {
    fr(""), gr("all"), mr("inbox");
  }, []), Yi = R(() => {
    const e = [];
    for (const i of _) {
      const t = bi(pe(i)), a = e[e.length - 1];
      a && a.label === t ? a.items.push(i) : e.push({ label: t, items: [i] });
    }
    return e;
  }, [_]), Ie = m(async (e) => {
    const i = e.source === "remote" ? { source: "remote", source_id: e.remoteSource, id: e.remoteId } : { source: "local", id: e.slug || e.key };
    try {
      await r.request(`${W}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(i)
      });
    } catch {
      P("Could not open this report in the browser.");
    }
  }, [r]), Wr = m((e) => {
    vr.current = e.currentTarget, xe(!1), br(!0);
  }, []), Ji = m(() => {
    br(!1);
    const e = vr.current;
    window.requestAnimationFrame(() => {
      var i;
      return (i = e != null && e.isConnected ? e : yr.current) == null ? void 0 : i.focus();
    });
  }, []);
  D(() => {
    const e = (i) => {
      if (se || i.metaKey || i.ctrlKey || i.altKey || En(i.target)) return;
      const t = O === "cards" && !!$, a = $ || _.find((d) => d.key === Ue) || null;
      if (i.key === "?")
        xe((d) => !d);
      else if (i.key === "Escape")
        if (be) Ae("");
        else if (Ce) xe(!1);
        else if (t) ve();
        else if (fe) $e("");
        else return;
      else if ((i.key === "j" || i.key === "k") && t && $) {
        const d = le($, i.key === "j" ? 1 : -1);
        d && ce(d);
      } else if (i.key === "j" || i.key === "k") {
        if (_.length === 0) return;
        const d = _.findIndex((g) => g.key === Ue), o = i.key === "j" ? Math.min(d + 1, _.length - 1) : Math.max(d - 1, 0);
        pi(_[o].key);
      } else if (i.key === "e" && a && x !== "removed")
        we(a, () => Qe(a));
      else if (i.key === "u" && a)
        Xe(a);
      else
        return;
      i.preventDefault();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [ve, x, Ue, be, le, ce, fe, $, Ce, se, we, Qe, Xe, O, _]), D(() => {
    if (!be) return;
    const e = (i) => {
      i.target instanceof Element && i.target.closest(".ri-menu-wrap") || Ae("");
    };
    return document.addEventListener("mousedown", e), () => document.removeEventListener("mousedown", e);
  }, [be]);
  const Vi = (e) => {
    Li((i) => {
      const t = new Set(i);
      return t.has(e) ? t.delete(e) : t.add(e), t;
    });
  }, Gi = (e) => {
    const i = te(e), t = f.series[i] || { keep: 0, pinned: !1 }, a = [
      { label: `Hide reports from ${e.agent}`, run: () => void de("agent", e.agent) },
      { label: "Hide reports titled like this", run: () => void de("title", Me(e.name)) },
      ...e.source === "remote" && !e.onThisCrew ? [{ label: `Hide everything from ${e.sourceName}`, run: () => void de("crew", e.sourceName) }] : [],
      ...e.kind !== "html" ? [{ label: `Hide all ${e.kind}s`, run: () => void de("kind", e.kind) }] : []
    ], d = [
      {
        label: t.pinned ? "Unpin from the top" : "Pin to the top",
        run: () => void Le(i, { pinned: !t.pinned }, t.pinned ? "Unpinned." : "Pinned to the top.")
      },
      ...[[1, "Show only the latest"], [3, "Show the latest 3"], [0, "Show every version"]].map(([o, g]) => ({
        label: g,
        checked: t.keep === o,
        run: () => void Le(i, { keep: o }, `${g}.`)
      }))
    ];
    return { hide: a, series: d };
  }, qr = (e) => {
    const i = be === e.key, { hide: t, series: a } = i ? Gi(e) : { hide: [], series: [] }, d = (o) => /* @__PURE__ */ n(
      "button",
      {
        role: o.checked === void 0 ? "menuitem" : "menuitemradio",
        "aria-checked": o.checked,
        className: o.checked ? "checked" : "",
        onClick: () => {
          Ae(""), o.run();
        },
        children: o.label
      },
      o.label
    );
    return /* @__PURE__ */ s("span", { className: "ri-menu-wrap", children: [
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
      i && /* @__PURE__ */ s("span", { className: "ri-menu", role: "menu", children: [
        t.map(d),
        /* @__PURE__ */ n("span", { className: "ri-menu-label", role: "presentation", children: "This series" }),
        a.map(d)
      ] })
    ] });
  }, Yr = (e) => {
    const i = K.get(e.key);
    return i && e.source === "remote" && !e.onThisCrew ? `${i}. Hidden reports aren't copied from ${e.sourceName}. Turn the rule off under Hidden to read it here.` : void 0;
  }, Jr = (e) => z.has(e.key) ? /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => void Ie(e), children: "Open in browser" }),
    /* @__PURE__ */ n("button", { className: "ri-button primary", onClick: () => we(e, () => Ui(e)), children: "Restore" })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => void Ie(e), children: "Open in browser" }),
    /* @__PURE__ */ s("button", { className: "ri-button", onClick: () => Xe(e), children: [
      "Mark ",
      S.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => we(e, () => Qe(e)), children: J.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ n("button", { className: "ri-button danger", onClick: () => we(e, () => Mi(e)), children: e.source === "local" ? "Delete" : "Remove" }),
    qr(e)
  ] }), ir = Ir && /* @__PURE__ */ s("div", { className: "ri-banner", role: "alert", children: [
    /* @__PURE__ */ n("span", { children: Ir }),
    /* @__PURE__ */ n("button", { className: "ri-link", onClick: () => P(""), children: "Dismiss" })
  ] }), Xi = Q && /* @__PURE__ */ s("div", { className: "ri-toast", children: [
    /* @__PURE__ */ n("span", { children: Q.message }),
    Q.undo && /* @__PURE__ */ n("button", { className: "ri-link", onClick: () => {
      var e;
      (e = Q.undo) == null || e.call(Q), qe(null);
    }, children: "Undo" })
  ] }, Q.id), Vr = /* @__PURE__ */ s(ke, { children: [
    /* @__PURE__ */ n("div", { className: "ri-sr-only", role: "status", "aria-live": "polite", children: zi }),
    /* @__PURE__ */ n("div", { className: "ri-toast-region", role: "status", "aria-live": "polite", children: Xi })
  ] });
  if (O === "cards" && $) {
    const e = le($, -1), i = le($, 1), t = _.findIndex((a) => a.key === $.key);
    return /* @__PURE__ */ s("div", { className: "ri-root ri-reader", children: [
      /* @__PURE__ */ n("style", { children: hi }),
      /* @__PURE__ */ s("header", { className: "ri-reader-header", children: [
        /* @__PURE__ */ n("button", { className: "ri-button", onClick: ve, children: "← Back to inbox" }),
        /* @__PURE__ */ s("div", { className: "ri-pager", role: "group", "aria-label": "Move between reports", children: [
          /* @__PURE__ */ n("button", { className: "ri-button", disabled: !e, onClick: () => e && ce(e), "aria-label": "Previous report", title: "Previous (k)", children: "‹" }),
          t >= 0 && /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            t + 1,
            " of ",
            _.length
          ] }),
          /* @__PURE__ */ n("button", { className: "ri-button", disabled: !i, onClick: () => i && ce(i), "aria-label": "Next report", title: "Next (j)", children: "›" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-reader-title", children: [
          /* @__PURE__ */ n("h1", { children: $.name }),
          /* @__PURE__ */ s("p", { className: "ri-muted ri-meta", children: [
            Ye($),
            " ",
            [$.agent, sr($), (ii = pe($)) == null ? void 0 : ii.toLocaleString()].filter(Boolean).join(" · ")
          ] })
        ] }),
        Jr($)
      ] }),
      ir,
      /* @__PURE__ */ n("div", { className: "ri-reader-body", children: /* @__PURE__ */ n(ui, { report: $, onOpenInBrowser: () => void Ie($), hiddenNote: Yr($) }) }),
      Vr
    ] });
  }
  const Gr = Ai && He !== null ? "Updating…" : He !== null ? `Updated ${lr(He, We)}` : "", Oe = A.length === 0 ? "" : q ? "Syncing remote sources…" : j !== null ? `Remote synced ${lr(j, We)}` : "", Qi = [
    Z.trim() && `"${Z.trim()}"`,
    x !== "inbox" && ci[x],
    B !== "all" && B.replace(/^(agent|crew):/, "")
  ].filter((e) => !!e).join(" · "), Zi = (e) => {
    const i = U.find((a) => a.id === e);
    if (!(i != null && i.error)) return null;
    const t = A.find((a) => a.id === e);
    return /* @__PURE__ */ s("div", { className: "ri-src-error", children: [
      /* @__PURE__ */ s("span", { children: [
        oi(i.error, t),
        i.synced_at ? ` Showing the copy synced ${lr(i.synced_at * 1e3, We)}.` : ""
      ] }),
      /* @__PURE__ */ s("span", { className: "ri-src-error-actions", children: [
        e !== Fe && /* @__PURE__ */ n("button", { className: "ri-link-button", disabled: q || !!i.syncing, onClick: () => void me(e), children: "Retry" }),
        /* @__PURE__ */ s("details", { children: [
          /* @__PURE__ */ n("summary", { children: "Details" }),
          /* @__PURE__ */ n("code", { children: i.error })
        ] })
      ] })
    ] });
  }, nr = A.filter(or), en = (e) => e.replace(/^.*?(workspace-[^/]+\/reports)\/?$/, "$1"), Xr = (e, i, t, a) => Be.filter((d) => d.source_id === e && d.enabled).map((d) => {
    const o = `${d.agent} workspace`, g = (I) => () => N({ action: "set_folder", key: d.key, enabled: I });
    return {
      key: `ws:${d.key}`,
      crew: i,
      crewNote: t,
      location: o,
      path: en(d.path),
      statusId: a,
      remove: () => void rr(`ws:${d.key}`, `${i} · ${o}`, g(!1), g(!0))
    };
  }), tr = (e, i, t) => A.filter((a) => a.folder && (a.host || "") === e).map((a) => ({ key: a.id, crew: i, crewNote: t, location: "Folder", path: a.folder, statusId: a.id, remove: () => void Hr(a) })), Qr = (e, i) => async () => (he((await ge({ action: "set_feed_artifacts", id: e.id, enabled: i })).feeds), !0), Zr = (e) => () => N({ action: "set_local_artifacts", enabled: e }), rn = Array.from(new Set(A.filter((e) => e.folder && e.host && !nr.some((i) => i.host === e.host)).map((e) => e.host))), ei = [
    ...f.local_artifacts ? [{
      key: "artifacts:local",
      crew: "This crew",
      crewNote: "This computer",
      location: "Artifacts",
      path: "Artifact library",
      remove: () => void rr("artifacts:local", "This crew · Artifacts", Zr(!1), Zr(!0))
    }] : [],
    ...Xr(Fe, "This crew", "This computer", Fe),
    ...tr("", "This crew", "This computer"),
    ...nr.flatMap((e) => [
      ...e.artifacts !== !1 ? [{
        key: `artifacts:${e.id}`,
        crew: e.name,
        crewNote: e.host || "",
        location: "Artifacts",
        path: e.path || "Found automatically",
        statusId: e.id,
        remove: () => void rr(`artifacts:${e.id}`, `${e.name} · Artifacts`, Qr(e, !1), Qr(e, !0))
      }] : [],
      ...Xr(e.id, e.name, e.host || "", e.id),
      ...tr(e.host || "", e.name, e.host || "")
    ]),
    ...rn.flatMap((e) => tr(e, e, "SSH host")),
    ...A.filter((e) => e.url).map((e) => ({
      key: e.id,
      crew: e.name,
      crewNote: "URL feed",
      location: "Feed",
      path: e.url,
      statusId: e.id,
      remove: () => void Hr(e)
    }))
  ], ri = /* @__PURE__ */ new Set(), nn = (e) => A.find((i) => i.id === e.id || i.name === e.feed), tn = Pr > 0 || x === "removed" ? ["inbox", "unread", "archived", "hidden", "removed"] : ["inbox", "unread", "archived", "hidden"];
  return /* @__PURE__ */ s("div", { className: "ri-root", ref: vi, children: [
    /* @__PURE__ */ n("style", { children: hi }),
    /* @__PURE__ */ s("header", { className: "ri-header", children: [
      /* @__PURE__ */ s("div", { children: [
        /* @__PURE__ */ n("h1", { children: "Report Inbox" }),
        /* @__PURE__ */ s("p", { className: "ri-status", children: [
          /* @__PURE__ */ s("span", { children: [
            Re.length,
            " ",
            Re.length === 1 ? "report" : "reports"
          ] }),
          Gr && /* @__PURE__ */ s("span", { children: [
            " · ",
            Gr
          ] }),
          Oe && !q && /* @__PURE__ */ s("span", { children: [
            " · ",
            Oe
          ] }),
          Oe && q && /* @__PURE__ */ s("span", { className: "ri-syncing", children: [
            /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
            Oe
          ] })
        ] })
      ] }),
      /* @__PURE__ */ s("div", { className: "ri-header-actions", children: [
        /* @__PURE__ */ s("div", { className: "ri-switch", role: "group", "aria-label": "Report layout", children: [
          /* @__PURE__ */ n("button", { className: O === "cards" ? "active" : "", "aria-pressed": O === "cards", onClick: () => hr("cards"), children: "Cards" }),
          /* @__PURE__ */ n("button", { className: O === "digest" ? "active" : "", "aria-pressed": O === "digest", onClick: () => hr("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ s(
          "button",
          {
            ref: yr,
            className: "ri-button",
            "aria-haspopup": "dialog",
            "aria-expanded": se,
            "aria-label": ie.length > 0 ? `Settings, ${ie.length} ${ie.length === 1 ? "source" : "sources"} with errors` : "Settings",
            onClick: Wr,
            children: [
              /* @__PURE__ */ n(an, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
              "Settings",
              ie.length > 0 && /* @__PURE__ */ n("span", { className: "ri-badge", "aria-hidden": "true", children: ie.length })
            ]
          }
        ),
        /* @__PURE__ */ n(
          Fn,
          {
            busy: Ri || q,
            label: A.length > 0 ? "Sync now" : "Refresh",
            onSync: () => void me()
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ s("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ n(
        "input",
        {
          className: "ri-search",
          value: Z,
          onChange: (e) => fr(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ n("div", { className: "ri-filters", role: "group", "aria-label": "Filter reports", children: tn.map((e) => /* @__PURE__ */ n("button", { className: x === e ? "active" : "", "aria-pressed": x === e, onClick: () => mr(e), children: e === "unread" ? `Unread (${Ee})` : e === "removed" ? `Removed (${Pr})` : e === "hidden" && ze > 0 ? `Hidden (${ze})` : ci[e] }, e)) }),
      /* @__PURE__ */ s("div", { className: "ri-bulk", children: [
        x !== "removed" && Je.length > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: ji, children: "Mark all read" }),
        x === "inbox" && Ve.length > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: Bi, children: "Archive read" })
      ] }),
      /* @__PURE__ */ s("select", { className: "ri-select", value: B, onChange: (e) => gr(e.target.value), "aria-label": "Show reports from", children: [
        /* @__PURE__ */ n("option", { value: "all", children: "From anyone" }),
        Dr.length > 1 && /* @__PURE__ */ n("optgroup", { label: "Crews", children: Dr.map((e) => /* @__PURE__ */ n("option", { value: `crew:${e}`, children: e }, e)) }),
        /* @__PURE__ */ n("optgroup", { label: "Agents", children: Ii.map((e) => /* @__PURE__ */ n("option", { value: `agent:${e}`, children: e }, e)) })
      ] })
    ] }),
    se && /* @__PURE__ */ n(On, { root: yi, notice: ir, onClose: Ji, children: /* @__PURE__ */ s("section", { className: "ri-sources", children: [
      /* @__PURE__ */ n("h3", { className: "ri-sources-heading", id: "ri-sources-title", children: "Sources" }),
      ee ? /* @__PURE__ */ s("p", { className: "ri-muted ri-syncing", children: [
        /* @__PURE__ */ n("span", { className: "ri-spinner", "aria-hidden": "true" }),
        " Loading sources…"
      ] }) : ei.length === 0 ? /* @__PURE__ */ n("p", { className: "ri-muted ri-src-empty", children: "No sources. Add one to start collecting reports." }) : /* @__PURE__ */ s("div", { className: "ri-src-list", children: [
        /* @__PURE__ */ s("div", { className: "ri-src-row ri-src-head", "aria-hidden": "true", children: [
          /* @__PURE__ */ n("span", { children: "Crew" }),
          /* @__PURE__ */ n("span", { children: "Location" }),
          /* @__PURE__ */ n("span", {})
        ] }),
        /* @__PURE__ */ n("ul", { "aria-labelledby": "ri-sources-title", children: ei.map((e) => {
          var d;
          const i = e.statusId, t = !!i && !ri.has(i);
          i && ri.add(i);
          const a = !!(i && ((d = U.find((o) => o.id === i)) != null && d.syncing));
          return /* @__PURE__ */ s("li", { className: "ri-src-row", children: [
            /* @__PURE__ */ s("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ n("span", { className: "ri-src-main", title: e.crew, children: e.crew }),
              /* @__PURE__ */ n("span", { className: "ri-src-sub", title: e.crewNote, children: e.crewNote })
            ] }),
            /* @__PURE__ */ s("span", { className: "ri-src-cell", children: [
              /* @__PURE__ */ s("span", { className: "ri-src-main", children: [
                e.location,
                a && /* @__PURE__ */ s("span", { className: "ri-src-syncing", children: [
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
                disabled: Ni === e.key,
                onClick: e.remove,
                children: /* @__PURE__ */ n(sn, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
              }
            ),
            t && Zi(i)
          ] }, e.key);
        }) })
      ] }),
      $i ? /* @__PURE__ */ s("form", { className: "ri-feed-form", id: "ri-add-source-form", onSubmit: Wi, "aria-labelledby": "ri-add-source", children: [
        /* @__PURE__ */ s("div", { className: "ri-feed-form-head", children: [
          /* @__PURE__ */ n("strong", { id: "ri-add-source", children: "Add source" }),
          /* @__PURE__ */ n("button", { type: "button", className: "ri-button", onClick: er, children: "Cancel" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ n("label", { htmlFor: "ri-add-crew", children: "Crew" }),
          /* @__PURE__ */ s("select", { id: "ri-add-crew", ref: Tr, value: ne.crew ? ne.crew.id : "local", onChange: (e) => wi(e.target.value), children: [
            /* @__PURE__ */ n("option", { value: "local", children: "This crew" }),
            nr.map((e) => /* @__PURE__ */ n("option", { value: e.id, children: e.name }, e.id))
          ] })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ n("label", { htmlFor: "ri-add-where", children: "Location" }),
          /* @__PURE__ */ n("select", { id: "ri-add-where", value: ne.where, onChange: (e) => ki(e.target.value), children: ne.options.map((e) => /* @__PURE__ */ n("option", { value: e.value, disabled: e.disabled, children: e.label }, e.value)) })
        ] }),
        ne.where === "folder" && /* @__PURE__ */ s("label", { className: "ri-field", children: [
          /* @__PURE__ */ n("span", { children: "Folder path" }),
          /* @__PURE__ */ n(
            "input",
            {
              value: je,
              onChange: (e) => Sr(e.target.value),
              placeholder: "~/reports",
              "aria-describedby": "ri-folder-help",
              autoComplete: "off",
              spellCheck: !1,
              required: !0
            }
          ),
          /* @__PURE__ */ s("small", { id: "ri-folder-help", children: [
            "Its ",
            /* @__PURE__ */ n("code", { children: ".html" }),
            " files show as reports."
          ] })
        ] }),
        /* @__PURE__ */ n("div", { className: "ri-feed-form-wide ri-feed-form-submit", children: /* @__PURE__ */ n("button", { className: "ri-button primary", type: "submit", disabled: Ke, "aria-busy": Ke, children: Ke ? "Adding…" : "Add" }) })
      ] }) : /* @__PURE__ */ s(
        "button",
        {
          ref: Ar,
          className: "ri-add-ghost",
          "aria-expanded": !1,
          "aria-controls": "ri-add-source-form",
          onClick: Hi,
          children: [
            /* @__PURE__ */ n(on, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
            "Add source"
          ]
        }
      ),
      /* @__PURE__ */ n("h3", { className: "ri-sources-heading", children: "Auto-archive" }),
      /* @__PURE__ */ s("div", { className: "ri-auto-archive", children: [
        /* @__PURE__ */ s("label", { children: [
          "Archive read reports older than",
          /* @__PURE__ */ s(
            "select",
            {
              className: "ri-select",
              value: f.auto_archive_days,
              onChange: (e) => void N({ action: "set_auto_archive", days: Number(e.target.value) }),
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
        /* @__PURE__ */ s("label", { className: "ri-check-row", children: [
          /* @__PURE__ */ n(
            "input",
            {
              type: "checkbox",
              checked: f.archive_superseded,
              onChange: (e) => void N({ action: "set_auto_archive", superseded: e.target.checked })
            }
          ),
          "Archive older reports in a series, including unread reports"
        ] }),
        /* @__PURE__ */ n("p", { className: "ri-helper", children: "Runs while Report Inbox is open. Manually unarchived reports stay." })
      ] })
    ] }) }),
    !se && ir,
    ie.length > 0 && !se && /* @__PURE__ */ s("div", { className: "ri-banner warning", children: [
      /* @__PURE__ */ n("span", { children: v.length === 1 ? /* @__PURE__ */ s(ke, { children: [
        /* @__PURE__ */ s("strong", { children: [
          v[0].feed,
          ":"
        ] }),
        " ",
        oi(v[0].error, nn(v[0])),
        " Its reports may be out of date."
      ] }) : /* @__PURE__ */ s(ke, { children: [
        ie.length,
        " remote sources couldn't sync (",
        ie.join(", "),
        "). Their reports may be out of date."
      ] }) }),
      /* @__PURE__ */ n("button", { className: "ri-link", onClick: Wr, children: "View sources" })
    ] }),
    x === "hidden" && /* @__PURE__ */ s("section", { className: "ri-panel", "aria-labelledby": "ri-hidden-title", children: [
      /* @__PURE__ */ s("div", { className: "ri-panel-head", children: [
        /* @__PURE__ */ n("strong", { id: "ri-hidden-title", children: "What's hidden" }),
        /* @__PURE__ */ s("span", { className: "ri-muted", children: [
          ze,
          " ",
          ze === 1 ? "report" : "reports",
          " hidden"
        ] })
      ] }),
      f.rules.length === 0 ? /* @__PURE__ */ n("p", { className: "ri-muted", children: "No hide rules yet. Use the ⋯ menu on a report to hide similar ones." }) : /* @__PURE__ */ n("ul", { className: "ri-rules", children: f.rules.map((e) => {
        const i = E.filter((t) => ai([{ ...e, enabled: !0 }], t)).length;
        return /* @__PURE__ */ s("li", { children: [
          /* @__PURE__ */ s("label", { children: [
            /* @__PURE__ */ n(
              "input",
              {
                type: "checkbox",
                checked: e.enabled,
                onChange: (t) => void N({ action: "toggle_rule", id: e.id, enabled: t.target.checked })
              }
            ),
            /* @__PURE__ */ n("span", { className: "ri-rule-type", children: An[e.type] }),
            un(ar(e))
          ] }),
          /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            i,
            " ",
            i === 1 ? "report" : "reports"
          ] }),
          /* @__PURE__ */ n("button", { className: "ri-link-button", onClick: () => void N({ action: "remove_rule", id: e.id }), children: "Delete rule" })
        ] }, e.id);
      }) }),
      /* @__PURE__ */ s("fieldset", { className: "ri-kinds", children: [
        /* @__PURE__ */ n("legend", { children: "Show these artifact types" }),
        di.map((e) => /* @__PURE__ */ s("label", { children: [
          /* @__PURE__ */ n(
            "input",
            {
              type: "checkbox",
              checked: f.kinds.includes(e.kind),
              onChange: (i) => {
                const t = i.target.checked ? [...f.kinds, e.kind] : f.kinds.filter((a) => a !== e.kind);
                N({ action: "set_kinds", kinds: t }).then(() => T());
              }
            }
          ),
          e.label
        ] }, e.kind)),
        /* @__PURE__ */ s("p", { className: "ri-muted", children: [
          "Reports tagged ",
          Pe,
          " always show, whatever their type."
        ] })
      ] })
    ] }),
    !ee && Mr.length > 0 && (x === "inbox" || x === "unread") && /* @__PURE__ */ n("section", { className: "ri-suggestions", "aria-label": "Suggestions", children: Mr.map((e) => /* @__PURE__ */ s("div", { className: "ri-suggestion", children: [
      /* @__PURE__ */ n("span", { children: e.text }),
      /* @__PURE__ */ n("span", { className: "ri-suggestion-actions", children: e.actions.map((i, t) => /* @__PURE__ */ n("button", { className: t === 0 ? "ri-button primary" : "ri-button", onClick: i.run, children: i.label }, i.label)) })
    ] }, e.id)) }),
    ee ? /* @__PURE__ */ n("div", { className: "ri-empty", children: "Loading reports…" }) : _.length === 0 ? x === "hidden" && !Z.trim() && B === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "Nothing hidden" }),
      /* @__PURE__ */ n("p", { children: "Reports you hide with a rule show up here." })
    ] }) : x === "removed" && !Z.trim() && B === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "Nothing removed" }),
      /* @__PURE__ */ n("p", { children: "Remote reports you remove show up here, so you can restore them." })
    ] }) : Di ? Pi ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "No reports match" }),
      /* @__PURE__ */ s("p", { children: [
        "Nothing matches ",
        Qi,
        "."
      ] }),
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: qi, children: "Clear filters" })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "You're all caught up" }),
      /* @__PURE__ */ n("p", { children: "Every report is archived. Find them under Archived." })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ n("strong", { children: "No reports yet" }),
      /* @__PURE__ */ n("p", { children: "Any HTML an agent saves to Artifacts shows up here." })
    ] }) : O === "cards" ? /* @__PURE__ */ n("div", { className: "ri-cards-layout", children: /* @__PURE__ */ n("section", { className: "ri-grid", children: _.map((e, i) => {
      var y, F;
      const t = S.has(e.key), a = !t && Fr.has(e.key), d = sr(e), o = e.description || e.snippet, g = te(e), I = i === 0 || te(_[i - 1]) !== g, M = I && x !== "hidden" && x !== "removed" ? (Fi.get(g) || 1) - 1 : 0, p = K.get(e.key);
      return /* @__PURE__ */ s("article", { className: `ri-card${!I && ye.has(g) ? " earlier" : ""}`, children: [
        /* @__PURE__ */ s("span", { className: "ri-card-top", children: [
          Ye(e),
          /* @__PURE__ */ n("span", { className: "ri-card-agent", children: [e.agent, d].filter(Boolean).join(" · ") }),
          /* @__PURE__ */ n("span", { className: "ri-card-when", children: _n(pe(e)) }),
          !z.has(e.key) && qr(e)
        ] }),
        /* @__PURE__ */ s(
          "button",
          {
            className: `ri-card-open${t ? "" : " unread"}`,
            "data-report-key": e.key,
            onFocus: () => xr(e.key),
            onClick: () => ce(e),
            children: [
              !t && /* @__PURE__ */ s(ke, { children: [
                /* @__PURE__ */ n("span", { className: "ri-dot", "aria-hidden": "true" }),
                /* @__PURE__ */ n("span", { className: "ri-sr-only", children: "Unread: " })
              ] }),
              vn(e.name),
              a && /* @__PURE__ */ n("span", { className: "ri-updated", children: "Updated" })
            ]
          }
        ),
        p ? /* @__PURE__ */ n("span", { className: "ri-card-reason", children: p }) : o && /* @__PURE__ */ n("span", { className: "ri-card-summary", children: o }),
        (M > 0 || I && ((y = f.series[g]) == null ? void 0 : y.pinned)) && /* @__PURE__ */ s("span", { className: "ri-card-foot", children: [
          M > 0 && /* @__PURE__ */ n("button", { className: "ri-link-button", "aria-expanded": ye.has(g), onClick: () => Vi(g), children: ye.has(g) ? "Hide earlier" : `${M} earlier` }),
          I && ((F = f.series[g]) == null ? void 0 : F.pinned) && /* @__PURE__ */ n("span", { className: "ri-pinned", children: "Pinned" })
        ] })
      ] }, e.key);
    }) }) }) : /* @__PURE__ */ n("main", { className: "ri-digest", children: Yi.map((e) => /* @__PURE__ */ s("section", { children: [
      /* @__PURE__ */ n("h2", { className: "ri-day", children: e.label }),
      e.items.map((i) => {
        const t = fe === i.key;
        return /* @__PURE__ */ s(
          "details",
          {
            className: "ri-digest-item",
            open: t,
            onToggle: (a) => {
              a.currentTarget.open ? ($e(i.key), S.has(i.key) || L("read", i.key)) : t && $e("");
            },
            children: [
              /* @__PURE__ */ n("summary", { "data-report-key": i.key, onFocus: () => xr(i.key), children: /* @__PURE__ */ s("span", { children: [
                /* @__PURE__ */ s("span", { className: "ri-digest-title", children: [
                  !S.has(i.key) && /* @__PURE__ */ n("span", { className: "ri-dot" }),
                  i.name,
                  !S.has(i.key) && Fr.has(i.key) && /* @__PURE__ */ n("span", { className: "ri-updated", children: "Updated" })
                ] }),
                /* @__PURE__ */ s("span", { className: "ri-muted ri-meta", children: [
                  Ye(i),
                  " ",
                  [i.agent, sr(i), ur(pe(i))].filter(Boolean).join(" · ")
                ] }),
                (i.description || i.snippet) && /* @__PURE__ */ n("span", { className: "ri-digest-summary", children: i.description || i.snippet })
              ] }) }),
              /* @__PURE__ */ s("div", { className: "ri-digest-body", children: [
                Jr(i),
                t && /* @__PURE__ */ n(ui, { report: i, onOpenInBrowser: () => void Ie(i), hiddenNote: Yr(i) })
              ] })
            ]
          },
          i.key
        );
      })
    ] }, e.label)) }),
    !ee && /* @__PURE__ */ n("p", { className: "ri-hint", children: /* @__PURE__ */ n("button", { className: "ri-link-button", "aria-expanded": Ce, onClick: () => xe((e) => !e), children: "Keyboard shortcuts" }) }),
    Ce && /* @__PURE__ */ s("div", { className: "ri-shortcuts", role: "region", "aria-label": "Keyboard shortcuts", children: [
      /* @__PURE__ */ n("strong", { children: "Keyboard shortcuts" }),
      /* @__PURE__ */ s("dl", { children: [
        /* @__PURE__ */ s("dt", { children: [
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
      /* @__PURE__ */ n("button", { className: "ri-button", onClick: () => xe(!1), children: "Close" })
    ] }),
    Vr
  ] });
}
const hi = `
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
  Bn as default
};
