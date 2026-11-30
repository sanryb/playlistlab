export function MusicArtwork({
  seed,
  small = false,
}: {
  seed: string;
  small?: boolean;
}) {
  const tone = [...seed].reduce((n, char) => n + char.charCodeAt(0), 0) % 5;
  return (
    <span
      className={"music-art art-" + tone + (small ? " is-small" : "")}
      aria-hidden="true"
    >
      <span className="music-art-orbit" />
      <span className="music-art-orbit second" />
      <span className="music-art-bars">
        {[30, 56, 82, 48, 100, 70, 42, 65, 28].map((height, i) => (
          <i key={i} style={{ height: height + "%" }} />
        ))}
      </span>
      <span className="music-art-word">PLAYLISTLAB</span>
    </span>
  );
}
