import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { ambientAudio } from '../utils/ambientAudio';

export function AmbientMusicControl() {
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    return () => {
      ambientAudio.stop();
    };
  }, []);

  const handleToggle = () => {
    const next = ambientAudio.toggle();
    setPlaying(next);
  };

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={playing}
      aria-label={playing ? 'Pause ambient instrumental sound' : 'Play ambient instrumental sound'}
      title={playing ? 'Pause Ambient Sound' : 'Play Ambient Tanpura Resonance'}
      className="fixed bottom-5 right-5 z-30 min-h-[44px] px-4 py-2 bg-[#241A16]/95 text-[#F8F3E9] border border-[#B18A51]/50 shadow-[0_10px_28px_rgba(36,26,22,0.28)] hover:border-[#B18A51] transition-all duration-200 inline-flex items-center gap-2.5 text-xs font-medium tracking-wide cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B18A51]"
    >
      {playing ? (
        <Volume2 className="w-4 h-4 text-[#B18A51] shrink-0" />
      ) : (
        <VolumeX className="w-4 h-4 text-[#D9C8AE] shrink-0" />
      )}
      <span className="whitespace-nowrap">{playing ? 'Ambient On' : 'Ambient Sound'}</span>
    </button>
  );
}
