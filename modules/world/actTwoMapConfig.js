/**
 * Chess RPG — configuração de itens e fechaduras do Ato 2.
 * Mantém chaves e baús isolados da configuração do Reino do Ato 1.
 */
export const ACT_TWO_MAP_CONFIG = Object.freeze({
  id: "the-gloomy-fog-act-2",
  chests: Object.freeze({
    "w9": Object.freeze({
      id: "act-two-key-chest-w9",
      reward: Object.freeze({ item: "gloomy-fog-key", quantity: 1 }),
      requiresGuardiansCleared: false,
      loreId: "act-two-west-gate-key",
    }),
    "m11": Object.freeze({
      id: "act-two-final-key-chest-m11",
      reward: Object.freeze({ item: "act-three-key", quantity: 1 }),
      requiresGuardiansCleared: false,
      loreId: "act-two-final-gate-key",
    }),
  }),
  lockedDoors: Object.freeze({
    "}18": Object.freeze({ id: "act-two-west-locked-gate", requiredItem: "gloomy-fog-key" }),
    "|21": Object.freeze({ id: "act-two-final-gate", requiredItem: "act-three-key" }),
  }),
  groundCoins: Object.freeze([]),
});

export const ACT_TWO_LEVERS = Object.freeze({
  "lever-g22": Object.freeze({
    coordinate: "g22",
    gateId: "gate-g22",
    label: "Alavanca da Passagem Norte",
    requiresDefeatedCoordinates: Object.freeze(["f21", "h21", "f23", "h23"]),
  }),
  "lever-p17": Object.freeze({ coordinate: "p17", gateId: "gate-p17", label: "Alavanca do Corredor Central" }),
  "lever-o8": Object.freeze({ coordinate: "o8", gateId: "gate-double", label: "Alavanca Oeste do Portão Duplo" }),
  "lever-q6": Object.freeze({ coordinate: "q6", gateId: "gate-double", label: "Alavanca Leste do Portão Duplo" }),
  "lever-close20": Object.freeze({ coordinate: "}20", gateId: "gate-close20", label: "Alavanca da Passagem Sul" }),
  "lever-j8": Object.freeze({ coordinate: "j8", gateId: "gate-j8", label: "Alavanca do Portão Lateral" }),
  "lever-n8": Object.freeze({ coordinate: "m8", gateId: "gate-n8", label: "Alavanca do Corredor Interno" }),
});

export const ACT_TWO_GATE_GROUPS = Object.freeze({
  "gate-g22": Object.freeze({ coordinates: Object.freeze(["o21", "p21", "q21"]), requires: Object.freeze(["lever-g22"]) }),
  "gate-p17": Object.freeze({ coordinates: Object.freeze(["o13", "p13", "q13"]), requires: Object.freeze(["lever-p17"]) }),
  "gate-double": Object.freeze({ coordinates: Object.freeze(["o7", "p7", "q7"]), requires: Object.freeze(["lever-o8", "lever-q6"]) }),
  "gate-close20": Object.freeze({ coordinates: Object.freeze(["k8", "k7"]), requires: Object.freeze(["lever-close20"]) }),
  "gate-j8": Object.freeze({ coordinates: Object.freeze(["r9"]), requires: Object.freeze(["lever-j8"]) }),
  "gate-n8": Object.freeze({ coordinates: Object.freeze(["l12", "l11", "l10"]), requires: Object.freeze(["lever-n8"]) }),
  "gate-key-w9": Object.freeze({ coordinates: Object.freeze(["}18"]), requiredItem: "gloomy-fog-key" }),
  "gate-final-key": Object.freeze({ coordinates: Object.freeze(["|21"]), requiredItem: "act-three-key" }),
});
