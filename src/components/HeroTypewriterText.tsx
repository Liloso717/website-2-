import React, { useState, useEffect } from 'react';

export const HeroTypewriterText = React.memo(function HeroTypewriterText({
  text,
  speed = 38,
  startDelay = 600,
}: {
  text: string;
  speed?: number;
  startDelay?: number;
}) {
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    let intervalId: ReturnType<typeof setInterval>;
    let currentIndex = 0;

    timeoutId = setTimeout(() => {
      intervalId = setInterval(() => {
        if (currentIndex < text.length) {
          currentIndex++;
          setDisplayed(text.slice(0, currentIndex));
        } else {
          setDone(true);
          clearInterval(intervalId);
        }
      }, speed);
    }, startDelay);

    return () => {
      clearTimeout(timeoutId);
      clearInterval(intervalId);
    };
  }, [text, speed, startDelay]);

  return (
    <>
      <span>{displayed}</span>
      {!done && (
        <span
          className="inline-block w-[2px] h-[1.05em] bg-[var(--scheme-accent)] align-middle ml-[2px] animate-cursor-blink"
          aria-hidden="true"
        />
      )}
    </>
  );
});
