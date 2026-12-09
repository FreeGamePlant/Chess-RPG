/**
 * Sistema central de áudio do Chess RPG.
 *
 * Usa o sistema de áudio nativo do Three.js e mantém canais separados
 * para música e efeitos sonoros.
 *
 * Observação: navegadores podem exigir uma interação do usuário antes
 * de permitir a reprodução de áudio. Chame resumeAudioContext() após
 * um clique/toque do jogador, por exemplo no botão "Iniciar".
 */

export const AUDIO_CHANNELS = Object.freeze({
  MUSIC: "music",
  EFFECTS: "effects",
});

const DEFAULT_CHANNEL_VOLUMES = Object.freeze({
  [AUDIO_CHANNELS.MUSIC]: 0.7,
  [AUDIO_CHANNELS.EFFECTS]: 1,
});

function clampVolume(value) {
  const number = Number(value);

  if (!Number.isFinite(number)) {
    throw new TypeError("O volume precisa ser um número válido.");
  }

  return Math.min(1, Math.max(0, number));
}

function validateId(id) {
  if (typeof id !== "string" || id.trim() === "") {
    throw new TypeError("O áudio precisa possuir um ID não vazio.");
  }
}

export function createAudioSystem(THREE, camera = null) {
  if (!THREE?.AudioListener || !THREE?.AudioLoader || !THREE?.Audio) {
    throw new Error("A instância do Three.js não oferece as classes de áudio necessárias.");
  }

  const listener = new THREE.AudioListener();
  const loader = new THREE.AudioLoader();
  const sounds = new Map();
  const channelVolumes = { ...DEFAULT_CHANNEL_VOLUMES };
  let masterVolume = 1;
  let destroyed = false;

  if (camera?.add) {
    camera.add(listener);
  }

  function ensureActive() {
    if (destroyed) {
      throw new Error("O sistema de áudio já foi destruído.");
    }
  }

  function applySoundVolume(entry) {
    entry.sound.setVolume(
      clampVolume(entry.volume * channelVolumes[entry.channel] * masterVolume),
    );
  }

  async function resumeAudioContext() {
    ensureActive();

    const context = listener.context;

    if (context?.state === "suspended") {
      await context.resume();
    }

    return context?.state ?? "unavailable";
  }

  async function loadSound(id, url, options = {}) {
    ensureActive();
    validateId(id);

    if (typeof url !== "string" || url.trim() === "") {
      throw new TypeError("Informe o caminho do arquivo de áudio.");
    }

    if (sounds.has(id)) {
      throw new Error(`Já existe um áudio registrado com o ID "${id}".`);
    }

    const channel = options.channel ?? AUDIO_CHANNELS.EFFECTS;

    if (!Object.values(AUDIO_CHANNELS).includes(channel)) {
      throw new Error(`Canal de áudio desconhecido: ${channel}`);
    }

    const isPositional = options.positional === true;
    let sound;

    if (isPositional) {
      if (!THREE.PositionalAudio) {
        throw new Error("THREE.PositionalAudio não está disponível.");
      }
      sound = new THREE.PositionalAudio(listener);
    } else {
      sound = new THREE.Audio(listener);
    }

    const entry = {
      id,
      url,
      sound,
      channel,
      volume: clampVolume(options.volume ?? 1),
      loaded: false,
      positional: isPositional,
      attachedTo: null,
    };

    sounds.set(id, entry);

    try {
      const buffer = await loader.loadAsync(url);

      if (destroyed || sounds.get(id) !== entry) {
        return null;
      }

      sound.setBuffer(buffer);
      sound.setLoop(options.loop === true);

      if (isPositional) {
        sound.setRefDistance(options.refDistance ?? 1);
        sound.setRolloffFactor(options.rolloffFactor ?? 1);
      }

      if (options.attachTo) {
        options.attachTo.add(sound);
        entry.attachedTo = options.attachTo;
      }

      entry.loaded = true;
      applySoundVolume(entry);

      return sound;
    } catch (error) {
      if (sounds.get(id) === entry) {
        sounds.delete(id);
      }
      throw error;
    }
  }

  async function playSound(id, options = {}) {
    ensureActive();
    validateId(id);

    const entry = sounds.get(id);

    if (!entry) {
      throw new Error(`Áudio não encontrado: ${id}`);
    }

    if (!entry.loaded) {
      throw new Error(`O áudio "${id}" ainda não terminou de carregar.`);
    }

    await resumeAudioContext();

    if (options.restart === true && entry.sound.isPlaying) {
      entry.sound.stop();
    }

    if (!entry.sound.isPlaying) {
      entry.sound.play();
    }

    return entry.sound;
  }

  function pauseSound(id) {
    ensureActive();
    const entry = sounds.get(id);

    if (!entry) return false;
    if (entry.sound.isPlaying) entry.sound.pause();

    return true;
  }

  function stopSound(id) {
    ensureActive();
    const entry = sounds.get(id);

    if (!entry) return false;
    if (entry.sound.isPlaying) entry.sound.stop();

    return true;
  }

  function setSoundVolume(id, volume) {
    ensureActive();
    const entry = sounds.get(id);

    if (!entry) {
      throw new Error(`Áudio não encontrado: ${id}`);
    }

    entry.volume = clampVolume(volume);
    applySoundVolume(entry);

    return entry.volume;
  }

  function setChannelVolume(channel, volume) {
    ensureActive();

    if (!Object.prototype.hasOwnProperty.call(channelVolumes, channel)) {
      throw new Error(`Canal de áudio desconhecido: ${channel}`);
    }

    channelVolumes[channel] = clampVolume(volume);

    for (const entry of sounds.values()) {
      if (entry.channel === channel) applySoundVolume(entry);
    }

    return channelVolumes[channel];
  }

  function setMasterVolume(volume) {
    ensureActive();
    masterVolume = clampVolume(volume);

    for (const entry of sounds.values()) {
      applySoundVolume(entry);
    }

    return masterVolume;
  }

  function stopAllSounds(channel = null) {
    ensureActive();

    for (const entry of sounds.values()) {
      if (channel !== null && entry.channel !== channel) continue;
      if (entry.sound.isPlaying) entry.sound.stop();
    }
  }

  function removeSound(id) {
    ensureActive();
    const entry = sounds.get(id);

    if (!entry) return false;

    if (entry.sound.isPlaying) entry.sound.stop();
    entry.sound.disconnect();

    if (entry.attachedTo?.remove) {
      entry.attachedTo.remove(entry.sound);
    }

    sounds.delete(id);
    return true;
  }

  function getAudioSnapshot() {
    return {
      masterVolume,
      channelVolumes: { ...channelVolumes },
      audioContextState: listener.context?.state ?? "unavailable",
      sounds: [...sounds.values()].map((entry) => ({
        id: entry.id,
        url: entry.url,
        channel: entry.channel,
        volume: entry.volume,
        loaded: entry.loaded,
        playing: entry.sound.isPlaying,
        positional: entry.positional,
      })),
    };
  }

  function destroyAudioSystem() {
    if (destroyed) return;

    for (const id of [...sounds.keys()]) {
      const entry = sounds.get(id);
      if (entry.sound.isPlaying) entry.sound.stop();
      entry.sound.disconnect();

      if (entry.attachedTo?.remove) {
        entry.attachedTo.remove(entry.sound);
      }
    }

    sounds.clear();

    if (camera?.remove) {
      camera.remove(listener);
    }

    destroyed = true;
  }

  return {
    listener,
    loadSound,
    playSound,
    pauseSound,
    stopSound,
    stopAllSounds,
    removeSound,
    setSoundVolume,
    setChannelVolume,
    setMasterVolume,
    resumeAudioContext,
    getAudioSnapshot,
    destroyAudioSystem,
  };
}
