const BAR_DELAYS = [
  "[animation-delay:0ms]",
  "[animation-delay:150ms]",
  "[animation-delay:300ms]",
  "[animation-delay:100ms]",
  "[animation-delay:250ms]",
] as const

/** Decorative equaliser that animates while the microphone is live (hidden from assistive tech). */
export function MicLevelBars() {
  return (
    <span className="flex h-6 items-center gap-1" aria-hidden="true">
      {BAR_DELAYS.map((delay) => (
        <span
          key={delay}
          className={`h-full w-1 origin-center animate-mic-bar rounded-full bg-danger ${delay}`}
        />
      ))}
    </span>
  )
}
