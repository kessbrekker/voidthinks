type Player = Pick<YT.Player, 'setVolume' | 'mute' | 'unMute' | 'playVideo' | 'getPlayerState'>;
type Options = { startMuted: boolean; volume: () => number; onSoundRequired: (required: boolean) => void; onBlocked: () => void };

export function createYouTubePlayback(player: Player, options: Options) {
  let mutedStartup = options.startMuted;
  const sync = () => {
    const volume = options.volume();
    player.setVolume(volume);
    if (mutedStartup || volume === 0) player.mute(); else player.unMute();
    options.onSoundRequired(mutedStartup && volume > 0);
  };
  const start = () => { sync(); player.playVideo(); };
  const blocked = () => {
    if (mutedStartup) { options.onBlocked(); return; }
    // A rejected sound attempt must not leave the background paused.
    mutedStartup = true; start();
  };
  return {
    start,
    play: () => { mutedStartup = false; start(); },
    setVolume: () => { mutedStartup = false; sync(); },
    blocked,
    checkStartup: () => {
      const state = player.getPlayerState();
      // Buffering already has an active play request; do not restart it.
      if (state !== 1 && state !== 3) blocked();
    },
  };
}
