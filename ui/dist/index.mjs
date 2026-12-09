import { jsxs as s, jsx as t, Fragment as xe } from "react/jsx-runtime";
import { useAppApi as fi } from "@kirocrew/app-sdk";
import { Settings as st, Trash2 as ot, Plus as dt, RefreshCw as ct, X as lt } from "lucide-react";
import { useState as u, useRef as W, useCallback as m, useEffect as P, useMemo as L } from "react";
const Ue = "report-inbox", Ne = "[ \\t\\n\\r\\f\\v]", ai = "(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?", si = "(?:st|nd|rd|th)?", pt = [
  new RegExp(`\\b${ai}${Ne}*\\d{1,2}${si}(?:${Ne}*[-–—]${Ne}*(?:${ai}${Ne}*)?\\d{1,2}${si})?(?:,?${Ne}*\\d{4})?`, "gi"),
  /\d{4}[-/.]\d{1,2}[-/.]\d{1,2}/g,
  /\d+/g
];
function je(r) {
  return pt.reduce((l, b) => l.replace(b, " "), r.toLowerCase()).replace(/[\W_]+/g, " ").trim() || r.trim().toLowerCase();
}
function te(r) {
  return `${r.sourceName}|${r.agent}|${je(r.name)}`;
}
function ut(r, d) {
  return d === "agent" ? r.agent : d === "crew" ? r.sourceName : d === "kind" ? r.kind : je(r.name);
}
function oi(r, d) {
  return r.find((l) => l.enabled && ut(d, l.type) === l.value) || null;
}
function or(r) {
  return r.type === "agent" ? `reports from the agent ${r.value}` : r.type === "crew" ? `everything from ${r.value}` : r.type === "kind" ? `all ${r.value} artifacts` : `reports titled like "${r.value}"`;
}
function ht(r) {
  return r.charAt(0).toUpperCase() + r.slice(1);
}
const mt = "(deleted session)", gt = /* @__PURE__ */ new Set([Ue, "goal-report", "report", "reports", "weekly", "daily", "monthly", "dashboard", "summary"]);
function ft(r) {
  var U, $;
  const d = r.tags || [], l = (U = d.find((T) => T.startsWith("agent:") && T.length > 6)) == null ? void 0 : U.slice(6), b = ($ = /member-([a-z0-9][a-z0-9-]*[a-z0-9])/i.exec((r.session_key || "").trim().slice(0, 200))) == null ? void 0 : $[1], h = (r.session_title || "").trim().slice(0, 120), v = h !== mt ? h : "", _ = d.find((T) => !gt.has(T) && !T.includes(":"));
  return (l || b || v || _ || "Unknown agent").slice(0, 120);
}
function xt(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: ft(r),
    run: r.source,
    kind: r.kind || "html",
    tagged: (r.tags || []).includes(Ue),
    contentToken: r.content_token,
    description: r.description,
    tags: r.tags,
    created_at: r.created_at,
    updated_at: r.updated_at,
    snippet: r.snippet
  };
}
function bt(r) {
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
function yt(r) {
  const d = /* @__PURE__ */ new Set();
  return r.filter((l) => l.contentToken ? d.has(l.contentToken) ? !1 : (d.add(l.contentToken), !0) : !0);
}
const vt = {
  cron: "Scheduled",
  schedule: "Scheduled",
  scheduled: "Scheduled",
  chat: "Chat",
  session: "Chat"
};
function dr(r) {
  var l;
  const d = (l = r.run) == null ? void 0 : l.trim();
  return !d || d === r.agent ? "" : vt[d.toLowerCase()] || d.charAt(0).toUpperCase() + d.slice(1);
}
function pe(r) {
  const d = r.updated_at || r.created_at;
  if (!d) return null;
  const l = new Date(d);
  return Number.isNaN(l.getTime()) ? null : l;
}
function wt(r) {
  return r.replace(/(\d)-(?=\d)/g, "$1‑");
}
function di(r) {
  return {
    read: Array.isArray(r == null ? void 0 : r.read) ? r.read : [],
    archived: Array.isArray(r == null ? void 0 : r.archived) ? r.archived : [],
    deleted: Array.isArray(r == null ? void 0 : r.deleted) ? r.deleted : [],
    updated: Array.isArray(r == null ? void 0 : r.updated) ? r.updated : []
  };
}
function kt(r, d, l) {
  const b = new Set(l), h = (_) => _.filter((U) => !b.has(U)), v = (_) => [...h(_), ...l];
  switch (d) {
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
function Nt(r) {
  if (!r) return "the source";
  if (r.host) return r.host;
  if (r.folder) return r.folder;
  try {
    return new URL(r.url || "").hostname;
  } catch {
    return r.name;
  }
}
const St = [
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
function ci(r, d) {
  const l = Nt(d), b = St.find(([h]) => h.test(r));
  return b ? b[1](l) : `Couldn't sync ${l}.`;
}
function $t(r) {
  return /<script\b/i.test(r);
}
function cr(r) {
  return !!r.host && !r.folder;
}
function xi(r) {
  return Array.from(r).reduce((d, l) => (d * 31 + l.charCodeAt(0)) % 360, 7);
}
const H = "/apps/report-inbox/api", Pe = "workspaces", bi = "report-inbox:view", hr = "report-inbox:first-open", lr = "report-inbox:kept", li = [
  { kind: "html", label: "HTML pages" },
  { kind: "dashboard", label: "Dashboards" },
  { kind: "widget", label: "Widgets" }
], Ct = { read: [], archived: [], deleted: [], updated: [] }, pr = {
  kinds: ["html", "dashboard"],
  rules: [],
  series: {},
  known_agents: [],
  dismissed: [],
  auto_archive_days: 0,
  archive_superseded: !1,
  auto_folders: !0,
  local_artifacts: !0
}, At = 5e3, pi = { inbox: "Inbox", unread: "Unread", archived: "Archived", removed: "Removed", hidden: "Hidden" }, Tt = { agent: "Agent", title: "Title", crew: "Crew", kind: "Type" }, ui = [222, 142, 24, 280, 340, 190, 45, 0];
function Me(r) {
  try {
    const d = JSON.parse(localStorage.getItem(r) || "[]");
    return Array.isArray(d) ? d.filter((l) => typeof l == "string") : [];
  } catch {
    return [];
  }
}
function yi(r, d) {
  try {
    localStorage.setItem(r, JSON.stringify(d.slice(-500)));
  } catch {
  }
}
function _t(r) {
  const d = (/* @__PURE__ */ new Date()).toISOString().slice(0, 10), l = Me(hr);
  l.some((b) => b.startsWith(`${d}
`)) || yi(hr, [...l, `${d}
${te(r)}`]);
}
function vi(r) {
  if (!r) return "Earlier";
  const d = /* @__PURE__ */ new Date(), l = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), b = Math.round((l(d) - l(r)) / 864e5);
  return b === 0 ? "Today" : b === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === d.getFullYear() ? void 0 : "numeric"
  });
}
function mr(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function ur(r, d) {
  const l = Math.floor((d - r) / 6e4);
  return l < 1 ? "just now" : l < 60 ? `${l} min ago` : `at ${mr(new Date(r))}`;
}
function Rt(r) {
  if (!r) return "";
  const d = vi(r);
  return d === "Today" ? mr(r) : d === "Yesterday" ? d : r.toLocaleDateString(void 0, { month: "short", day: "numeric" });
}
function Et() {
  try {
    return localStorage.getItem(bi) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function hi(r) {
  var d;
  (d = document.querySelector(`[data-report-key="${window.CSS.escape(r)}"]`)) == null || d.focus();
}
function zt(r) {
  return r instanceof HTMLElement && !!r.closest('input, textarea, select, [contenteditable="true"]');
}
function Lt({ report: r, hue: d }) {
  const l = r.source === "remote" && !r.onThisCrew;
  return /* @__PURE__ */ t(
    "span",
    {
      className: `ri-crew${l ? " remote" : ""}`,
      style: l ? { "--ri-crew-hue": d ?? xi(r.sourceName) } : void 0,
      title: l ? `From the ${r.sourceName} crew` : "From this crew",
      children: r.sourceName
    }
  );
}
const It = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';
function Ot(r) {
  const [d, l] = u(null);
  return P(() => {
    if (!r) return;
    const b = () => l(r.getBoundingClientRect());
    b();
    const h = new ResizeObserver(b);
    return h.observe(r), window.addEventListener("resize", b), () => {
      h.disconnect(), window.removeEventListener("resize", b);
    };
  }, [r]), d ? { top: d.top, left: d.left, width: d.width, height: d.height } : { inset: 0 };
}
function Ft({ root: r, notice: d, onClose: l, children: b }) {
  const h = W(null), v = W(null), _ = Ot(r);
  return P(() => {
    var $;
    ($ = v.current) == null || $.focus();
  }, []), /* @__PURE__ */ t("div", { className: "ri-modal-layer", style: _, children: /* @__PURE__ */ s("div", { ref: h, className: "ri-modal", role: "dialog", "aria-modal": "true", "aria-labelledby": "ri-settings-title", onKeyDown: ($) => {
    if ($.key === "Escape") {
      $.preventDefault(), l();
      return;
    }
    if ($.key !== "Tab" || !h.current) return;
    const T = Array.from(h.current.querySelectorAll(It)).filter((R) => R.offsetParent !== null);
    if (T.length === 0) return;
    const ne = T[0], q = T[T.length - 1], ue = document.activeElement;
    $.shiftKey && (ue === ne || ue === v.current) ? ($.preventDefault(), q.focus()) : !$.shiftKey && ue === q && ($.preventDefault(), ne.focus());
  }, children: [
    /* @__PURE__ */ s("div", { className: "ri-modal-head", children: [
      /* @__PURE__ */ t("h2", { id: "ri-settings-title", ref: v, tabIndex: -1, children: "Settings" }),
      /* @__PURE__ */ t("button", { className: "ri-button ri-modal-close", "aria-label": "Close settings", onClick: l, children: /* @__PURE__ */ t(lt, { size: 16, strokeWidth: 2, "aria-hidden": "true" }) })
    ] }),
    d,
    /* @__PURE__ */ t("div", { className: "ri-modal-body", children: b })
  ] }) });
}
function Dt({ busy: r, label: d, onSync: l }) {
  const [b, h] = u(!1), v = r ? "Syncing…" : d;
  return /* @__PURE__ */ s("span", { className: "ri-tip-anchor", onMouseEnter: () => h(!0), onMouseLeave: () => h(!1), children: [
    /* @__PURE__ */ t(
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
        onKeyDown: (_) => {
          _.key === "Escape" && h(!1);
        },
        children: r ? /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }) : /* @__PURE__ */ t(ct, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
      }
    ),
    b && /* @__PURE__ */ t("span", { className: "ri-tip", "aria-hidden": "true", children: v })
  ] });
}
function Pt({ title: r, html: d }) {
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
function mi({ report: r, onOpenInBrowser: d, hiddenNote: l }) {
  const b = fi(), [h, v] = u(""), [_, U] = u(""), $ = r.source === "remote" ? `${H}/remote-reports/${encodeURIComponent(r.remoteSource || "")}/${encodeURIComponent(r.remoteId || "")}` : `/api/artifacts/${encodeURIComponent(r.slug || r.key)}`;
  return P(() => {
    let T = !0;
    return v(""), U(""), b.get($).then((ne) => {
      T && v(ne.content || ne.html || "<p>This report is empty.</p>");
    }).catch(() => {
      T && U("Could not load this report.");
    }), () => {
      T = !1;
    };
  }, [b, $]), _ && l ? /* @__PURE__ */ t("p", { className: "ri-muted ri-hidden-note", children: l }) : _ ? /* @__PURE__ */ t("p", { className: "ri-error", children: _ }) : h ? /* @__PURE__ */ s(xe, { children: [
    $t(h) && /* @__PURE__ */ s("div", { className: "ri-notice", children: [
      /* @__PURE__ */ t("span", { children: "This report uses scripts, which can't run here, so parts of it may be missing." }),
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: d, children: "Open in browser" })
    ] }),
    /* @__PURE__ */ t(Pt, { title: r.name, html: h })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-frame ri-frame-loading", role: "status", children: [
    /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
    "Loading report…"
  ] });
}
function Kt() {
  var ni;
  const r = fi(), [d, l] = u([]), [b, h] = u([]), [v, _] = u([]), [U, $] = u([]), [T, ne] = u(null), [q, ue] = u(!1), [R, he] = u([]), [Y, Se] = u(Ct), [D, gr] = u(Et), [x, fr] = u("inbox"), [j, xr] = u("all"), [Q, br] = u(""), [G, $e] = u(""), [be, Ce] = u(""), [Be, yr] = u(""), [ae, vr] = u(!1), [wi, ki] = u(null), wr = W(null), kr = W(null), [Nr, Ni] = u("local"), [Sr, Si] = u("artifacts"), [$i, $r] = u(""), [Ke, Cr] = u(""), [He, Ci] = u([]), [We, Ar] = u(!1), [Ai, Tr] = u(!1), _r = W(null), Rr = W(null), [Z, Ti] = u(!0), [_i, Er] = u(!1), [Ri, Ei] = u(0), [zi, zr] = u(!1), [qe, Lr] = u(null), [Ye, Li] = u(() => Date.now()), [Ii, Ir] = u(""), [X, Je] = u(null), [Ae, ye] = u(!1), [g, Or] = u(pr), [me, Te] = u(""), [ve, Oi] = u(() => /* @__PURE__ */ new Set()), [Fr, M] = u(""), _e = W(null), Re = W(null), Dr = W(Y);
  Dr.current = Y;
  const Ee = m((e) => {
    e ? (h((Array.isArray(e.reports) ? e.reports : []).map(bt)), _(Array.isArray(e.errors) ? e.errors : []), $(Array.isArray(e.sources) ? e.sources : []), Ci(Array.isArray(e.auto_folders) ? e.auto_folders : []), ne(typeof e.fetched_at == "number" ? e.fetched_at * 1e3 : null), ue(!!e.refreshing)) : (_([{ feed: "Remote sources", error: "Could not load remote reports." }]), ue(!1)), Ei((i) => i + 1);
  }, []), E = m(() => {
    const e = () => {
      const i = (async () => {
        Er(!0);
        const n = await r.get(`${H}/prefs`).catch(() => null), a = { ...pr, ...n || {} }, c = a.local_artifacts === !1 ? [] : [
          `/api/artifacts?tag=${Ue}&snippet=1`,
          ...a.kinds.map((p) => `/api/artifacts?kind=${encodeURIComponent(p)}&snippet=1`)
        ], [o, f, N, le] = await Promise.all([
          Promise.all(c.map((p) => r.get(p).catch(() => null))),
          r.get(`${H}/state`).catch(() => null),
          r.get(`${H}/config`).catch(() => null),
          r.get(`${H}/remote-reports`).catch(() => null)
        ]);
        if (n && Or(a), c.length === 0)
          l([]), Lr(Date.now());
        else if (o.some(Boolean)) {
          const p = /* @__PURE__ */ new Map();
          o.forEach((y) => (Array.isArray(y == null ? void 0 : y.artifacts) ? y.artifacts : []).forEach((S) => p.set(S.slug, S))), l(Array.from(p.values()).filter((y) => li.some((S) => S.kind === (y.kind || "html"))).map(xt)), Lr(Date.now()), M("");
        } else
          M("Could not load local reports. Check that Report Inbox is enabled.");
        f && Se(di(f)), N && he(Array.isArray(N.feeds) ? N.feeds : []), Ee(le), Ti(!1), Er(!1);
      })().finally(() => {
        _e.current = null;
      });
      return _e.current = i, i;
    };
    return _e.current ? (Re.current || (Re.current = _e.current.catch(() => {
    }).then(() => (Re.current = null, e()))), Re.current) : e();
  }, [r, Ee]), ge = m(async (e) => {
    zr(!0), Ir("Syncing…");
    const i = await r.request(`${H}/sync`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(e ? { id: e } : {})
    }).catch(() => null);
    i && Ee(i), await E(), zr(!1), Ir(i ? "Reports updated." : "");
  }, [r, Ee, E]);
  P(() => {
    E();
  }, [E]), P(() => {
    const e = window.setInterval(() => {
      E();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [E]), P(() => {
    if (!q) return;
    const e = window.setTimeout(() => {
      E();
    }, 3e3);
    return () => window.clearTimeout(e);
  }, [E, q, Ri]), P(() => {
    const e = window.setInterval(() => Li(Date.now()), 15e3);
    return () => window.clearInterval(e);
  }, []), P(() => {
    try {
      localStorage.setItem(bi, D);
    } catch {
    }
  }, [D]), P(() => {
    if (!X) return;
    const e = window.setTimeout(() => Je(null), At);
    return () => window.clearTimeout(e);
  }, [X]);
  const I = L(() => yt([...d, ...b].sort(
    (e, i) => {
      var n, a;
      return (((n = pe(i)) == null ? void 0 : n.getTime()) || 0) - (((a = pe(e)) == null ? void 0 : a.getTime()) || 0);
    }
  )), [d, b]), C = L(() => new Set(Y.read), [Y.read]), J = L(() => new Set(Y.archived), [Y.archived]), O = L(() => new Set(Y.deleted), [Y.deleted]), Pr = L(() => new Set(Y.updated), [Y.updated]), ee = L(() => {
    const e = /* @__PURE__ */ new Map();
    return I.filter((i) => !O.has(i.key)).forEach((i) => {
      const n = te(i);
      e.set(n, [...e.get(n) || [], i]);
    }), e;
  }, [I, O]), B = L(() => {
    const e = /* @__PURE__ */ new Map();
    return I.forEach((i) => {
      const n = oi(g.rules, i);
      n && e.set(i.key, `Hidden: ${or(n)}`);
    }), ee.forEach((i, n) => {
      var c;
      const a = ((c = g.series[n]) == null ? void 0 : c.keep) || 0;
      a !== 0 && i.slice(a).forEach((o) => {
        e.has(o.key) || e.set(o.key, a === 1 ? "Older version: this series shows only the latest" : `Older version: this series shows the latest ${a}`);
      });
    }), e;
  }, [I, ee, g.rules, g.series]), K = L(() => I.filter((e) => !B.has(e.key)), [I, B]), Fi = L(() => Array.from(new Set(K.map((e) => e.agent))).sort(), [K]), Mr = L(() => Array.from(new Set(K.map((e) => e.sourceName))).sort(), [K]), Di = m((e) => {
    const i = R.findIndex((n) => n.name === e);
    return i >= 0 ? ui[i % ui.length] : xi(e);
  }, [R]), Ve = (e) => /* @__PURE__ */ t(Lt, { report: e, hue: Di(e.sourceName) }), se = L(() => {
    const e = Q.trim().toLowerCase();
    return (x === "hidden" ? I.filter((n) => B.has(n.key)) : x === "removed" ? I : K).filter((n) => {
      const a = O.has(n.key);
      if (x === "removed" ? !a : a) return !1;
      const c = J.has(n.key);
      return x !== "removed" && x !== "hidden" && (x === "archived" ? !c : c) || x === "unread" && C.has(n.key) || j.startsWith("agent:") && n.agent !== j.slice(6) || j.startsWith("crew:") && n.sourceName !== j.slice(5) ? !1 : e ? `${n.name} ${n.description || ""} ${n.snippet || ""} ${n.agent} ${n.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [I, K, B, O, J, C, x, j, Q]), Pi = L(() => {
    const e = /* @__PURE__ */ new Map();
    return se.forEach((i) => e.set(te(i), (e.get(te(i)) || 0) + 1)), e;
  }, [se]), z = L(() => {
    if (D !== "cards" || x === "hidden" || x === "removed") return se;
    const e = /* @__PURE__ */ new Map();
    se.forEach((n) => {
      const a = te(n);
      e.set(a, [...e.get(a) || [], n]);
    });
    const i = (n) => {
      var a;
      return (a = g.series[n]) != null && a.pinned ? 1 : 0;
    };
    return Array.from(e.entries()).sort(([n], [a]) => i(a) - i(n)).flatMap(([n, a]) => ve.has(n) ? a : a.slice(0, 1));
  }, [se, D, x, g.series, ve]), A = I.find((e) => e.key === G) || null, ze = K.filter((e) => !O.has(e.key)), Le = ze.filter((e) => !J.has(e.key) && !C.has(e.key)).length, Ur = I.filter((e) => O.has(e.key)).length, Ie = I.filter((e) => B.has(e.key) && !O.has(e.key)).length, Mi = ze.length > 0, Ui = Q.trim() !== "" || j !== "all" || x !== "inbox", re = Array.from(new Set(v.map((e) => e.feed))), Ge = x === "hidden" ? [] : se.filter((e) => !C.has(e.key)), Xe = se.filter((e) => C.has(e.key));
  P(() => {
    document.title = Le > 0 ? `(${Le}) Report Inbox` : "Report Inbox";
  }, [Le]);
  const w = m((e, i) => {
    Je({ id: Date.now(), message: e, undo: i });
  }, []), V = m(async (e, i) => {
    if (i.length === 0) return !0;
    const n = Dr.current;
    Se((a) => kt(a, e, i));
    try {
      const a = i.length === 1 ? { action: e, key: i[0] } : { action: `${e}_many`, keys: i }, c = await r.request(`${H}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(a)
      });
      return Se(di(c)), M(""), !0;
    } catch {
      return Se(n), M("Could not save that change. Try again."), !1;
    }
  }, [r]), F = m(
    (e, i) => V(e, [i]),
    [V]
  ), k = m(async (e) => {
    try {
      const i = await r.request(`${H}/prefs`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(e)
      }), n = { ...pr, ...i };
      return Or(n), n;
    } catch {
      return M("Could not save that setting. Try again."), null;
    }
  }, [r]), oe = m(async (e, i) => {
    const n = await k({ action: "add_rule", type: e, value: i }), a = n == null ? void 0 : n.rules.find((c) => c.type === e && c.value === i);
    a && (G && $e(""), w(`Hiding ${or(a)}.`, () => void k({ action: "remove_rule", id: a.id })));
  }, [k, G, w]), Oe = m(async (e, i, n) => {
    const a = g.series[e] || { keep: 0, pinned: !1 };
    await k({ action: "set_series", key: e, ...i }) && w(n, () => void k({ action: "set_series", key: e, ...a }));
  }, [k, g.series, w]), Qe = m((e) => {
    k({ action: "dismiss", value: e });
  }, [k]), jr = L(() => {
    const e = new Set(g.dismissed), i = new Set(g.known_agents), n = K.filter((p) => !O.has(p.key)), a = /* @__PURE__ */ new Map();
    n.forEach((p) => a.set(p.agent, [...a.get(p.agent) || [], p]));
    const c = Array.from(a.entries()).filter(([p, y]) => !i.has(p) && !e.has(`agent:${p}`) && y.every((S) => !S.tagged)).map(([p, y]) => ({
      id: `agent:${p}`,
      text: `New agent: ${p} published ${y.length === 1 ? "a report" : `${y.length} reports`}. Keep showing its reports?`,
      actions: [
        { label: "Keep", run: () => void k({ action: "keep_agent", value: p }) },
        { label: "Hide", run: () => void oe("agent", p) }
      ]
    })), o = Array.from(ee.entries()).map(([p, y]) => ({ key: p, items: y, skipped: y.filter((S) => J.has(S.key) && !C.has(S.key)).length })).filter(({ key: p, items: y, skipped: S }) => S >= 3 && !e.has(`ignored:${p}`) && !B.has(y[0].key)).map(({ key: p, items: y, skipped: S }) => ({
      id: `ignored:${p}`,
      text: `You archived ${S} "${y[0].name}" reports without opening them. Hide this series?`,
      actions: [
        { label: "Hide", run: () => void oe("title", je(y[0].name)) },
        { label: "Keep showing", run: () => Qe(`ignored:${p}`) }
      ]
    })), f = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), N = /* @__PURE__ */ new Map();
    Me(hr).map((p) => p.split(`
`)).filter(([p, y]) => y && p >= f).forEach(([, p]) => N.set(p, (N.get(p) || 0) + 1));
    const le = Array.from(N.entries()).filter(([p, y]) => {
      var S;
      return y >= 3 && ee.has(p) && !((S = g.series[p]) != null && S.pinned) && !e.has(`pin:${p}`);
    }).map(([p]) => ({
      id: `pin:${p}`,
      text: `You often open "${ee.get(p)[0].name}" first. Pin it to the top?`,
      actions: [
        { label: "Pin", run: () => void Oe(p, { pinned: !0 }, "Pinned to the top.") },
        { label: "Not now", run: () => Qe(`pin:${p}`) }
      ]
    }));
    return [...c, ...o, ...le].slice(0, 3);
  }, [g, K, O, ee, J, C, B, k, oe, Qe, Oe]), Br = W(/* @__PURE__ */ new Set());
  P(() => {
    if (Z) return;
    const e = g.auto_archive_days;
    if (!e && !g.archive_superseded) return;
    const i = new Set(Me(lr)), n = Date.now() - e * 864e5, a = /* @__PURE__ */ new Set();
    e && K.forEach((o) => {
      var N;
      const f = (N = pe(o)) == null ? void 0 : N.getTime();
      f !== void 0 && f < n && C.has(o.key) && a.add(o.key);
    }), g.archive_superseded && ee.forEach((o) => o.slice(1).forEach((f) => a.add(f.key)));
    const c = Array.from(a).filter((o) => !J.has(o) && !O.has(o) && !i.has(o) && !Br.current.has(o));
    c.length !== 0 && (c.forEach((o) => Br.current.add(o)), V("archive", c));
  }, [Z, g.auto_archive_days, g.archive_superseded, K, ee, C, J, O, V]);
  const de = m((e) => {
    _t(e), $e(e.key), C.has(e.key) || F("read", e.key);
  }, [C, F]), we = m(() => {
    const e = G;
    $e(""), window.requestAnimationFrame(() => hi(e));
  }, [G]), Ze = m((e) => {
    F(C.has(e.key) ? "unread" : "read", e.key);
  }, [C, F]), er = m((e) => {
    const i = !J.has(e.key);
    i || yi(lr, [...Me(lr), e.key]), F(i ? "archive" : "unarchive", e.key), w(
      i ? `Archived "${e.name}".` : `Moved "${e.name}" to the inbox.`,
      () => void F(i ? "unarchive" : "archive", e.key)
    );
  }, [J, w, F]), rr = m((e) => {
    G === e && $e(""), be === e && Ce("");
  }, [be, G]), ji = m(async (e) => {
    if (e.source === "remote")
      return rr(e.key), F("delete", e.key), w(`Removed "${e.name}" from this inbox.`, () => void F("restore", e.key)), !0;
    if (!window.confirm(`Delete "${e.name}" from Artifacts? This cannot be undone.`)) return !1;
    try {
      return await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await F("forget", e.key), rr(e.key), w(`Deleted "${e.name}".`), await E(), !0;
    } catch {
      return M("Could not delete this report. Try again."), !1;
    }
  }, [r, rr, E, w, F]), Bi = m((e) => {
    F("restore", e.key), w(`Restored "${e.name}".`, () => void F("delete", e.key));
  }, [w, F]), ce = m((e, i) => {
    const n = z.findIndex((a) => a.key === e.key);
    return n < 0 ? null : z[n + i] || null;
  }, [z]), Kr = m((e) => {
    e ? de(e) : we();
  }, [we, de]), ke = m((e, i) => {
    const n = D === "cards" && G === e.key, a = ce(e, 1) || ce(e, -1);
    Promise.resolve(i()).then((c) => {
      n && c !== !1 && Kr(a);
    });
  }, [Kr, ce, G, D]), Ki = m(() => {
    const e = Ge.map((i) => i.key);
    V("read", e), w(`Marked ${e.length} ${e.length === 1 ? "report" : "reports"} read.`, () => void V("unread", e));
  }, [V, w, Ge]), Hi = m(() => {
    const e = Xe.map((i) => i.key);
    V("archive", e), w(`Archived ${e.length} read ${e.length === 1 ? "report" : "reports"}.`, () => void V("unarchive", e));
  }, [V, w, Xe]), Wi = () => Cr(""), qi = m(() => {
    Tr(!0), window.requestAnimationFrame(() => {
      var e;
      return (e = Rr.current) == null ? void 0 : e.focus();
    });
  }, []), ir = m(() => {
    Tr(!1), window.requestAnimationFrame(() => {
      var e;
      return (e = _r.current) == null ? void 0 : e.focus();
    });
  }, []), ie = L(() => {
    const e = R.find((o) => o.id === Nr && cr(o)), i = e ? e.id : Pe, n = e ? e.artifacts !== !1 : g.local_artifacts, a = [
      { value: "artifacts", label: n ? "Artifacts (already added)" : "Artifacts", disabled: n },
      ...He.filter((o) => o.source_id === i && !o.enabled).map((o) => ({ value: `ws:${o.key}`, label: `${o.agent} workspace` })),
      { value: "folder", label: "Folder…" }
    ], c = a.find((o) => o.value === Sr && !o.disabled) || a.find((o) => !o.disabled);
    return { crew: e, options: a, where: (c == null ? void 0 : c.value) || "folder", label: `${e ? e.name : "This crew"} · ${((c == null ? void 0 : c.label) || "").replace(/…$/, "")}` };
  }, [Nr, Sr, He, R, g.local_artifacts]), fe = m((e) => r.request(`${H}/config`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(e)
  }), [r]), Yi = m(async (e) => {
    e.preventDefault();
    const { crew: i, where: n } = ie, a = Ke.trim(), c = async (o) => {
      if (!await k(o)) throw new Error("could not save");
    };
    Ar(!0);
    try {
      if (n === "artifacts")
        i ? he((await fe({ action: "set_feed_artifacts", id: i.id, enabled: !0 })).feeds) : await c({ action: "set_local_artifacts", enabled: !0 });
      else if (n.startsWith("ws:"))
        await c({ action: "set_folder", key: n.slice(3), enabled: !0 });
      else {
        const o = a.replace(/\/+$/, "").split("/").pop() || a;
        he((await fe({ action: "add_folder", name: o.slice(0, 80), folder: a, host: (i == null ? void 0 : i.host) || "" })).feeds);
      }
      w(`Added ${n === "folder" ? `${i ? i.name : "This crew"} · ${a}` : ie.label}.`), Wi(), ir(), M(""), ge();
    } catch {
      M(n !== "folder" ? "Could not add that source back. Try again." : i ? 'Could not add that folder. Use a full path without spaces or "..".' : "Could not add that folder. Use a full path to a folder that exists on this computer, like ~/reports.");
    } finally {
      Ar(!1);
    }
  }, [ie, k, ir, Ke, fe, ge, w]), tr = m(async (e, i, n, a) => {
    $r(e);
    try {
      if (!await n()) throw new Error("could not save");
      w(`Removed ${i}.`, () => void a().then(() => E()).catch(() => M("Could not restore that source."))), await E();
    } catch {
      M("Could not remove that source. Try again.");
    } finally {
      $r("");
    }
  }, [E, w]), Hr = m(async () => {
    const e = await r.get("/api/instances").catch(() => null);
    if (!e || !Array.isArray(e.instances)) return;
    const i = e.instances.filter((o) => (o.connection_method || "ssh") === "ssh" && o.ssh_host && !o.disabled && !o.via_instance_id).map((o) => ({ id: o.id, name: o.name || o.id, host: o.ssh_host })), n = R.filter((o) => cr(o) && o.instance);
    if (i.length === n.length && i.every((o) => n.some((f) => f.instance === o.id && f.name === o.name && f.host === o.host))) return;
    const c = await fe({ action: "sync_crews", crews: i }).catch(() => null);
    c && (he(c.feeds), ge());
  }, [r, R, fe, ge]), Wr = W(Hr);
  Wr.current = Hr, P(() => {
    Z || Wr.current();
  }, [Z, ae]);
  const qr = m(async (e) => {
    const i = I.filter((c) => c.remoteSource === e.id && !O.has(c.key) && !B.has(c.key)).length, n = i > 0 ? ` Its ${i} ${i === 1 ? "report" : "reports"} will disappear from this inbox.` : "", a = e.folder ? " The files in the folder stay where they are." : "";
    if (window.confirm(`Remove "${e.name}"?${n}${a} You can add it again later.`))
      try {
        const c = await r.request(`${H}/config`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "remove_feed", id: e.id })
        });
        he(c.feeds), w(`Removed "${e.name}".`), await E();
      } catch {
        M("Could not remove that source. Try again.");
      }
  }, [r, O, B, E, I, w]), Ji = m(() => {
    br(""), xr("all"), fr("inbox");
  }, []), Vi = L(() => {
    const e = [];
    for (const i of z) {
      const n = vi(pe(i)), a = e[e.length - 1];
      a && a.label === n ? a.items.push(i) : e.push({ label: n, items: [i] });
    }
    return e;
  }, [z]), Fe = m(async (e) => {
    const i = e.source === "remote" ? { source: "remote", source_id: e.remoteSource, id: e.remoteId } : { source: "local", id: e.slug || e.key };
    try {
      await r.request(`${H}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(i)
      });
    } catch {
      M("Could not open this report in the browser.");
    }
  }, [r]), Yr = m((e) => {
    kr.current = e.currentTarget, ye(!1), vr(!0);
  }, []), Gi = m(() => {
    vr(!1);
    const e = kr.current;
    window.requestAnimationFrame(() => {
      var i;
      return (i = e != null && e.isConnected ? e : wr.current) == null ? void 0 : i.focus();
    });
  }, []);
  P(() => {
    const e = (i) => {
      var c;
      if (ae || i.metaKey || i.ctrlKey || i.altKey || zt(i.target)) return;
      const n = D === "cards" && !!A, a = A || z.find((o) => o.key === Be) || null;
      if (i.key === "?")
        ye((o) => !o);
      else if (i.key === "Escape")
        if (me)
          Te(""), (c = document.querySelector(`[data-menu-for="${window.CSS.escape(me)}"]`)) == null || c.focus();
        else if (Ae) ye(!1);
        else if (n) we();
        else if (be) Ce("");
        else return;
      else if ((i.key === "j" || i.key === "k") && n && A) {
        const o = ce(A, i.key === "j" ? 1 : -1);
        o && de(o);
      } else if (i.key === "j" || i.key === "k") {
        if (z.length === 0) return;
        const o = z.findIndex((N) => N.key === Be), f = i.key === "j" ? Math.min(o + 1, z.length - 1) : Math.max(o - 1, 0);
        hi(z[f].key);
      } else if (i.key === "e" && a && x !== "removed")
        ke(a, () => er(a));
      else if (i.key === "u" && a)
        Ze(a);
      else
        return;
      i.preventDefault();
    };
    return window.addEventListener("keydown", e), () => window.removeEventListener("keydown", e);
  }, [we, x, Be, me, ce, de, be, A, Ae, ae, ke, er, Ze, D, z]), P(() => {
    if (!me) return;
    const e = (i) => {
      i.target instanceof Element && i.target.closest(".ri-menu-wrap") || Te("");
    };
    return document.addEventListener("mousedown", e), () => document.removeEventListener("mousedown", e);
  }, [me]);
  const Xi = (e) => {
    Oi((i) => {
      const n = new Set(i);
      return n.has(e) ? n.delete(e) : n.add(e), n;
    });
  }, Qi = (e) => {
    const i = te(e), n = g.series[i] || { keep: 0, pinned: !1 }, a = [
      { label: `Hide reports from ${e.agent}`, run: () => void oe("agent", e.agent) },
      { label: "Hide reports titled like this", run: () => void oe("title", je(e.name)) },
      ...e.source === "remote" && !e.onThisCrew ? [{ label: `Hide everything from ${e.sourceName}`, run: () => void oe("crew", e.sourceName) }] : [],
      ...e.kind !== "html" ? [{ label: `Hide all ${e.kind}s`, run: () => void oe("kind", e.kind) }] : []
    ], c = [
      {
        label: n.pinned ? "Unpin from the top" : "Pin to the top",
        run: () => void Oe(i, { pinned: !n.pinned }, n.pinned ? "Unpinned." : "Pinned to the top.")
      },
      ...[[1, "Show only the latest"], [3, "Show the latest 3"], [0, "Show every version"]].map(([o, f]) => ({
        label: f,
        checked: n.keep === o,
        run: () => void Oe(i, { keep: o }, `${f}.`)
      }))
    ];
    return { hide: a, series: c };
  }, Jr = (e) => {
    const i = me === e.key, { hide: n, series: a } = i ? Qi(e) : { hide: [], series: [] }, c = (o) => /* @__PURE__ */ t(
      "button",
      {
        "aria-pressed": o.checked,
        className: o.checked ? "checked" : "",
        onClick: () => {
          Te(""), o.run();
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
          "aria-expanded": i,
          "aria-label": `More actions for ${e.name}`,
          title: "Hide similar, pin, versions",
          onClick: () => Te(i ? "" : e.key),
          children: "⋯"
        }
      ),
      i && /* @__PURE__ */ s("span", { className: "ri-menu", children: [
        n.map(c),
        /* @__PURE__ */ t("span", { className: "ri-menu-label", children: "This series" }),
        a.map(c)
      ] })
    ] });
  }, Vr = (e) => {
    const i = B.get(e.key);
    return i && e.source === "remote" && !e.onThisCrew ? `${i}. Hidden reports aren't copied from ${e.sourceName}. Turn the rule off under Hidden to read it here.` : void 0;
  }, Gr = (e) => O.has(e.key) ? /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void Fe(e), children: "Open in browser" }),
    /* @__PURE__ */ t("button", { className: "ri-button primary", onClick: () => ke(e, () => Bi(e)), children: "Restore" })
  ] }) : /* @__PURE__ */ s("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void Fe(e), children: "Open in browser" }),
    /* @__PURE__ */ s("button", { className: "ri-button", onClick: () => Ze(e), children: [
      "Mark ",
      C.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => ke(e, () => er(e)), children: J.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ t("button", { className: "ri-button danger", onClick: () => ke(e, () => ji(e)), children: e.source === "local" ? "Delete" : "Remove" }),
    Jr(e)
  ] }), nr = Fr && /* @__PURE__ */ s("div", { className: "ri-banner", role: "alert", children: [
    /* @__PURE__ */ t("span", { children: Fr }),
    /* @__PURE__ */ t("button", { className: "ri-link", onClick: () => M(""), children: "Dismiss" })
  ] }), Zi = X && /* @__PURE__ */ s("div", { className: "ri-toast", children: [
    /* @__PURE__ */ t("span", { children: X.message }),
    X.undo && /* @__PURE__ */ t("button", { className: "ri-link", onClick: () => {
      var e;
      (e = X.undo) == null || e.call(X), Je(null);
    }, children: "Undo" })
  ] }, X.id), Xr = /* @__PURE__ */ s(xe, { children: [
    /* @__PURE__ */ t("div", { className: "ri-sr-only", role: "status", "aria-live": "polite", children: Ii }),
    /* @__PURE__ */ t("div", { className: "ri-toast-region", role: "status", "aria-live": "polite", children: Zi })
  ] });
  if (D === "cards" && A) {
    const e = ce(A, -1), i = ce(A, 1), n = z.findIndex((a) => a.key === A.key);
    return /* @__PURE__ */ s("div", { className: "ri-root ri-reader", children: [
      /* @__PURE__ */ t("style", { children: gi }),
      /* @__PURE__ */ s("header", { className: "ri-reader-header", children: [
        /* @__PURE__ */ t("button", { className: "ri-button", onClick: we, children: "← Back to inbox" }),
        /* @__PURE__ */ s("div", { className: "ri-pager", role: "group", "aria-label": "Move between reports", children: [
          /* @__PURE__ */ t("button", { className: "ri-button", disabled: !e, onClick: () => e && de(e), "aria-label": "Previous report", title: "Previous (k)", children: "‹" }),
          n >= 0 && /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            n + 1,
            " of ",
            z.length
          ] }),
          /* @__PURE__ */ t("button", { className: "ri-button", disabled: !i, onClick: () => i && de(i), "aria-label": "Next report", title: "Next (j)", children: "›" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-reader-title", children: [
          /* @__PURE__ */ t("h1", { children: A.name }),
          /* @__PURE__ */ s("p", { className: "ri-muted ri-meta", children: [
            Ve(A),
            " ",
            [A.agent, dr(A), (ni = pe(A)) == null ? void 0 : ni.toLocaleString()].filter(Boolean).join(" · ")
          ] })
        ] }),
        Gr(A)
      ] }),
      nr,
      /* @__PURE__ */ t("div", { className: "ri-reader-body", children: /* @__PURE__ */ t(mi, { report: A, onOpenInBrowser: () => void Fe(A), hiddenNote: Vr(A) }) }),
      Xr
    ] });
  }
  const Qr = _i && qe !== null ? "Updating…" : qe !== null ? `Updated ${ur(qe, Ye)}` : "", De = R.length === 0 ? "" : q ? "Syncing remote sources…" : T !== null ? `Remote synced ${ur(T, Ye)}` : "", et = [
    Q.trim() && `"${Q.trim()}"`,
    x !== "inbox" && pi[x],
    j !== "all" && j.replace(/^(agent|crew):/, "")
  ].filter((e) => !!e).join(" · "), rt = (e) => {
    const i = U.find((a) => a.id === e);
    if (!(i != null && i.error)) return null;
    const n = R.find((a) => a.id === e);
    return /* @__PURE__ */ s("div", { className: "ri-src-error", children: [
      /* @__PURE__ */ s("span", { children: [
        ci(i.error, n),
        i.synced_at ? ` Showing the copy synced ${ur(i.synced_at * 1e3, Ye)}.` : ""
      ] }),
      /* @__PURE__ */ s("span", { className: "ri-src-error-actions", children: [
        e !== Pe && /* @__PURE__ */ t("button", { className: "ri-link-button", disabled: q || !!i.syncing, onClick: () => void ge(e), children: "Retry" }),
        /* @__PURE__ */ s("details", { children: [
          /* @__PURE__ */ t("summary", { children: "Details" }),
          /* @__PURE__ */ t("code", { children: i.error })
        ] })
      ] })
    ] });
  }, ar = R.filter(cr), it = (e) => e.replace(/^.*?(workspace-[^/]+\/reports)\/?$/, "$1"), Zr = (e, i, n, a) => He.filter((c) => c.source_id === e && c.enabled).map((c) => {
    const o = `${c.agent} workspace`, f = (N) => () => k({ action: "set_folder", key: c.key, enabled: N });
    return {
      key: `ws:${c.key}`,
      crew: i,
      crewNote: n,
      location: o,
      path: it(c.path),
      statusId: a,
      remove: () => void tr(`ws:${c.key}`, `${i} · ${o}`, f(!1), f(!0))
    };
  }), sr = (e, i, n) => R.filter((a) => a.folder && (a.host || "") === e).map((a) => ({ key: a.id, crew: i, crewNote: n, location: "Folder", path: a.folder, statusId: a.id, remove: () => void qr(a) })), ei = (e, i) => async () => (he((await fe({ action: "set_feed_artifacts", id: e.id, enabled: i })).feeds), !0), ri = (e) => () => k({ action: "set_local_artifacts", enabled: e }), tt = Array.from(new Set(R.filter((e) => e.folder && e.host && !ar.some((i) => i.host === e.host)).map((e) => e.host))), ii = [
    ...g.local_artifacts ? [{
      key: "artifacts:local",
      crew: "This crew",
      crewNote: "This computer",
      location: "Artifacts",
      path: "Artifact library",
      remove: () => void tr("artifacts:local", "This crew · Artifacts", ri(!1), ri(!0))
    }] : [],
    ...Zr(Pe, "This crew", "This computer", Pe),
    ...sr("", "This crew", "This computer"),
    ...ar.flatMap((e) => [
      ...e.artifacts !== !1 ? [{
        key: `artifacts:${e.id}`,
        crew: e.name,
        crewNote: e.host || "",
        location: "Artifacts",
        path: e.path || "Found automatically",
        statusId: e.id,
        remove: () => void tr(`artifacts:${e.id}`, `${e.name} · Artifacts`, ei(e, !1), ei(e, !0))
      }] : [],
      ...Zr(e.id, e.name, e.host || "", e.id),
      ...sr(e.host || "", e.name, e.host || "")
    ]),
    ...tt.flatMap((e) => sr(e, e, "SSH host")),
    ...R.filter((e) => e.url).map((e) => ({
      key: e.id,
      crew: e.name,
      crewNote: "URL feed",
      location: "Feed",
      path: e.url,
      statusId: e.id,
      remove: () => void qr(e)
    }))
  ], ti = /* @__PURE__ */ new Set(), nt = (e) => R.find((i) => i.id === e.id || i.name === e.feed), at = Ur > 0 || x === "removed" ? ["inbox", "unread", "archived", "hidden", "removed"] : ["inbox", "unread", "archived", "hidden"];
  return /* @__PURE__ */ s("div", { className: "ri-root", ref: ki, children: [
    /* @__PURE__ */ t("style", { children: gi }),
    /* @__PURE__ */ s("header", { className: "ri-header", children: [
      /* @__PURE__ */ s("div", { children: [
        /* @__PURE__ */ t("h1", { children: "Report Inbox" }),
        /* @__PURE__ */ s("p", { className: "ri-status", children: [
          /* @__PURE__ */ s("span", { children: [
            ze.length,
            " ",
            ze.length === 1 ? "report" : "reports"
          ] }),
          Qr && /* @__PURE__ */ s("span", { children: [
            " · ",
            Qr
          ] }),
          De && !q && /* @__PURE__ */ s("span", { children: [
            " · ",
            De
          ] }),
          De && q && /* @__PURE__ */ s("span", { className: "ri-syncing", children: [
            /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
            De
          ] })
        ] })
      ] }),
      /* @__PURE__ */ s("div", { className: "ri-header-actions", children: [
        /* @__PURE__ */ s("div", { className: "ri-switch", role: "group", "aria-label": "Report layout", children: [
          /* @__PURE__ */ t("button", { className: D === "cards" ? "active" : "", "aria-pressed": D === "cards", onClick: () => gr("cards"), children: "Cards" }),
          /* @__PURE__ */ t("button", { className: D === "digest" ? "active" : "", "aria-pressed": D === "digest", onClick: () => gr("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ s(
          "button",
          {
            ref: wr,
            className: "ri-button",
            "aria-haspopup": "dialog",
            "aria-expanded": ae,
            "aria-label": re.length > 0 ? `Settings, ${re.length} ${re.length === 1 ? "source" : "sources"} with errors` : "Settings",
            onClick: Yr,
            children: [
              /* @__PURE__ */ t(st, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
              "Settings",
              re.length > 0 && /* @__PURE__ */ t("span", { className: "ri-badge", "aria-hidden": "true", children: re.length })
            ]
          }
        ),
        /* @__PURE__ */ t(
          Dt,
          {
            busy: zi || q,
            label: R.length > 0 ? "Sync now" : "Refresh",
            onSync: () => void ge()
          }
        )
      ] })
    ] }),
    /* @__PURE__ */ s("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ t(
        "input",
        {
          className: "ri-search",
          value: Q,
          onChange: (e) => br(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ t("div", { className: "ri-filters", role: "group", "aria-label": "Filter reports", children: at.map((e) => /* @__PURE__ */ t("button", { className: x === e ? "active" : "", "aria-pressed": x === e, onClick: () => fr(e), children: e === "unread" ? `Unread (${Le})` : e === "removed" ? `Removed (${Ur})` : e === "hidden" && Ie > 0 ? `Hidden (${Ie})` : pi[e] }, e)) }),
      /* @__PURE__ */ s("div", { className: "ri-bulk", children: [
        x !== "removed" && Ge.length > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: Ki, children: "Mark all read" }),
        x === "inbox" && Xe.length > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: Hi, children: "Archive read" })
      ] }),
      /* @__PURE__ */ s("select", { className: "ri-select", value: j, onChange: (e) => xr(e.target.value), "aria-label": "Show reports from", children: [
        /* @__PURE__ */ t("option", { value: "all", children: "From anyone" }),
        Mr.length > 1 && /* @__PURE__ */ t("optgroup", { label: "Crews", children: Mr.map((e) => /* @__PURE__ */ t("option", { value: `crew:${e}`, children: e }, e)) }),
        /* @__PURE__ */ t("optgroup", { label: "Agents", children: Fi.map((e) => /* @__PURE__ */ t("option", { value: `agent:${e}`, children: e }, e)) })
      ] })
    ] }),
    ae && /* @__PURE__ */ t(Ft, { root: wi, notice: nr, onClose: Gi, children: /* @__PURE__ */ s("section", { className: "ri-sources", children: [
      /* @__PURE__ */ t("h3", { className: "ri-sources-heading", id: "ri-sources-title", children: "Sources" }),
      Z ? /* @__PURE__ */ s("p", { className: "ri-muted ri-syncing", children: [
        /* @__PURE__ */ t("span", { className: "ri-spinner", "aria-hidden": "true" }),
        " Loading sources…"
      ] }) : ii.length === 0 ? /* @__PURE__ */ t("p", { className: "ri-muted ri-src-empty", children: "No sources. Add one to start collecting reports." }) : /* @__PURE__ */ s("div", { className: "ri-src-list", children: [
        /* @__PURE__ */ s("div", { className: "ri-src-row ri-src-head", "aria-hidden": "true", children: [
          /* @__PURE__ */ t("span", { children: "Crew" }),
          /* @__PURE__ */ t("span", { children: "Location" }),
          /* @__PURE__ */ t("span", {})
        ] }),
        /* @__PURE__ */ t("ul", { "aria-labelledby": "ri-sources-title", children: ii.map((e) => {
          var c;
          const i = e.statusId, n = !!i && !ti.has(i);
          i && ti.add(i);
          const a = !!(i && ((c = U.find((o) => o.id === i)) != null && c.syncing));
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
                disabled: $i === e.key,
                onClick: e.remove,
                children: /* @__PURE__ */ t(ot, { size: 16, strokeWidth: 2, "aria-hidden": "true" })
              }
            ),
            n && rt(i)
          ] }, e.key);
        }) })
      ] }),
      Ai ? /* @__PURE__ */ s("form", { className: "ri-feed-form", id: "ri-add-source-form", onSubmit: Yi, "aria-labelledby": "ri-add-source", children: [
        /* @__PURE__ */ s("div", { className: "ri-feed-form-head", children: [
          /* @__PURE__ */ t("strong", { id: "ri-add-source", children: "Add source" }),
          /* @__PURE__ */ t("button", { type: "button", className: "ri-button", onClick: ir, children: "Cancel" })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ t("label", { htmlFor: "ri-add-crew", children: "Crew" }),
          /* @__PURE__ */ s("select", { id: "ri-add-crew", ref: Rr, value: ie.crew ? ie.crew.id : "local", onChange: (e) => Ni(e.target.value), children: [
            /* @__PURE__ */ t("option", { value: "local", children: "This crew" }),
            ar.map((e) => /* @__PURE__ */ t("option", { value: e.id, children: e.name }, e.id))
          ] })
        ] }),
        /* @__PURE__ */ s("div", { className: "ri-field", children: [
          /* @__PURE__ */ t("label", { htmlFor: "ri-add-where", children: "Location" }),
          /* @__PURE__ */ t("select", { id: "ri-add-where", value: ie.where, onChange: (e) => Si(e.target.value), children: ie.options.map((e) => /* @__PURE__ */ t("option", { value: e.value, disabled: e.disabled, children: e.label }, e.value)) })
        ] }),
        ie.where === "folder" && /* @__PURE__ */ s("label", { className: "ri-field", children: [
          /* @__PURE__ */ t("span", { children: "Folder path" }),
          /* @__PURE__ */ t(
            "input",
            {
              value: Ke,
              onChange: (e) => Cr(e.target.value),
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
        /* @__PURE__ */ t("div", { className: "ri-feed-form-wide ri-feed-form-submit", children: /* @__PURE__ */ t("button", { className: "ri-button primary", type: "submit", disabled: We, "aria-busy": We, children: We ? "Adding…" : "Add" }) })
      ] }) : /* @__PURE__ */ s(
        "button",
        {
          ref: _r,
          className: "ri-add-ghost",
          "aria-expanded": !1,
          onClick: qi,
          children: [
            /* @__PURE__ */ t(dt, { size: 16, strokeWidth: 2, "aria-hidden": "true" }),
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
              value: g.auto_archive_days,
              onChange: (e) => void k({ action: "set_auto_archive", days: Number(e.target.value) }),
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
              checked: g.archive_superseded,
              onChange: (e) => void k({ action: "set_auto_archive", superseded: e.target.checked })
            }
          ),
          "Archive older reports in a series, including unread reports"
        ] }),
        /* @__PURE__ */ t("p", { className: "ri-helper", children: "Runs while Report Inbox is open. Manually unarchived reports stay." })
      ] })
    ] }) }),
    !ae && nr,
    re.length > 0 && !ae && /* @__PURE__ */ s("div", { className: "ri-banner warning", children: [
      /* @__PURE__ */ t("span", { children: v.length === 1 ? /* @__PURE__ */ s(xe, { children: [
        /* @__PURE__ */ s("strong", { children: [
          v[0].feed,
          ":"
        ] }),
        " ",
        ci(v[0].error, nt(v[0])),
        " Its reports may be out of date."
      ] }) : /* @__PURE__ */ s(xe, { children: [
        re.length,
        " remote sources couldn't sync (",
        re.join(", "),
        "). Their reports may be out of date."
      ] }) }),
      /* @__PURE__ */ t("button", { className: "ri-link", onClick: Yr, children: "View sources" })
    ] }),
    x === "hidden" && /* @__PURE__ */ s("section", { className: "ri-panel", "aria-labelledby": "ri-hidden-title", children: [
      /* @__PURE__ */ s("div", { className: "ri-panel-head", children: [
        /* @__PURE__ */ t("strong", { id: "ri-hidden-title", children: "What's hidden" }),
        /* @__PURE__ */ s("span", { className: "ri-muted", children: [
          Ie,
          " ",
          Ie === 1 ? "report" : "reports",
          " hidden"
        ] })
      ] }),
      g.rules.length === 0 ? /* @__PURE__ */ t("p", { className: "ri-muted", children: "No hide rules yet. Use the ⋯ menu on a report to hide similar ones." }) : /* @__PURE__ */ t("ul", { className: "ri-rules", children: g.rules.map((e) => {
        const i = I.filter((n) => oi([{ ...e, enabled: !0 }], n)).length;
        return /* @__PURE__ */ s("li", { children: [
          /* @__PURE__ */ s("label", { children: [
            /* @__PURE__ */ t(
              "input",
              {
                type: "checkbox",
                checked: e.enabled,
                onChange: (n) => void k({ action: "toggle_rule", id: e.id, enabled: n.target.checked })
              }
            ),
            /* @__PURE__ */ t("span", { className: "ri-rule-type", children: Tt[e.type] }),
            ht(or(e))
          ] }),
          /* @__PURE__ */ s("span", { className: "ri-muted", children: [
            i,
            " ",
            i === 1 ? "report" : "reports"
          ] }),
          /* @__PURE__ */ t("button", { className: "ri-link-button", onClick: () => void k({ action: "remove_rule", id: e.id }), children: "Delete rule" })
        ] }, e.id);
      }) }),
      /* @__PURE__ */ s("fieldset", { className: "ri-kinds", children: [
        /* @__PURE__ */ t("legend", { children: "Show these artifact types" }),
        li.map((e) => /* @__PURE__ */ s("label", { children: [
          /* @__PURE__ */ t(
            "input",
            {
              type: "checkbox",
              checked: g.kinds.includes(e.kind),
              onChange: (i) => {
                const n = i.target.checked ? [...g.kinds, e.kind] : g.kinds.filter((a) => a !== e.kind);
                k({ action: "set_kinds", kinds: n }).then(() => E());
              }
            }
          ),
          e.label
        ] }, e.kind)),
        /* @__PURE__ */ s("p", { className: "ri-muted", children: [
          "Reports tagged ",
          Ue,
          " always show, whatever their type."
        ] })
      ] })
    ] }),
    !Z && jr.length > 0 && (x === "inbox" || x === "unread") && /* @__PURE__ */ t("section", { className: "ri-suggestions", "aria-label": "Suggestions", children: jr.map((e) => /* @__PURE__ */ s("div", { className: "ri-suggestion", children: [
      /* @__PURE__ */ t("span", { children: e.text }),
      /* @__PURE__ */ t("span", { className: "ri-suggestion-actions", children: e.actions.map((i, n) => /* @__PURE__ */ t("button", { className: n === 0 ? "ri-button primary" : "ri-button", onClick: i.run, children: i.label }, i.label)) })
    ] }, e.id)) }),
    Z ? /* @__PURE__ */ t("div", { className: "ri-empty", children: "Loading reports…" }) : z.length === 0 ? x === "hidden" && !Q.trim() && j === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "Nothing hidden" }),
      /* @__PURE__ */ t("p", { children: "Reports you hide with a rule show up here." })
    ] }) : x === "removed" && !Q.trim() && j === "all" ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "Nothing removed" }),
      /* @__PURE__ */ t("p", { children: "Remote reports you remove show up here, so you can restore them." })
    ] }) : Mi ? Ui ? /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "No reports match" }),
      /* @__PURE__ */ s("p", { children: [
        "Nothing matches ",
        et,
        "."
      ] }),
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: Ji, children: "Clear filters" })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "You're all caught up" }),
      /* @__PURE__ */ t("p", { children: "Every report is archived. Find them under Archived." })
    ] }) : /* @__PURE__ */ s("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "No reports yet" }),
      /* @__PURE__ */ t("p", { children: "Any HTML an agent saves to Artifacts shows up here." })
    ] }) : D === "cards" ? /* @__PURE__ */ t("div", { className: "ri-cards-layout", children: /* @__PURE__ */ t("section", { className: "ri-grid", children: z.map((e, i) => {
      var y, S;
      const n = C.has(e.key), a = !n && Pr.has(e.key), c = dr(e), o = e.description || e.snippet, f = te(e), N = i === 0 || te(z[i - 1]) !== f, le = N && x !== "hidden" && x !== "removed" ? (Pi.get(f) || 1) - 1 : 0, p = B.get(e.key);
      return /* @__PURE__ */ s("article", { className: `ri-card${!N && ve.has(f) ? " earlier" : ""}`, children: [
        /* @__PURE__ */ s("span", { className: "ri-card-top", children: [
          Ve(e),
          /* @__PURE__ */ t("span", { className: "ri-card-agent", children: [e.agent, c].filter(Boolean).join(" · ") }),
          /* @__PURE__ */ t("span", { className: "ri-card-when", children: Rt(pe(e)) }),
          !O.has(e.key) && Jr(e)
        ] }),
        /* @__PURE__ */ s(
          "button",
          {
            className: `ri-card-open${n ? "" : " unread"}`,
            "data-report-key": e.key,
            onFocus: () => yr(e.key),
            onClick: () => de(e),
            children: [
              !n && /* @__PURE__ */ s(xe, { children: [
                /* @__PURE__ */ t("span", { className: "ri-dot", "aria-hidden": "true" }),
                /* @__PURE__ */ t("span", { className: "ri-sr-only", children: "Unread: " })
              ] }),
              wt(e.name),
              a && /* @__PURE__ */ t("span", { className: "ri-updated", children: "Updated" })
            ]
          }
        ),
        p ? /* @__PURE__ */ t("span", { className: "ri-card-reason", children: p }) : o && /* @__PURE__ */ t("span", { className: "ri-card-summary", children: o }),
        (le > 0 || N && ((y = g.series[f]) == null ? void 0 : y.pinned)) && /* @__PURE__ */ s("span", { className: "ri-card-foot", children: [
          le > 0 && /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-expanded": ve.has(f), onClick: () => Xi(f), children: ve.has(f) ? "Hide earlier" : `${le} earlier` }),
          N && ((S = g.series[f]) == null ? void 0 : S.pinned) && /* @__PURE__ */ t("span", { className: "ri-pinned", children: "Pinned" })
        ] })
      ] }, e.key);
    }) }) }) : /* @__PURE__ */ t("main", { className: "ri-digest", children: Vi.map((e) => /* @__PURE__ */ s("section", { children: [
      /* @__PURE__ */ t("h2", { className: "ri-day", children: e.label }),
      e.items.map((i) => {
        const n = be === i.key;
        return /* @__PURE__ */ s(
          "details",
          {
            className: "ri-digest-item",
            open: n,
            onToggle: (a) => {
              a.currentTarget.open ? (Ce(i.key), C.has(i.key) || F("read", i.key)) : n && Ce("");
            },
            children: [
              /* @__PURE__ */ t("summary", { "data-report-key": i.key, onFocus: () => yr(i.key), children: /* @__PURE__ */ s("span", { children: [
                /* @__PURE__ */ s("span", { className: "ri-digest-title", children: [
                  !C.has(i.key) && /* @__PURE__ */ s(xe, { children: [
                    /* @__PURE__ */ t("span", { className: "ri-dot", "aria-hidden": "true" }),
                    /* @__PURE__ */ t("span", { className: "ri-sr-only", children: "Unread: " })
                  ] }),
                  i.name,
                  !C.has(i.key) && Pr.has(i.key) && /* @__PURE__ */ t("span", { className: "ri-updated", children: "Updated" })
                ] }),
                /* @__PURE__ */ s("span", { className: "ri-muted ri-meta", children: [
                  Ve(i),
                  " ",
                  [i.agent, dr(i), mr(pe(i))].filter(Boolean).join(" · ")
                ] }),
                (i.description || i.snippet) && /* @__PURE__ */ t("span", { className: "ri-digest-summary", children: i.description || i.snippet })
              ] }) }),
              /* @__PURE__ */ s("div", { className: "ri-digest-body", children: [
                Gr(i),
                n && /* @__PURE__ */ t(mi, { report: i, onOpenInBrowser: () => void Fe(i), hiddenNote: Vr(i) })
              ] })
            ]
          },
          i.key
        );
      })
    ] }, e.label)) }),
    !Z && /* @__PURE__ */ t("p", { className: "ri-hint", children: /* @__PURE__ */ t("button", { className: "ri-link-button", "aria-expanded": Ae, onClick: () => ye((e) => !e), children: "Keyboard shortcuts" }) }),
    Ae && /* @__PURE__ */ s("div", { className: "ri-shortcuts", role: "region", "aria-label": "Keyboard shortcuts", children: [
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
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => ye(!1), children: "Close" })
    ] }),
    Xr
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
  Kt as default
};
