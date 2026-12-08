import { jsxs as i, jsx as t } from "react/jsx-runtime";
import { useAppApi as ae } from "@kirocrew/app-sdk";
import { useState as o, useCallback as g, useEffect as T, useMemo as w } from "react";
const k = "/apps/report-inbox/api", ie = "report-inbox:view", X = "report-inbox:seen", Se = { read: [], archived: [], deleted: [] };
function Ce(r) {
  const s = (r.tags || []).find((d) => d.startsWith("agent:"));
  return s ? s.slice(6) || "Unknown agent" : r.session_title || r.source || "Unknown agent";
}
function Te(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: Ce(r),
    description: r.description,
    tags: r.tags,
    created_at: r.created_at,
    updated_at: r.updated_at,
    snippet: r.snippet
  };
}
function Re(r) {
  return {
    key: String(r.key),
    source: "remote",
    sourceName: String(r.source_name || "Remote feed"),
    name: String(r.name || "Untitled report"),
    agent: String(r.agent || "Remote agent"),
    description: r.description,
    created_at: r.created_at,
    updated_at: r.updated_at,
    html: r.html
  };
}
function C(r) {
  const s = r.updated_at || r.created_at;
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
function Ae(r) {
  if (!r) return "Earlier";
  const s = /* @__PURE__ */ new Date(), d = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(), h = Math.round((d(s) - d(r)) / 864e5);
  return h === 0 ? "Today" : h === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === s.getFullYear() ? void 0 : "numeric"
  });
}
function Z(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function $e() {
  try {
    return localStorage.getItem(ie) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function ee(r) {
  return {
    read: Array.isArray(r == null ? void 0 : r.read) ? r.read : [],
    archived: Array.isArray(r == null ? void 0 : r.archived) ? r.archived : [],
    deleted: Array.isArray(r == null ? void 0 : r.deleted) ? r.deleted : []
  };
}
function ne({ title: r, html: s }) {
  return /* @__PURE__ */ t(
    "iframe",
    {
      className: "ri-frame",
      title: r,
      sandbox: "",
      referrerPolicy: "no-referrer",
      srcDoc: s
    }
  );
}
function _e({ slug: r, title: s }) {
  const d = ae(), [h, x] = o(""), [R, A] = o("");
  return T(() => {
    let $ = !0;
    return x(""), A(""), d.get(`/api/artifacts/${encodeURIComponent(r)}`).then((_) => {
      $ && x(_.content || "<p>This report is empty.</p>");
    }).catch(() => {
      $ && A("Could not load this report.");
    }), () => {
      $ = !1;
    };
  }, [d, r]), R ? /* @__PURE__ */ t("p", { className: "ri-error", children: R }) : h ? /* @__PURE__ */ t(ne, { title: s, html: h }) : /* @__PURE__ */ t("p", { className: "ri-muted", children: "Loading report…" });
}
function re({ report: r }) {
  return r.source === "remote" ? r.html ? /* @__PURE__ */ t(ne, { title: r.name, html: r.html }) : /* @__PURE__ */ t("p", { className: "ri-muted", children: "This report has no content." }) : /* @__PURE__ */ t(_e, { slug: r.slug || r.key, title: r.name });
}
function ze() {
  var G;
  const r = ae(), [s, d] = o([]), [h, x] = o([]), [R, A] = o([]), [$, _] = o([]), [N, B] = o(Se), [S, H] = o($e), [E, oe] = o("inbox"), [z, se] = o("all"), [j, de] = o(""), [F, U] = o(""), [ce, D] = o(""), [le, pe] = o(!1), [q, M] = o(""), [Y, V] = o(""), [J, W] = o(""), [K, me] = o(!0), [O, f] = o(""), p = g(async () => {
    const e = r.get(`${k}/remote-reports`).catch(() => null).then((L) => {
      L ? (x((Array.isArray(L.reports) ? L.reports : []).map(Re)), A(Array.isArray(L.errors) ? L.errors : [])) : A([{ feed: "Remote feeds", error: "Could not load remote reports." }]);
    }), [a, n, l] = await Promise.all([
      r.get("/api/artifacts?tag=report-inbox&kind=html&snippet=1").catch(() => null),
      r.get(`${k}/state`).catch(() => null),
      r.get(`${k}/config`).catch(() => null)
    ]);
    a ? (d((Array.isArray(a.artifacts) ? a.artifacts : []).map(Te)), f("")) : f("Could not load local reports. Check that Report Inbox is enabled."), n && B(ee(n)), l && _(Array.isArray(l.feeds) ? l.feeds : []), me(!1), await e;
  }, [r]);
  T(() => {
    p();
  }, [p]), T(() => {
    const e = window.setInterval(() => {
      p();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [p]), T(() => {
    try {
      localStorage.setItem(ie, S);
    } catch {
    }
  }, [S]);
  const m = w(() => [...s, ...h].sort(
    (e, a) => {
      var n, l;
      return (((n = C(a)) == null ? void 0 : n.getTime()) || 0) - (((l = C(e)) == null ? void 0 : l.getTime()) || 0);
    }
  ), [s, h]), c = w(() => new Set(N.read), [N.read]), b = w(() => new Set(N.archived), [N.archived]), I = w(() => new Set(N.deleted), [N.deleted]), ue = w(() => Array.from(new Set(m.map((e) => e.agent))).sort(), [m]), P = w(() => {
    const e = j.trim().toLowerCase();
    return m.filter((a) => {
      if (I.has(a.key)) return !1;
      const n = b.has(a.key);
      return (E === "archived" ? !n : n) || E === "unread" && c.has(a.key) || z !== "all" && a.agent !== z ? !1 : e ? `${a.name} ${a.description || ""} ${a.snippet || ""} ${a.agent} ${a.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [m, I, b, c, E, z, j]), y = m.find((e) => e.key === F) || null, v = m.filter(
    (e) => !I.has(e.key) && !b.has(e.key) && !c.has(e.key)
  ).length, [ge, he] = o(
    typeof Notification > "u" ? "unsupported" : Notification.permission
  );
  T(() => {
    document.title = v > 0 ? `(${v}) Report Inbox` : "Report Inbox";
  }, [v]), T(() => {
    if (K) return;
    let e = null;
    try {
      const n = localStorage.getItem(X);
      e = n ? JSON.parse(n) : null;
    } catch {
      e = null;
    }
    const a = e ? m.filter(
      (n) => !e.includes(n.key) && !I.has(n.key) && !b.has(n.key) && !c.has(n.key)
    ) : [];
    a.length > 0 && typeof Notification < "u" && Notification.permission === "granted" && new Notification(
      a.length === 1 ? `New report: ${a[0].name}` : `${a.length} new reports`,
      { body: a.slice(0, 3).map((n) => n.agent).join(", ") }
    );
    try {
      localStorage.setItem(X, JSON.stringify(m.map((n) => n.key)));
    } catch {
    }
  }, [m, K, I, b, c]);
  const xe = g(async () => {
    typeof Notification > "u" || he(await Notification.requestPermission());
  }, []), u = g(async (e, a) => {
    try {
      const n = await r.request(`${k}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: e, key: a })
      });
      B(ee(n));
    } catch {
      f("Could not save that change.");
    }
  }, [r]), fe = g((e) => {
    U(e.key), c.has(e.key) || u("read", e.key);
  }, [c, u]), be = g((e) => {
    u(b.has(e.key) ? "unarchive" : "archive", e.key);
  }, [b, u]), ye = g(async (e) => {
    const a = e.source === "local" ? `Delete "${e.name}" from Artifacts? This cannot be undone.` : `Remove "${e.name}" from this inbox? It stays in the remote feed.`;
    if (window.confirm(a))
      try {
        e.source === "local" ? (await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await u("forget", e.key)) : await u("delete", e.key), F === e.key && (U(""), D("")), await p();
      } catch {
        f("Could not delete this report.");
      }
  }, [r, p, F, u]), ve = g(async (e) => {
    e.preventDefault();
    try {
      const a = await r.request(`${k}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_feed", name: q, url: Y, token: J })
      });
      _(a.feeds), M(""), V(""), W(""), f(""), await p();
    } catch {
      f("Could not add that feed. Use HTTPS, or HTTP on localhost.");
    }
  }, [r, q, J, Y, p]), we = g(async (e) => {
    try {
      const a = await r.request(`${k}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_feed", id: e })
      });
      _(a.feeds), await p();
    } catch {
      f("Could not remove that feed.");
    }
  }, [r, p]), ke = w(() => {
    const e = [];
    for (const a of P) {
      const n = Ae(C(a)), l = e[e.length - 1];
      l && l.label === n ? l.items.push(a) : e.push({ label: n, items: [a] });
    }
    return e;
  }, [P]), Ne = g(async (e) => {
    const a = e.key.split(":"), n = e.source === "remote" ? { source: "remote", source_id: a[1], id: a.slice(2).join(":") } : { source: "local", id: e.slug || e.key };
    try {
      await r.request(`${k}/open`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(n)
      });
    } catch {
      f("Could not open this report in the browser.");
    }
  }, [r]), Q = (e) => /* @__PURE__ */ i("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void Ne(e), children: "Open in browser" }),
    /* @__PURE__ */ i("button", { className: "ri-button", onClick: () => void u(c.has(e.key) ? "unread" : "read", e.key), children: [
      "Mark ",
      c.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => be(e), children: b.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ t("button", { className: "ri-button danger", onClick: () => void ye(e), children: e.source === "local" ? "Delete" : "Remove" })
  ] });
  return S === "cards" && y ? /* @__PURE__ */ i("div", { className: "ri-root ri-reader", children: [
    /* @__PURE__ */ t("style", { children: te }),
    /* @__PURE__ */ i("header", { className: "ri-reader-header", children: [
      /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => U(""), children: "← Back to inbox" }),
      /* @__PURE__ */ i("div", { className: "ri-reader-title", children: [
        /* @__PURE__ */ t("h1", { children: y.name }),
        /* @__PURE__ */ i("p", { className: "ri-muted", children: [
          y.agent,
          " · ",
          y.sourceName,
          " · ",
          (G = C(y)) == null ? void 0 : G.toLocaleString()
        ] })
      ] }),
      Q(y)
    ] }),
    O && /* @__PURE__ */ t("div", { className: "ri-banner", children: O }),
    /* @__PURE__ */ t("div", { className: "ri-reader-body", children: /* @__PURE__ */ t(re, { report: y }) })
  ] }) : /* @__PURE__ */ i("div", { className: "ri-root", children: [
    /* @__PURE__ */ t("style", { children: te }),
    /* @__PURE__ */ i("header", { className: "ri-header", children: [
      /* @__PURE__ */ i("div", { children: [
        /* @__PURE__ */ i("h1", { children: [
          "Report Inbox",
          v > 0 ? ` (${v})` : ""
        ] }),
        /* @__PURE__ */ i("p", { children: [
          m.length,
          " reports · ",
          v,
          " unread"
        ] })
      ] }),
      /* @__PURE__ */ i("div", { className: "ri-header-actions", children: [
        ge === "default" && /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void xe(), children: "Notify me" }),
        /* @__PURE__ */ i("div", { className: "ri-switch", "aria-label": "Report layout", children: [
          /* @__PURE__ */ t("button", { className: S === "cards" ? "active" : "", onClick: () => H("cards"), children: "Cards" }),
          /* @__PURE__ */ t("button", { className: S === "digest" ? "active" : "", onClick: () => H("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => pe((e) => !e), children: "Sources" }),
        /* @__PURE__ */ t("button", { className: "ri-button", onClick: () => void p(), children: "Refresh" })
      ] })
    ] }),
    /* @__PURE__ */ i("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ t(
        "input",
        {
          className: "ri-search",
          value: j,
          onChange: (e) => de(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ t("div", { className: "ri-filters", children: ["inbox", "unread", "archived"].map((e) => /* @__PURE__ */ t("button", { className: E === e ? "active" : "", onClick: () => oe(e), children: e === "inbox" ? "Inbox" : e === "unread" ? `Unread (${v})` : "Archived" }, e)) }),
      /* @__PURE__ */ i("select", { className: "ri-select", value: z, onChange: (e) => se(e.target.value), "aria-label": "Filter by agent", children: [
        /* @__PURE__ */ t("option", { value: "all", children: "All agents" }),
        ue.map((e) => /* @__PURE__ */ t("option", { value: e, children: e }, e))
      ] })
    ] }),
    le && /* @__PURE__ */ i("section", { className: "ri-sources", children: [
      /* @__PURE__ */ i("div", { className: "ri-source-row", children: [
        /* @__PURE__ */ i("div", { children: [
          /* @__PURE__ */ t("strong", { children: "This crew" }),
          /* @__PURE__ */ t("p", { children: "Local artifacts tagged report-inbox." })
        ] }),
        /* @__PURE__ */ t("span", { className: "ri-tag", children: "Local" })
      ] }),
      $.map((e) => /* @__PURE__ */ i("div", { className: "ri-source-row", children: [
        /* @__PURE__ */ i("div", { children: [
          /* @__PURE__ */ t("strong", { children: e.name }),
          /* @__PURE__ */ i("p", { children: [
            e.url,
            " · ",
            e.has_token ? "token saved" : "no token"
          ] })
        ] }),
        /* @__PURE__ */ t("button", { className: "ri-button danger", onClick: () => void we(e.id), children: "Remove" })
      ] }, e.id)),
      R.length > 0 && /* @__PURE__ */ t("div", { className: "ri-source-errors", children: R.map((e, a) => /* @__PURE__ */ i("p", { children: [
        /* @__PURE__ */ i("strong", { children: [
          e.feed,
          ":"
        ] }),
        " ",
        e.error
      ] }, `${e.feed}-${a}`)) }),
      /* @__PURE__ */ i("form", { className: "ri-feed-form", onSubmit: ve, children: [
        /* @__PURE__ */ t("strong", { children: "Add remote feed" }),
        /* @__PURE__ */ t("input", { value: q, onChange: (e) => M(e.target.value), placeholder: "Name", required: !0 }),
        /* @__PURE__ */ t("input", { value: Y, onChange: (e) => V(e.target.value), placeholder: "https://example.com/manifest.json", required: !0 }),
        /* @__PURE__ */ t("input", { value: J, onChange: (e) => W(e.target.value), placeholder: "Bearer token (optional)", type: "password" }),
        /* @__PURE__ */ t("button", { className: "ri-button primary", type: "submit", children: "Add feed" })
      ] }),
      /* @__PURE__ */ t("p", { className: "ri-muted", children: "Remote feeds use HTTPS. HTTP is allowed on localhost for testing." })
    ] }),
    O && /* @__PURE__ */ t("div", { className: "ri-banner", children: O }),
    K ? /* @__PURE__ */ t("div", { className: "ri-empty", children: "Loading reports…" }) : P.length === 0 ? /* @__PURE__ */ i("div", { className: "ri-empty", children: [
      /* @__PURE__ */ t("strong", { children: "No reports here" }),
      /* @__PURE__ */ t("p", { children: "Ask an agent to publish one with the publish-report skill." })
    ] }) : S === "cards" ? /* @__PURE__ */ t("div", { className: "ri-cards-layout", children: /* @__PURE__ */ t("section", { className: "ri-grid", children: P.map((e) => {
      const a = c.has(e.key);
      return /* @__PURE__ */ i(
        "button",
        {
          className: "ri-card",
          onClick: () => fe(e),
          children: [
            /* @__PURE__ */ i("span", { className: "ri-card-top", children: [
              /* @__PURE__ */ t("span", { className: "ri-avatar", children: e.agent.slice(0, 2).toUpperCase() }),
              !a && /* @__PURE__ */ t("span", { className: "ri-unread", children: "Unread" })
            ] }),
            /* @__PURE__ */ t("span", { className: "ri-card-title", children: e.name }),
            /* @__PURE__ */ t("span", { className: "ri-card-summary", children: e.description || e.snippet || "No summary provided." }),
            /* @__PURE__ */ i("span", { className: "ri-card-foot", children: [
              /* @__PURE__ */ i("span", { children: [
                e.agent,
                " · ",
                e.sourceName
              ] }),
              /* @__PURE__ */ t("span", { children: Z(C(e)) })
            ] })
          ]
        },
        e.key
      );
    }) }) }) : /* @__PURE__ */ t("main", { className: "ri-digest", children: ke.map((e) => /* @__PURE__ */ i("section", { children: [
      /* @__PURE__ */ t("h2", { className: "ri-day", children: e.label }),
      e.items.map((a) => {
        const n = ce === a.key;
        return /* @__PURE__ */ i(
          "details",
          {
            className: "ri-digest-item",
            open: n,
            onToggle: (l) => {
              l.currentTarget.open ? (D(a.key), c.has(a.key) || u("read", a.key)) : n && D("");
            },
            children: [
              /* @__PURE__ */ t("summary", { children: /* @__PURE__ */ i("span", { children: [
                /* @__PURE__ */ i("span", { className: "ri-digest-title", children: [
                  !c.has(a.key) && /* @__PURE__ */ t("span", { className: "ri-dot" }),
                  a.name
                ] }),
                /* @__PURE__ */ i("span", { className: "ri-muted", children: [
                  a.agent,
                  " · ",
                  a.sourceName,
                  " · ",
                  Z(C(a))
                ] }),
                /* @__PURE__ */ t("span", { className: "ri-digest-summary", children: a.description || a.snippet || "No summary provided." })
              ] }) }),
              /* @__PURE__ */ i("div", { className: "ri-digest-body", children: [
                Q(a),
                n && /* @__PURE__ */ t(re, { report: a })
              ] })
            ]
          },
          a.key
        );
      })
    ] }, e.label)) })
  ] });
}
const te = `
.ri-root { --ri-accent: var(--accent, #4f46e5); height:100%; min-height:0; overflow:auto; background:var(--bg); color:var(--text); font:14px/1.5 var(--font-body, system-ui, sans-serif); }
.ri-header { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:22px 28px 16px; border-bottom:1px solid var(--border); }
.ri-header h1 { margin:0; font-size:23px; letter-spacing:-.02em; }
.ri-header p { margin:3px 0 0; color:var(--muted); font-size:12px; }
.ri-header-actions { display:flex; align-items:center; gap:10px; flex-wrap:wrap; }
.ri-switch { display:flex; padding:3px; border:1px solid var(--border); border-radius:9px; background:var(--card); }
.ri-switch button { border:0; background:transparent; color:var(--muted); padding:6px 13px; border-radius:6px; cursor:pointer; }
.ri-switch button.active { background:var(--bg); color:var(--text); box-shadow:0 1px 3px color-mix(in srgb, var(--text) 12%, transparent); }
.ri-button { border:1px solid var(--border); background:var(--card); color:var(--text); border-radius:8px; padding:7px 11px; cursor:pointer; }
.ri-button:hover { border-color:var(--ri-accent); }
.ri-button.primary { background:var(--ri-accent); border-color:var(--ri-accent); color:var(--bg); }
.ri-button.danger { color:var(--danger); }
.ri-toolbar { display:flex; align-items:center; gap:12px; padding:14px 28px; border-bottom:1px solid var(--border); flex-wrap:wrap; }
.ri-search { flex:1; min-width:180px; max-width:360px; padding:8px 11px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); outline:none; }
.ri-search:focus { border-color:var(--ri-accent); }
.ri-filters { display:flex; gap:5px; }
.ri-filters button { border:0; background:transparent; color:var(--muted); padding:7px 10px; border-radius:7px; cursor:pointer; }
.ri-filters button.active { background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); }
.ri-select { margin-left:auto; padding:7px 10px; border:1px solid var(--border); border-radius:8px; background:var(--card); color:var(--text); }
.ri-sources { margin:14px 28px 0; padding:16px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-source-row { display:flex; align-items:center; justify-content:space-between; gap:14px; padding:10px 0; border-bottom:1px solid var(--border); }
.ri-source-row p { margin:3px 0 0; color:var(--muted); font-size:12px; overflow-wrap:anywhere; }
.ri-source-errors { margin-top:12px; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); font-size:12px; }
.ri-source-errors p { margin:3px 0; }
.ri-feed-form { display:grid; grid-template-columns:1fr 1.4fr 1fr auto; gap:8px; align-items:center; margin-top:14px; }
.ri-feed-form strong { grid-column:1 / -1; }
.ri-feed-form input { min-width:0; padding:8px 10px; border:1px solid var(--border); border-radius:8px; background:var(--bg); color:var(--text); }
.ri-banner { margin:14px 28px 0; padding:10px 12px; border:1px solid var(--danger); border-radius:8px; color:var(--danger); }
.ri-empty { display:grid; place-content:center; min-height:300px; text-align:center; color:var(--muted); }
.ri-empty p { margin:6px 0 0; }
.ri-cards-layout { padding:22px 28px 30px; }
.ri-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(280px,1fr)); gap:14px; align-content:start; }
.ri-card { display:flex; flex-direction:column; min-width:0; padding:17px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; cursor:pointer; }
.ri-card:hover { border-color:var(--ri-accent); }
.ri-card-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:13px; }
.ri-avatar { display:grid; place-items:center; width:34px; height:34px; border-radius:9px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; font-weight:750; }
.ri-unread { padding:2px 8px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; }
.ri-card-title { font-size:16px; font-weight:650; }
.ri-card-summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; min-height:42px; margin:6px 0 16px; color:var(--muted); font-size:12px; }
.ri-card-foot { display:flex; justify-content:space-between; gap:8px; margin-top:auto; padding-top:12px; border-top:1px solid var(--border); color:var(--muted); font-size:11px; }
.ri-tag { display:inline-block; padding:3px 9px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; }
.ri-muted { color:var(--muted); font-size:12px; }
.ri-error { color:var(--danger); }
.ri-detail-actions { display:flex; flex-wrap:wrap; gap:8px; margin:16px 0; }
.ri-frame { display:block; width:100%; height:460px; margin-top:16px; border:1px solid var(--border); border-radius:10px; background:#fff; }
.ri-digest { max-width:820px; margin:0 auto; padding:26px 24px 40px; }
.ri-day { margin:24px 0 10px; color:var(--muted); font-size:11px; font-weight:600; text-transform:uppercase; letter-spacing:.08em; }
.ri-digest-item { margin-bottom:10px; padding:18px 20px; border:1px solid var(--border); border-radius:12px; background:var(--card); }
.ri-digest-item summary { cursor:pointer; list-style:none; }
.ri-digest-item summary::-webkit-details-marker { display:none; }
.ri-digest-title { display:flex; align-items:center; gap:8px; font-size:17px; font-weight:600; }
.ri-dot { width:7px; height:7px; border-radius:50%; background:var(--ri-accent); flex:none; }
.ri-digest-summary { display:block; margin-top:6px; color:var(--muted); }
.ri-digest-body { margin-top:16px; padding-top:4px; border-top:1px solid var(--border); }
.ri-reader { display:flex; flex-direction:column; overflow:hidden; }
.ri-reader-header { display:flex; align-items:center; gap:16px; flex-wrap:wrap; padding:14px 28px; border-bottom:1px solid var(--border); }
.ri-reader-title { flex:1; min-width:200px; }
.ri-reader-title h1 { margin:0; font-size:19px; overflow-wrap:anywhere; }
.ri-reader-title p { margin:2px 0 0; }
.ri-reader-header .ri-detail-actions { margin:0; }
.ri-reader-body { flex:1; min-height:0; display:flex; flex-direction:column; padding:16px 28px 24px; }
.ri-reader-body .ri-frame { flex:1; height:auto; min-height:300px; margin-top:0; }
@media (max-width:1000px) { .ri-feed-form { grid-template-columns:1fr; } }
@media (max-width:680px) { .ri-header,.ri-toolbar { padding-left:16px; padding-right:16px; } .ri-grid { grid-template-columns:1fr; } .ri-select { margin-left:0; } .ri-digest { padding:18px 14px 30px; } .ri-sources { margin-left:16px; margin-right:16px; } .ri-reader-header,.ri-reader-body { padding-left:16px; padding-right:16px; } }
`;
export {
  ze as default
};
