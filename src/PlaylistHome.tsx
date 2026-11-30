import { Link } from "react-router-dom";
import { useState } from "react";
import { useStore } from "./store";
import { formatTime, totalDuration } from "./lib";
import { MusicArtwork } from "./MusicArtwork";
import { isMusic, validMetric } from "./playlistOrdering";

export function PlaylistHome() {
  const store = useStore();
  const [filter,setFilter] = useState<"all" | "radio" | "playlist">("all");
  const plans = store.playlists.filter(p => filter === "all" || (p.mode || "playlist") === filter);
  return <main id="main" tabIndex={-1} className="playlist-home">
    <header className="playlist-home-heading"><span>TWOJA MUZYKA, TWÓJ PLAN</span><h1>Moje plany</h1><p>Przygotuj audycję albo ułóż muzykę dla siebie.</p></header>
    <div className="home-create-single"><Link to="/new" className="button"><span aria-hidden="true">+</span> Utwórz nowy plan</Link></div>
    <div className="home-mode-filters" role="group" aria-label="Filtruj plany">{([['all','Wszystko'],['radio','Audycje'],['playlist','Playlisty']] as const).map(([value,label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value)}>{label}</button>)}</div>
    <section className="playlist-grid" aria-label="Zapisane plany">
      {plans.map(plan => {
        const tracks = store.playlistTracks(plan);
        const rated = tracks.filter(t => isMusic(t) && validMetric(t,"energy") !== null);
        const energy = rated.length ? Math.round(rated.reduce((sum,t) => sum + t.energy!,0) / rated.length) : null;
        return <Link to={"/playlist/" + plan.id} className="playlist-home-card" key={plan.id}>
          <span className="playlist-card-art"><MusicArtwork seed={plan.title} /><span className={"plan-mode-badge"+(plan.mode === "radio" ? " is-radio" : "")}>{plan.mode === "radio" ? "◉ Audycja" : "♫ Playlista"}</span><span className="playlist-open-icon" aria-hidden="true">↗</span></span>
          <strong>{plan.title}</strong><small>{plan.mode === "radio" ? "Audycja" : "Playlista"} · {tracks.length} pozycji · {formatTime(totalDuration(tracks))}</small>
          {plan.mode === "radio" ? <span className="playlist-card-energy">Start {plan.startsAt || "18:00"} · Pasmo {formatTime(plan.targetSeconds || 3600)}</span> : energy !== null && <span className="playlist-card-energy"><span aria-hidden="true"><i style={{width:energy+"%"}} /></span>Energia {energy}/100{rated.length < tracks.filter(isMusic).length ? " · część utworów" : ""}</span>}
        </Link>;
      })}
    </section>
    {!plans.length && <p className="home-no-plans">{filter === "radio" ? "Tu pojawią się Twoje audycje. Utwórz nowy plan i wybierz audycję." : filter === "playlist" ? "Tu pojawią się Twoje playlisty. Utwórz nowy plan i wybierz playlistę." : "Twój pierwszy plan zaczyna się powyżej."}</p>}
  </main>;
}
