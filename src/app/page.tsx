"use client";

import { FormEvent, useState } from "react";
import { requestExport, requestResearch } from "@/lib/client";
import type { CampaignBrief, ResearchMode, ResearchResponse } from "@/lib/types";

const initialBrief: CampaignBrief = { business: "", audience: "", goal: "", seedHandle: "" };

export default function Home() {
  const [brief, setBrief] = useState(initialBrief);
  const [research, setResearch] = useState<ResearchResponse>();
  const [mode, setMode] = useState<ResearchMode>("demo");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function findInfluencers(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await requestResearch(brief, fetch, mode);
      setResearch(result);
      setBrief(result.brief);
      setSelected(new Set(result.results.slice(0, 3).map((item) => item.handle)));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Research failed.");
    } finally { setBusy(false); }
  }

  function toggle(handle: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(handle)) next.delete(handle); else next.add(handle);
      return next;
    });
  }

  async function exportSelected() {
    if (!research || selected.size === 0) { setError("Select at least one creator to export."); return; }
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await requestExport({
        brief: research.brief,
        sourceMode: research.sourceMode,
        results: research.results.filter((item) => selected.has(item.handle)),
      });
      if (result.mode === "google-sheets" && result.url) {
        window.open(result.url, "_blank", "noopener,noreferrer");
        setNotice("Selected creators were added to Google Sheets.");
      } else if (result.csv) {
        const url = URL.createObjectURL(new Blob([result.csv], { type: "text/csv;charset=utf-8" }));
        const link = document.createElement("a");
        link.href = url; link.download = "x-influencer-shortlist.csv"; link.click();
        URL.revokeObjectURL(url);
        setNotice(result.warning ?? "CSV downloaded.");
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Export failed.");
    } finally { setBusy(false); }
  }

  return (
    <main>
      <header className="topbar"><div><span className="mark">X</span><strong>Xfluence Finder</strong></div><span className="tag">Campaign research, simplified</span></header>
      <section className="hero">
        <p className="eyebrow">Find the right voices</p>
        <h1>Turn a campaign brief into an <em>actionable creator shortlist.</em></h1>
        <p className="hero-copy">Describe what you sell, who you want to reach, and your campaign goal. We rank relevant X creators and explain every match.</p>
        <ol className="how-it-works" aria-label="How Xfluence Finder works">
          <li className="how-step"><span>01</span><div><strong>Describe</strong><p>Share what you&apos;re promoting, your audience, and campaign goal.</p></div></li>
          <li className="how-step"><span>02</span><div><strong>Discover</strong><p>See ranked X creators with clear reasons behind every match.</p></div></li>
          <li className="how-step"><span>03</span><div><strong>Shortlist</strong><p>Select the strongest creators and export your shortlist for outreach.</p></div></li>
        </ol>
      </section>

      <section className="workspace">
        <form className="brief" onSubmit={findInfluencers}>
          <div className="section-heading"><span>01</span><div><h2>Campaign brief</h2><p>Three answers. No marketing jargon required.</p></div></div>
          <label>What are you promoting?<textarea required value={brief.business} onChange={(e) => setBrief({...brief, business:e.target.value})} placeholder="e.g. Privacy-first analytics for small SaaS teams" /></label>
          <label>Who should these creators reach?<textarea required value={brief.audience} onChange={(e) => setBrief({...brief, audience:e.target.value})} placeholder="e.g. English-speaking startup founders in India" /></label>
          <label>What is the campaign goal?<textarea required value={brief.goal} onChange={(e) => setBrief({...brief, goal:e.target.value})} placeholder="e.g. Build product awareness before launch" /></label>
          <label>Reference X handle <small>optional</small><input value={brief.seedHandle ?? ""} onChange={(e) => setBrief({...brief, seedHandle:e.target.value})} placeholder="@example" /></label>
          <fieldset className="mode-picker" style={{border:"1px solid var(--line)", borderRadius:10, marginTop:18}}>
            <legend>Research source</legend>
            <label style={{display:"flex", gap:8, alignItems:"flex-start", margin:"8px 0"}}><input style={{width:"auto", margin:2}} type="radio" name="mode" value="demo" checked={mode === "demo"} onChange={() => setMode("demo")} /><span><b>Demo — 30 profiles</b><small style={{display:"block"}}>Complete deterministic dataset</small></span></label>
            <label style={{display:"flex", gap:8, alignItems:"flex-start", margin:"8px 0"}}><input style={{width:"auto", margin:2}} type="radio" name="mode" value="live" checked={mode === "live"} onChange={() => setMode("live")} /><span><b>Live Apify</b><small style={{display:"block"}}>Up to 10 results on the free plan</small></span></label>
          </fieldset>
          <button className="primary" disabled={busy}>{busy ? "Working…" : research ? "Run research again" : "Find influencers"}<span>→</span></button>
          <p className="privacy">Uses public profile data only. Missing metrics are never invented.</p>
        </form>

        <div className="results">
          <div className="section-heading"><span>02</span><div><h2>Your shortlist</h2><p>{research ? `${research.results.length} ranked creators found` : "Your ranked matches will appear here"}</p></div></div>
          <div aria-live="polite">{error && <p className="alert error">{error}</p>}{notice && <p className="alert success">{notice}</p>}{research?.warning && <p className="alert warning">{research.warning}</p>}</div>
          {!research ? (
            <div className="empty"><div className="radar">◎</div><h3>Ready when you are</h3><p>Complete the campaign brief to see ranked creators, fit scores, and reasons to inspect each profile.</p></div>
          ) : (
            <>
              <div className="criteria">
                <div><strong>How suitability is scored</strong><span>Transparent weighted criteria</span></div>
                <ul>
                  <li><b>{research.brief.seedHandle ? "45%" : "55%"}</b> Industry & product relevance</li>
                  <li><b>25%</b> Audience & geographic fit</li>
                  <li><b>20%</b> Recent activity evidence</li>
                  <li><b>{research.brief.seedHandle ? "10%" : "0%"}</b> Reference-handle similarity</li>
                </ul>
                {!research.brief.seedHandle && <p>No reference handle supplied, so its 10% weight moves to industry relevance.</p>}
              </div>
              <div className="source"><span className={research.sourceMode === "apify-live" ? "live" : "demo"}></span>{research.sourceMode === "apify-live" ? "Live research via Apify" : "Demo data — deterministic fallback"}</div>
              <div className="cards">
                {research.results.map((item) => (
                  <article className={selected.has(item.handle) ? "card selected" : "card"} key={item.handle}>
                    <label className="check"><input type="checkbox" checked={selected.has(item.handle)} onChange={() => toggle(item.handle)} /><span></span></label>
                    <div className="rank">#{item.rank}</div>
                    <div className="identity"><div className="avatar">{item.name.slice(0,1)}</div><div><h3>{item.name}</h3><a href={item.profileUrl} target="_blank" rel="noreferrer">@{item.handle.replace(/^@/, "")} ↗</a></div><strong>{item.fitScore}<small>/100 fit</small></strong></div>
                    <p className="bio">{item.bio}</p>
                    <div className="topics">{item.topics.slice(0,4).map((topic) => <span key={topic}>{topic}</span>)}</div>
                    {item.scoreBreakdown && <div className="breakdown">
                      <span>Industry <b>{item.scoreBreakdown.industryRelevance}</b></span>
                      <span>Audience <b>{item.scoreBreakdown.audienceFit}</b></span>
                      <span>Activity <b>{item.scoreBreakdown.activityEngagement}</b></span>
                      <span>Seed <b>{item.scoreBreakdown.seedSimilarity}</b></span>
                    </div>}
                    <ul className="reasons">{item.fitReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul>
                    <div className="meta"><span>{item.followers?.toLocaleString() ?? "—"} followers</span><span>{item.engagementRate ? `${item.engagementRate}% engagement` : "Engagement unavailable"}</span></div>
                  </article>
                ))}
              </div>
              <div className="export"><div><strong>{selected.size} selected</strong><span>Export only the creators you want to inspect.</span></div><button className="primary" onClick={exportSelected} disabled={busy || selected.size === 0}>Export shortlist <span>↓</span></button></div>
            </>
          )}
        </div>
      </section>
    </main>
  );
}
