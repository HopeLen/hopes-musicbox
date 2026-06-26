// Hope's Musicbox (mobile) — TrackPlayer playback service.
//
// This module registers the background service that reacts to playback events
// and pushes them into the Zustand player store. Must be registered as the
// playback service BEFORE the app's UI mounts.
//
//   // in App.tsx entry:
//   import { registerPlaybackService } from './store/playbackService'
//   registerPlaybackService()

import TrackPlayer, { Event } from "react-native-track-player";
import { usePlayerStore } from "./playerStore";

export function registerPlaybackService() {
  TrackPlayer.registerPlaybackService(async () => {
    TrackPlayer.addEventListener(Event.PlaybackState, (e) => {
      usePlayerStore.getState()._onState(e.state);
    });
    TrackPlayer.addEventListener(Event.PlaybackProgressUpdated, (e) => {
      usePlayerStore.getState()._onProgress(e.position, e.duration, e.buffered);
    });
    TrackPlayer.addEventListener(Event.PlaybackTrackChanged, (e) => {
      if (typeof e.track === "number") {
        usePlayerStore.getState()._onTrackChanged(e.track);
      } else if (e.track == null && e.position === 0) {
        // queue ended
        usePlayerStore.getState()._onEnded();
      }
    });
    TrackPlayer.addEventListener(Event.PlaybackQueueEnded, () => {
      usePlayerStore.getState()._onEnded();
    });
    TrackPlayer.addEventListener(Event.RemotePlay, () =>
      usePlayerStore.getState().resume(),
    );
    TrackPlayer.addEventListener(Event.RemotePause, () =>
      usePlayerStore.getState().pause(),
    );
    TrackPlayer.addEventListener(Event.RemoteNext, () =>
      usePlayerStore.getState().next(),
    );
    TrackPlayer.addEventListener(Event.RemotePrevious, () =>
      usePlayerStore.getState().prev(),
    );
    TrackPlayer.addEventListener(Event.RemoteSeek, (e) =>
      usePlayerStore.getState().seek(e.position),
    );
  });
}
