import { jsxs as i, jsx as a, Fragment as be } from "react/jsx-runtime";
import { useAppApi as ee } from "@kirocrew/app-sdk";
import { useState as n, useCallback as b, useEffect as I, useMemo as y } from "react";
const w = "/apps/report-inbox/api", re = "report-inbox:view", ye = { read: [], archived: [], deleted: [] };
function ve(r) {
  const s = (r.tags || []).find((d) => d.startsWith("agent:"));
  return s ? s.slice(6) || "Unknown agent" : r.session_title || r.source || "Unknown agent";
}
function ke(r) {
  return {
    key: r.slug,
    slug: r.slug,
    source: "local",
    sourceName: "This crew",
    name: r.name,
    agent: ve(r),
    description: r.description,
    tags: r.tags,
    created_at: r.created_at,
    updated_at: r.updated_at,
    snippet: r.snippet
  };
}
function we(r) {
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
function N(r) {
  const s = r.updated_at || r.created_at;
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}
function Ne(r) {
  if (!r) return "Earlier";
  const s = /* @__PURE__ */ new Date(), d = (h) => new Date(h.getFullYear(), h.getMonth(), h.getDate()).getTime(), g = Math.round((d(s) - d(r)) / 864e5);
  return g === 0 ? "Today" : g === 1 ? "Yesterday" : r.toLocaleDateString(void 0, {
    month: "long",
    day: "numeric",
    year: r.getFullYear() === s.getFullYear() ? void 0 : "numeric"
  });
}
function G(r) {
  return r ? r.toLocaleTimeString(void 0, { hour: "numeric", minute: "2-digit" }) : "";
}
function Se() {
  try {
    return localStorage.getItem(re) === "digest" ? "digest" : "cards";
  } catch {
    return "cards";
  }
}
function X(r) {
  return {
    read: Array.isArray(r == null ? void 0 : r.read) ? r.read : [],
    archived: Array.isArray(r == null ? void 0 : r.archived) ? r.archived : [],
    deleted: Array.isArray(r == null ? void 0 : r.deleted) ? r.deleted : []
  };
}
function ae({ title: r, html: s }) {
  return /* @__PURE__ */ a(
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
function Ce({ slug: r, title: s }) {
  const d = ee(), [g, h] = n(""), [S, C] = n("");
  return I(() => {
    let T = !0;
    return h(""), C(""), d.get(`/api/artifacts/${encodeURIComponent(r)}`).then((R) => {
      T && h(R.content || "<p>This report is empty.</p>");
    }).catch(() => {
      T && C("Could not load this report.");
    }), () => {
      T = !1;
    };
  }, [d, r]), S ? /* @__PURE__ */ a("p", { className: "ri-error", children: S }) : g ? /* @__PURE__ */ a(ae, { title: s, html: g }) : /* @__PURE__ */ a("p", { className: "ri-muted", children: "Loading report…" });
}
function Z({ report: r }) {
  return r.source === "remote" ? r.html ? /* @__PURE__ */ a(ae, { title: r.name, html: r.html }) : /* @__PURE__ */ a("p", { className: "ri-muted", children: "This report has no content." }) : /* @__PURE__ */ a(Ce, { slug: r.slug || r.key, title: r.name });
}
function Le() {
  var Q;
  const r = ee(), [s, d] = n([]), [g, h] = n([]), [S, C] = n([]), [T, R] = n([]), [v, q] = n(ye), [A, Y] = n(Se), [_, te] = n("inbox"), [z, ie] = n("all"), [U, ne] = n(""), [E, H] = n(""), [K, $] = n(""), [oe, se] = n(!1), [D, M] = n(""), [P, B] = n(""), [j, J] = n(""), [de, ce] = n(!0), [V, x] = n(""), l = b(async () => {
    const e = r.get(`${w}/remote-reports`).catch(() => null).then((L) => {
      L ? (h((Array.isArray(L.reports) ? L.reports : []).map(we)), C(Array.isArray(L.errors) ? L.errors : [])) : C([{ feed: "Remote feeds", error: "Could not load remote reports." }]);
    }), [t, o, c] = await Promise.all([
      r.get("/api/artifacts?tag=report-inbox&kind=html&snippet=1").catch(() => null),
      r.get(`${w}/state`).catch(() => null),
      r.get(`${w}/config`).catch(() => null)
    ]);
    t ? (d((Array.isArray(t.artifacts) ? t.artifacts : []).map(ke)), x("")) : x("Could not load local reports. Check that Report Inbox is enabled."), o && q(X(o)), c && R(Array.isArray(c.feeds) ? c.feeds : []), ce(!1), await e;
  }, [r]);
  I(() => {
    l();
  }, [l]), I(() => {
    const e = window.setInterval(() => {
      l();
    }, 3e4);
    return () => window.clearInterval(e);
  }, [l]), I(() => {
    try {
      localStorage.setItem(re, A);
    } catch {
    }
  }, [A]);
  const f = y(() => [...s, ...g].sort(
    (e, t) => {
      var o, c;
      return (((o = N(t)) == null ? void 0 : o.getTime()) || 0) - (((c = N(e)) == null ? void 0 : c.getTime()) || 0);
    }
  ), [s, g]), m = y(() => new Set(v.read), [v.read]), k = y(() => new Set(v.archived), [v.archived]), O = y(() => new Set(v.deleted), [v.deleted]), le = y(() => Array.from(new Set(f.map((e) => e.agent))).sort(), [f]), F = y(() => {
    const e = U.trim().toLowerCase();
    return f.filter((t) => {
      if (O.has(t.key)) return !1;
      const o = k.has(t.key);
      return (_ === "archived" ? !o : o) || _ === "unread" && m.has(t.key) || z !== "all" && t.agent !== z ? !1 : e ? `${t.name} ${t.description || ""} ${t.snippet || ""} ${t.agent} ${t.sourceName}`.toLowerCase().includes(e) : !0;
    });
  }, [f, O, k, m, _, z, U]), p = f.find((e) => e.key === E) || null, pe = f.filter(
    (e) => !O.has(e.key) && !k.has(e.key) && !m.has(e.key)
  ).length, u = b(async (e, t) => {
    try {
      const o = await r.request(`${w}/state`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: e, key: t })
      });
      q(X(o));
    } catch {
      x("Could not save that change.");
    }
  }, [r]), me = b((e) => {
    H(e.key), $(""), m.has(e.key) || u("read", e.key);
  }, [m, u]), ue = b((e) => {
    u(k.has(e.key) ? "unarchive" : "archive", e.key);
  }, [k, u]), ge = b(async (e) => {
    const t = e.source === "local" ? `Delete "${e.name}" from Artifacts? This cannot be undone.` : `Remove "${e.name}" from this inbox? It stays in the remote feed.`;
    if (window.confirm(t))
      try {
        e.source === "local" ? (await r.request(`/api/artifacts/${encodeURIComponent(e.slug || e.key)}`, { method: "DELETE" }), await u("forget", e.key)) : await u("delete", e.key), E === e.key && (H(""), $("")), await l();
      } catch {
        x("Could not delete this report.");
      }
  }, [r, l, E, u]), he = b(async (e) => {
    e.preventDefault();
    try {
      const t = await r.request(`${w}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add_feed", name: D, url: P, token: j })
      });
      R(t.feeds), M(""), B(""), J(""), x(""), await l();
    } catch {
      x("Could not add that feed. Use HTTPS, or HTTP on localhost.");
    }
  }, [r, D, j, P, l]), xe = b(async (e) => {
    try {
      const t = await r.request(`${w}/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove_feed", id: e })
      });
      R(t.feeds), await l();
    } catch {
      x("Could not remove that feed.");
    }
  }, [r, l]), fe = y(() => {
    const e = [];
    for (const t of F) {
      const o = Ne(N(t)), c = e[e.length - 1];
      c && c.label === o ? c.items.push(t) : e.push({ label: o, items: [t] });
    }
    return e;
  }, [F]), W = (e) => /* @__PURE__ */ i("div", { className: "ri-detail-actions", children: [
    /* @__PURE__ */ i("button", { className: "ri-button", onClick: () => void u(m.has(e.key) ? "unread" : "read", e.key), children: [
      "Mark ",
      m.has(e.key) ? "unread" : "read"
    ] }),
    /* @__PURE__ */ a("button", { className: "ri-button", onClick: () => ue(e), children: k.has(e.key) ? "Unarchive" : "Archive" }),
    /* @__PURE__ */ a("button", { className: "ri-button danger", onClick: () => void ge(e), children: e.source === "local" ? "Delete" : "Remove" })
  ] });
  return /* @__PURE__ */ i("div", { className: "ri-root", children: [
    /* @__PURE__ */ a("style", { children: Te }),
    /* @__PURE__ */ i("header", { className: "ri-header", children: [
      /* @__PURE__ */ i("div", { children: [
        /* @__PURE__ */ a("h1", { children: "Report Inbox" }),
        /* @__PURE__ */ i("p", { children: [
          f.length,
          " reports · ",
          pe,
          " unread"
        ] })
      ] }),
      /* @__PURE__ */ i("div", { className: "ri-header-actions", children: [
        /* @__PURE__ */ i("div", { className: "ri-switch", "aria-label": "Report layout", children: [
          /* @__PURE__ */ a("button", { className: A === "cards" ? "active" : "", onClick: () => Y("cards"), children: "Cards" }),
          /* @__PURE__ */ a("button", { className: A === "digest" ? "active" : "", onClick: () => Y("digest"), children: "Digest" })
        ] }),
        /* @__PURE__ */ a("button", { className: "ri-button", onClick: () => se((e) => !e), children: "Sources" }),
        /* @__PURE__ */ a("button", { className: "ri-button", onClick: () => void l(), children: "Refresh" })
      ] })
    ] }),
    /* @__PURE__ */ i("div", { className: "ri-toolbar", children: [
      /* @__PURE__ */ a(
        "input",
        {
          className: "ri-search",
          value: U,
          onChange: (e) => ne(e.target.value),
          placeholder: "Search reports",
          "aria-label": "Search reports"
        }
      ),
      /* @__PURE__ */ a("div", { className: "ri-filters", children: ["inbox", "unread", "archived"].map((e) => /* @__PURE__ */ a("button", { className: _ === e ? "active" : "", onClick: () => te(e), children: e === "inbox" ? "Inbox" : e === "unread" ? "Unread" : "Archived" }, e)) }),
      /* @__PURE__ */ i("select", { className: "ri-select", value: z, onChange: (e) => ie(e.target.value), "aria-label": "Filter by agent", children: [
        /* @__PURE__ */ a("option", { value: "all", children: "All agents" }),
        le.map((e) => /* @__PURE__ */ a("option", { value: e, children: e }, e))
      ] })
    ] }),
    oe && /* @__PURE__ */ i("section", { className: "ri-sources", children: [
      /* @__PURE__ */ i("div", { className: "ri-source-row", children: [
        /* @__PURE__ */ i("div", { children: [
          /* @__PURE__ */ a("strong", { children: "This crew" }),
          /* @__PURE__ */ a("p", { children: "Local artifacts tagged report-inbox." })
        ] }),
        /* @__PURE__ */ a("span", { className: "ri-tag", children: "Local" })
      ] }),
      T.map((e) => /* @__PURE__ */ i("div", { className: "ri-source-row", children: [
        /* @__PURE__ */ i("div", { children: [
          /* @__PURE__ */ a("strong", { children: e.name }),
          /* @__PURE__ */ i("p", { children: [
            e.url,
            " · ",
            e.has_token ? "token saved" : "no token"
          ] })
        ] }),
        /* @__PURE__ */ a("button", { className: "ri-button danger", onClick: () => void xe(e.id), children: "Remove" })
      ] }, e.id)),
      S.length > 0 && /* @__PURE__ */ a("div", { className: "ri-source-errors", children: S.map((e, t) => /* @__PURE__ */ i("p", { children: [
        /* @__PURE__ */ i("strong", { children: [
          e.feed,
          ":"
        ] }),
        " ",
        e.error
      ] }, `${e.feed}-${t}`)) }),
      /* @__PURE__ */ i("form", { className: "ri-feed-form", onSubmit: he, children: [
        /* @__PURE__ */ a("strong", { children: "Add remote feed" }),
        /* @__PURE__ */ a("input", { value: D, onChange: (e) => M(e.target.value), placeholder: "Name", required: !0 }),
        /* @__PURE__ */ a("input", { value: P, onChange: (e) => B(e.target.value), placeholder: "https://example.com/manifest.json", required: !0 }),
        /* @__PURE__ */ a("input", { value: j, onChange: (e) => J(e.target.value), placeholder: "Bearer token (optional)", type: "password" }),
        /* @__PURE__ */ a("button", { className: "ri-button primary", type: "submit", children: "Add feed" })
      ] }),
      /* @__PURE__ */ a("p", { className: "ri-muted", children: "Remote feeds use HTTPS. HTTP is allowed on localhost for testing." })
    ] }),
    V && /* @__PURE__ */ a("div", { className: "ri-banner", children: V }),
    de ? /* @__PURE__ */ a("div", { className: "ri-empty", children: "Loading reports…" }) : F.length === 0 ? /* @__PURE__ */ i("div", { className: "ri-empty", children: [
      /* @__PURE__ */ a("strong", { children: "No reports here" }),
      /* @__PURE__ */ a("p", { children: "Ask an agent to publish one with the publish-report skill." })
    ] }) : A === "cards" ? /* @__PURE__ */ i("div", { className: "ri-cards-layout", children: [
      /* @__PURE__ */ a("section", { className: "ri-grid", children: F.map((e) => {
        const t = m.has(e.key);
        return /* @__PURE__ */ i(
          "button",
          {
            className: `ri-card ${E === e.key ? "selected" : ""}`,
            onClick: () => me(e),
            children: [
              /* @__PURE__ */ i("span", { className: "ri-card-top", children: [
                /* @__PURE__ */ a("span", { className: "ri-avatar", children: e.agent.slice(0, 2).toUpperCase() }),
                !t && /* @__PURE__ */ a("span", { className: "ri-unread", children: "Unread" })
              ] }),
              /* @__PURE__ */ a("span", { className: "ri-card-title", children: e.name }),
              /* @__PURE__ */ a("span", { className: "ri-card-summary", children: e.description || e.snippet || "No summary provided." }),
              /* @__PURE__ */ i("span", { className: "ri-card-foot", children: [
                /* @__PURE__ */ i("span", { children: [
                  e.agent,
                  " · ",
                  e.sourceName
                ] }),
                /* @__PURE__ */ a("span", { children: G(N(e)) })
              ] })
            ]
          },
          e.key
        );
      }) }),
      /* @__PURE__ */ a("aside", { className: "ri-detail", children: p ? /* @__PURE__ */ i(be, { children: [
        /* @__PURE__ */ a("span", { className: "ri-tag", children: p.sourceName }),
        /* @__PURE__ */ a("h2", { children: p.name }),
        /* @__PURE__ */ i("p", { className: "ri-muted", children: [
          p.agent,
          " · ",
          (Q = N(p)) == null ? void 0 : Q.toLocaleString()
        ] }),
        /* @__PURE__ */ a("p", { children: p.description || p.snippet || "No summary provided." }),
        /* @__PURE__ */ a("div", { className: "ri-detail-actions", children: /* @__PURE__ */ a("button", { className: "ri-button primary", onClick: () => $(p.key), children: "Read report" }) }),
        W(p),
        K === p.key && /* @__PURE__ */ a(Z, { report: p })
      ] }) : /* @__PURE__ */ a("p", { className: "ri-muted", children: "Select a report to read it." }) })
    ] }) : /* @__PURE__ */ a("main", { className: "ri-digest", children: fe.map((e) => /* @__PURE__ */ i("section", { children: [
      /* @__PURE__ */ a("h2", { className: "ri-day", children: e.label }),
      e.items.map((t) => {
        const o = K === t.key;
        return /* @__PURE__ */ i(
          "details",
          {
            className: "ri-digest-item",
            open: o,
            onToggle: (c) => {
              c.currentTarget.open ? ($(t.key), m.has(t.key) || u("read", t.key)) : o && $("");
            },
            children: [
              /* @__PURE__ */ a("summary", { children: /* @__PURE__ */ i("span", { children: [
                /* @__PURE__ */ i("span", { className: "ri-digest-title", children: [
                  !m.has(t.key) && /* @__PURE__ */ a("span", { className: "ri-dot" }),
                  t.name
                ] }),
                /* @__PURE__ */ i("span", { className: "ri-muted", children: [
                  t.agent,
                  " · ",
                  t.sourceName,
                  " · ",
                  G(N(t))
                ] }),
                /* @__PURE__ */ a("span", { className: "ri-digest-summary", children: t.description || t.snippet || "No summary provided." })
              ] }) }),
              /* @__PURE__ */ i("div", { className: "ri-digest-body", children: [
                W(t),
                o && /* @__PURE__ */ a(Z, { report: t })
              ] })
            ]
          },
          t.key
        );
      })
    ] }, e.label)) })
  ] });
}
const Te = `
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
.ri-cards-layout { display:grid; grid-template-columns:minmax(0,1fr) 390px; gap:20px; padding:22px 28px 30px; }
.ri-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-content:start; }
.ri-card { display:flex; flex-direction:column; min-width:0; padding:17px; border:1px solid var(--border); border-radius:13px; background:var(--card); color:var(--text); text-align:left; cursor:pointer; }
.ri-card:hover { border-color:var(--ri-accent); }
.ri-card.selected { outline:2px solid var(--ri-accent); }
.ri-card-top { display:flex; align-items:center; justify-content:space-between; margin-bottom:13px; }
.ri-avatar { display:grid; place-items:center; width:34px; height:34px; border-radius:9px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; font-weight:750; }
.ri-unread { padding:2px 8px; border-radius:99px; background:color-mix(in srgb, var(--ri-accent) 14%, transparent); color:var(--ri-accent); font-size:11px; }
.ri-card-title { font-size:16px; font-weight:650; }
.ri-card-summary { display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; min-height:42px; margin:6px 0 16px; color:var(--muted); font-size:12px; }
.ri-card-foot { display:flex; justify-content:space-between; gap:8px; margin-top:auto; padding-top:12px; border-top:1px solid var(--border); color:var(--muted); font-size:11px; }
.ri-detail { align-self:start; min-width:0; padding:22px; border:1px solid var(--border); border-radius:13px; background:var(--card); }
.ri-detail h2 { margin:10px 0 4px; font-size:21px; }
.ri-detail p { overflow-wrap:anywhere; }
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
@media (max-width:1000px) { .ri-cards-layout { grid-template-columns:1fr; } .ri-feed-form { grid-template-columns:1fr; } }
@media (max-width:680px) { .ri-header,.ri-toolbar { padding-left:16px; padding-right:16px; } .ri-grid { grid-template-columns:1fr; } .ri-select { margin-left:0; } .ri-digest { padding:18px 14px 30px; } .ri-sources { margin-left:16px; margin-right:16px; } }
`;
export {
  Le as default
};
