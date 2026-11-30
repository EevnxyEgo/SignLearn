import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PlayIcon, RefreshIcon } from "../ui/Icons";
import { letterImage } from "../../features/bisindo/alphabetImages";
import { describeSkipped } from "../../features/bisindo/spelling";

const SPEEDS = [
  { label: "Pelan", ms: 1100 },
  { label: "Sedang", ms: 750 },
  { label: "Cepat", ms: 450 },
];

export default function SpelledPhrase({ spelled, reducedMotion }) {
  const [cursor, setCursor] = useState(-1);
  const [speedIndex, setSpeedIndex] = useState(1);
  const timerRef = useRef(null);

  const flat = useMemo(
    () =>
      spelled.words.flatMap((word, wordIndex) => word.letters.map((char) => ({ char, wordIndex }))),
    [spelled],
  );

  const stop = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = null;
    setCursor(-1);
  }, []);

  useEffect(() => {
    stop();
  }, [spelled, stop]);
  useEffect(() => stop, [stop]);

  const playing = cursor >= 0;

  const play = () => {
    if (playing) {
      stop();
      return;
    }
    if (!flat.length) return;

    setCursor(0);
    timerRef.current = setInterval(() => {
      setCursor((current) => {
        if (current + 1 >= flat.length) {
          clearInterval(timerRef.current);
          timerRef.current = null;
          return -1;
        }
        return current + 1;
      });
    }, SPEEDS[speedIndex].ms);
  };

  const changeSpeed = (index) => {
    setSpeedIndex(index);
    if (playing) stop();
  };

  const note = describeSkipped(spelled.skipped);
  let flatIndex = -1;

  return (
    <div className="kids-spell-result">
      <div className="kids-spell-words" aria-label="Ejaan BISINDO">
        {spelled.words.map((word, wordIndex) => (
          <div className="kids-spell-word" key={`${word.text}-${wordIndex}`}>
            <div className="kids-spell-letters">
              {word.letters.map((char, letterIndex) => {
                flatIndex += 1;
                const isCurrent = flatIndex === cursor;
                return (
                  <figure
                    key={`${char}-${letterIndex}`}
                    className={`kids-spell-letter${isCurrent ? " is-current" : ""}`}
                  >
                    <img
                      src={letterImage(char)}
                      alt={`Isyarat BISINDO huruf ${char}`}
                      loading="lazy"
                      draggable="false"
                    />
                    <figcaption aria-hidden="true">{char}</figcaption>
                  </figure>
                );
              })}
            </div>
            <span className="kids-spell-word-label">{word.text}</span>
          </div>
        ))}
      </div>

      <p className="sr-only" role="status">
        {spelled.words.map((word) => `${word.text}: ${word.letters.join(", ")}`).join(". ")}
      </p>

      {note && <p className="kids-spell-note">{note}</p>}

      <div className="kids-spell-controls">
        <button
          type="button"
          className="kids-control-button kids-control-primary"
          onClick={play}
          disabled={!flat.length}
        >
          {playing ? <RefreshIcon size={16} /> : <PlayIcon size={16} />}
          {playing ? "Hentikan" : "Peragakan"}
        </button>

        <div className="kids-spell-speeds" role="group" aria-label="Kecepatan peragaan">
          {SPEEDS.map((speed, index) => (
            <button
              type="button"
              key={speed.label}
              className={index === speedIndex ? "is-active" : ""}
              aria-pressed={index === speedIndex}
              onClick={() => changeSpeed(index)}
            >
              {speed.label}
            </button>
          ))}
        </div>

        <span className="kids-spell-count">
          {spelled.letterCount} huruf
          {spelled.words.length > 1 ? ` · ${spelled.words.length} kata` : ""}
          {playing && !reducedMotion ? ` · huruf ke-${cursor + 1}` : ""}
        </span>
      </div>
    </div>
  );
}
