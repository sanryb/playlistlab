import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "./components";
import { useStore } from "./store";
import { usePreferences } from "./preferences";
import { useState } from "react";
import { radioTemplates, templateTracks, type RadioTemplateId } from "./radioTools";
import { formatTime, totalDuration } from "./lib";
import { kindNames } from "./planning";

export function NewPlan() {
  const {preferences} = usePreferences();
  const [formError,setFormError] = useState("");
  const [template,setTemplate] = useState<RadioTemplateId>("empty");
  const selectedTemplate = radioTemplates.find(t => t.id === template)!;
  const [params,setParams] = useSearchParams(), navigate = useNavigate(), store = useStore();
  const mode = params.get("mode"), selected = mode === "radio" || mode === "playlist";
  return <main id="main" tabIndex={-1} className="new-plan-page"><Link className="fl-back" to="/playlists">← Moje plany</Link><h1>Co dziś układamy?</h1><p>Wybierz swój tryb. Resztę dopasujemy do Ciebie.</p>
    <div className="plan-mode-choices" role="group" aria-label="Rodzaj planu">
      <button className="radio-choice" aria-pressed={mode === "radio"} onClick={() => setParams({mode:"radio"})}><span aria-hidden="true">◉</span><strong>Audycja radiowa</strong><small>Muzyka, wejścia i jingle w ustalonym czasie.</small></button>
      <button aria-pressed={mode === "playlist"} onClick={() => setParams({mode:"playlist"})}><span aria-hidden="true">♫</span><strong>Playlista</strong><small>Twoja muzyka, klimat i kolejność utworów.</small></button>
    </div>
    {selected && <form key={mode} className="fl-form new-plan-form" onSubmit={e => {
      e.preventDefault(); setFormError(""); const f = new FormData(e.currentTarget), title = String(f.get("title") || "").trim();
      const minutes = Number(f.get("minutes")), startsAt = String(f.get("start") || "18:00");
      if (!title || (mode === "radio" && (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(startsAt)))) return;
      const items = mode === "radio" ? templateTracks(template) : [];
      if (totalDuration(items)>minutes*60 && mode === "radio") {setFormError("Wybrany szablon jest dłuższy niż pasmo. Zwiększ długość audycji lub wybierz pustą audycję.");return;}
      const id = store.createPlaylist(title,"",{mode,startsAt,targetSeconds:mode === "radio" ? minutes*60 : 3600});
      if(items.length) store.addTracksToPlaylist(items,id);
      navigate("/playlist/"+id);
    }}><h2>{mode === "radio" ? "Nowa audycja" : "Nowa playlista"}</h2><label>Nazwa<input name="title" required maxLength={120} placeholder={mode === "radio" ? "Np. Nocne pasmo" : "Np. Muzyka na dobry dzień"} /></label>
      {mode === "radio" && <div className="fl-form-grid"><label>Godzina rozpoczęcia<input type="time" name="start" required defaultValue={preferences.radioStart} /></label><label>Długość audycji (min)<input type="number" name="minutes" required min="1" max="1440" defaultValue={preferences.radioMinutes} /></label></div>}
      {mode === "radio" && <div className="radio-template-picker"><label>Szablon audycji<select value={template} onChange={e=>setTemplate(e.target.value as RadioTemplateId)}>{radioTemplates.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label><p>{selectedTemplate.detail}</p>{selectedTemplate.items.length>0 && <><ul>{selectedTemplate.items.map((t,i)=><li key={i}><span>{t.title}<small>{kindNames[t.kind]}</small></span><strong>{formatTime(t.duration)}</strong></li>)}</ul><small>To edytowalny plan z przykładowymi czasami, bez nagrań. Po utworzeniu dodaj muzykę i rozmieść ją między wejściami.</small></>}</div>}
      {formError && <p className="fl-error" role="alert">{formError}</p>}
      <Button type="submit">{mode === "radio" ? "Utwórz audycję" : "Utwórz playlistę"}</Button>
    </form>}
  </main>;
}
